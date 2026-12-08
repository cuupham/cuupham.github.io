const { test, expect } = require('@playwright/test');

const path = '/games/go-trong.html';
const bestKey = 'tobirift:go-trong:best';

async function openRhythm(page) {
  const startTime = new Date('2026-10-01T00:00:00Z');
  await page.clock.install({ time: startTime });
  await page.clock.pauseAt(new Date(+startTime + 1000));
  await page.addInitScript(key => {
    Math.random = () => 0; // Each test note is on lane D.
    localStorage.setItem(key, '0');
  }, bestKey);
  await page.goto(path);
}

test('rhythm practice offers tempo selection and a readable count-in on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openRhythm(page);
  const tempo = page.getByLabel('Tốc độ luyện');
  const countIn = page.locator('#drum-count-in');
  const notes = page.locator('.go-trong-note');
  const lanes = page.locator('.go-trong-lane');
  await expect(tempo).toBeVisible();
  await tempo.selectOption('very-slow');
  await page.getByRole('button', { name: 'Luyện chậm', exact: true }).click();
  await expect(countIn).toHaveText('Đếm vào: 3');
  await expect(lanes.first()).toBeFocused();
  await page.keyboard.press('d');
  await expect(notes).toHaveCount(0);
  await expect(page.locator('#score')).toHaveText('0');
  await page.clock.runFor(1_020);
  await expect(countIn).toHaveText('Đếm vào: 2');
  await page.clock.runFor(2_010);
  await expect(countIn).toBeHidden();
  await expect(page.locator('#round')).toHaveText('1/3');
  await expect(notes.first()).toBeVisible();
  const target = await lanes.first().boundingBox();
  expect(target.width).toBeGreaterThanOrEqual(44);
  expect(target.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.clock.fastForward(2_740);
  await page.keyboard.press('f');
  await expect(lanes.nth(1)).toContainText('Sai làn');
  await page.keyboard.press('d');
  await expect(lanes.first()).toContainText('Đúng nhịp +10');
  await expect(page.locator('#score')).toHaveText('10');

  for (let round = 1; round <= 3; round++) await page.clock.fastForward(12_000);
  await expect(page.locator('#game-summary')).toContainText('10 điểm');
  await expect(page.locator('#game-summary')).toContainText('không ghi vào kỷ lục');
  await expect(page.getByRole('button', { name: 'Luyện lại', exact: true })).toBeFocused();
  expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('0');
});

test('classic timing and record stay intact and shortcuts do not capture toolbar keys', async ({ page }) => {
  await openRhythm(page);
  const sound = page.getByRole('button', { name: 'Âm thanh', exact: true });
  const board = page.locator('#drum-board');
  const d = page.getByRole('button', { name: 'Làn D', exact: true });
  await sound.press('Space');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await page.clock.runFor(3_030);
  await expect(page.locator('#round')).toHaveText('1/10');
  // Keep intermediate RAF callbacks and strike near the middle of the early
  // window rather than close to the ±80 ms on-beat boundary.
  await page.clock.runFor(1_450);
  await sound.press('d');
  await expect(page.locator('#score')).toHaveText('0');

  await d.press('d');
  await expect(d).toContainText('Hơi sớm +5');
  await expect(page.locator('#score')).toHaveText('5');
  await d.press('d');
  await expect(page.locator('#score')).toHaveText('5');
  await expect(page.locator('#hits')).toHaveText('1');
  for (let round = 1; round <= 10; round++) await page.clock.fastForward(8_000);
  await expect(page.locator('#game-status')).toHaveText('Đã hết 10 lượt nhịp!');
  await expect(page.locator('#best')).toHaveText('5');
  await expect(board).toHaveAttribute('inert', '');
  expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('5');
});

test('the toolbar can restart a practice run without switching to the ranked mode', async ({ page }) => {
  await openRhythm(page);
  await page.getByRole('button', { name: 'Luyện chậm', exact: true }).click();
  await page.clock.runFor(3_020);
  await expect(page.locator('.go-trong-note').first()).toBeVisible();
  await page.locator('#drum-restart').click();
  await expect(page.locator('#drum-count-in')).toHaveText('Đếm vào: 3');
  await expect(page.locator('.go-trong-note')).toHaveCount(0);
  await page.clock.runFor(3_020);
  await expect(page.locator('#round')).toHaveText('1/3');
});

test('leaving the tab freezes the count-in and falling notes until an explicit resume', async ({ page }) => {
  await openRhythm(page);
  const setHidden = hidden => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { value, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  const countIn = page.locator('#drum-count-in');
  const area = page.locator('#play-area');
  const score = page.locator('#score');
  const note = page.locator('.go-trong-note').first();
  const resume = page.getByRole('button', { name: 'Tiếp tục' });
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await page.clock.runFor(1_020);
  await expect(countIn).toHaveText('Đếm vào: 2');
  await setHidden(true);
  await page.clock.fastForward(15_000);
  await setHidden(false);
  await expect(area).toHaveAttribute('data-phase', 'paused');
  await expect(resume).toBeFocused();
  await expect(note).toHaveCount(0);
  await resume.press('Enter');
  await expect(countIn).toHaveText('Đếm vào: 2');

  await page.clock.runFor(2_010);
  await page.clock.fastForward(1_480);
  await expect(note).toBeVisible();
  const oldTop = await note.getAttribute('style');
  await setHidden(true);
  await page.clock.fastForward(25_000);
  await setHidden(false);
  await expect(area).toHaveAttribute('data-phase', 'paused');
  await expect(page.locator('#round')).toHaveText('1/10');
  await expect(note).toHaveAttribute('style', oldTop);
  await expect(score).toHaveText('0');
  expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('0');
  await resume.click();
  await page.clock.fastForward(100);
  await page.keyboard.press('d');
  await expect(score).toHaveText('10');
  await expect(page.locator('#round')).toHaveText('1/10');
});
