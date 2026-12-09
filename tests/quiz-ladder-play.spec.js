const { test, expect } = require('@playwright/test');

const path = '/games/do-vui.html';

async function observeRealRun(page) {
  await page.route(/\/src\/features\/quiz-ladder\/engine\.js(?:\?v=[a-f0-9]+)?$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export * from './engine.js?fixture=real';
      import { createRun as realCreateRun } from './engine.js?fixture=real';
      export function createRun(bank) {
        const state = realCreateRun(bank);
        window.testQuizLadderSnapshot = () => ({
          index: state.index, correctIndex: state.current?.correctIndex,
          earnedPoints: state.earnedPoints, safePoints: state.safePoints, finalPoints: state.finalPoints,
          stage: state.stage, hiddenIndices: [...state.hiddenIndices], usedAids: {...state.usedAids},
          poll: state.poll, questionId: state.current?.id,
        });
        return state;
      }
    `,
  }));
}

const snapshot = page => page.evaluate(() => window.testQuizLadderSnapshot());
const answerButton = (page, index) => page.locator(`[data-answer="${index + 1}"]`);

async function start(page) {
  await observeRealRun(page);
  await page.goto(path);
  // The ladder is built by the page module in the same task that attaches the
  // start listener; waiting for it prevents clicking the static opening button
  // before the game can respond. The placeholder question text alone does not
  // prove that a run started.
  await expect(page.locator('#ladder-list [data-step]')).toHaveCount(15);
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.locator('#game-overlay')).toBeHidden();
  await expect(page.locator('#question')).not.toHaveText('Câu hỏi');
}

async function answer(page, correct, index) {
  const state = await snapshot(page);
  expect(state.index).toBe(index);
  const action = correct ? state.correctIndex :
    [0,1,2,3].find(i => i !== state.correctIndex && !state.hiddenIndices.includes(i));
  await answerButton(page, action).click();
  expect((await snapshot(page)).stage).toBe('question');
  await page.locator('#confirm-answer').click();
  expect((await snapshot(page)).stage).toBe('feedback');
  await expect(page.locator('#explanation')).not.toBeEmpty();
}

test('uses three aids once, earns the first safe point and keeps it when a later answer is wrong', async ({ page }) => {
  await start(page);
  const fifty = page.locator('[data-aid="fifty"]');
  const poll = page.locator('[data-aid="poll"]');
  const hint = page.locator('[data-aid="hint"]');
  await fifty.click();
  await poll.click();
  await hint.click();
  await expect(fifty).toBeDisabled();
  await expect(poll).toBeDisabled();
  await expect(hint).toBeDisabled();
  let state = await snapshot(page);
  expect(state.hiddenIndices.length).toBe(2);
  expect(state.hiddenIndices).not.toContain(state.correctIndex);
  expect(state.poll.reduce((sum, n) => sum + n, 0)).toBe(100);
  await expect(page.locator('#hint-result')).toBeVisible();
  await expect(page.locator('#poll-result')).toBeVisible();

  const seen = new Set();
  for (let index = 0; index < 6; index++) {
    state = await snapshot(page);
    expect(seen.has(state.questionId)).toBe(false);
    seen.add(state.questionId);
    await answer(page, index < 5, index);
    if (index === 4) expect((await snapshot(page)).safePoints).toBe(750);
    await page.locator('#next-question').click();
  }
  await expect(page.locator('#game-overlay')).toBeVisible();
  expect((await snapshot(page)).finalPoints).toBe(750);
  expect(await page.evaluate(() => Number(localStorage.getItem('tobirift:do-vui:ladder:best')))).toBe(750);
});

test('walking away asks before banking current points, and cancel keeps the question live', async ({ page }) => {
  await start(page);
  await answer(page, true, 0);
  await page.locator('#next-question').click();
  await page.locator('#walk-away').click();
  await expect(page.locator('#confirm-walk-away')).toBeVisible();
  await page.locator('#cancel-walk-away').click();
  expect((await snapshot(page)).stage).toBe('question');
  await page.locator('#walk-away').click();
  await page.locator('#confirm-walk-away').click();
  await expect(page.locator('#game-overlay')).toBeVisible();
  expect((await snapshot(page)).finalPoints).toBe(100);
});

test.describe('touch Đố vui ladder', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('opening shows options 2×2, confirmation and the useful game controls in reach', async ({ page }) => {
    await start(page);
    const rects = await Promise.all([0, 1, 2, 3].map(async index => {
      const answer = answerButton(page, index);
      await expect(answer).toBeInViewport({ ratio: 1 });
      return answer.boundingBox();
    }));
    expect(rects[0].y).toBe(rects[1].y);
    expect(rects[2].y).toBe(rects[3].y);
    expect(rects[2].y).toBeGreaterThan(rects[0].y);
    expect(rects[0].x).toBe(rects[2].x);
    expect(rects[1].x).toBe(rects[3].x);
    expect(Math.max(...rects.map(r => r.width)) - Math.min(...rects.map(r => r.width))).toBeLessThanOrEqual(1);
    expect(Math.min(...rects.map(r => r.height))).toBeGreaterThanOrEqual(44);
    await expect(page.locator('#confirm-answer')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#confirm-answer')).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});

test('desktop rehearses a complete 15-step win on a centered question stage', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await start(page);
  const board = await page.locator('#board').boundingBox();
  expect(Math.abs(board.x + board.width / 2 - 780)).toBeLessThanOrEqual(1);
  await expect(page.locator('#ladder-list [data-step]')).toHaveCount(15);
  for (let i = 0; i < 15; i++) {
    await answer(page, true, i);
    await page.locator('#next-question').click();
  }
  await expect(page.locator('#game-status')).toContainText('Chinh phục');
  const state = await snapshot(page);
  expect(state.finalPoints).toBe(35000);
  expect(await page.evaluate(() => Number(localStorage.getItem('tobirift:do-vui:ladder:best')))).toBe(35000);
});
