const { test, expect } = require('@playwright/test');

const layouts = [
  [320, 700], [390, 844], [640, 360], [844, 390], [1560, 918],
];
const choices = '#game-actions button';
const storageKey = 'tobirift:tron-tim:best';

async function open(page) {
  await page.goto('/games/tron-tim.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.evaluate(() => {
    // Always hide under the table, but use its longest hint only in round one.
    let call = 0;
    Math.random = () => ++call % 2 ? .999 : call === 2 ? .55 : 0;
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

async function clickVisible(page, locator, touch) {
  const hit = await locator.evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const center = { x: x + width / 2, y: y + height / 2 };
    return { ...center, hit: element.contains(document.elementFromPoint(center.x, center.y)) };
  });
  expect(hit.hit).toBe(true);
  await (touch ? page.touchscreen.tap(hit.x, hit.y) : page.mouse.click(hit.x, hit.y));
}

async function returnToChoices(page) {
  for (let i = 0; i < 8; i++) {
    if (await page.evaluate(selector => document.activeElement.matches(selector), choices)) return;
    await page.keyboard.press('Shift+Tab');
  }
  expect(await page.evaluate(selector => document.activeElement.matches(selector), choices)).toBe(true);
}

async function checkDeck(page, scroll = 0) {
  const facts = await page.evaluate(() => {
    const fullscreen = document.fullscreenElement;
    const sticky = fullscreen ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const rect = node => {
      const { x, y, width, height, right, bottom } = node.getBoundingClientRect();
      return { x, y, width, height, right, bottom,
        visible: x >= -.25 && right <= innerWidth + .25 && y >= sticky - .25 &&
          bottom <= innerHeight + .25 && width > 0 && height > 0,
        hit: node.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
      };
    };
    const board = rect(document.querySelector('.tron-tim-deck'));
    const tools = document.querySelector('.game-toolbar');
    const icon = rect(tools.querySelector('.game-fullscreen svg'));
    return {
      width: innerWidth, scroll: scrollY, board,
      toolbar: rect(tools),
      tools: [...tools.children].map(control => {
        const range = document.createRange();
        range.selectNodeContents(control);
        const text = range.getBoundingClientRect();
        const box = rect(control);
        return { ...box, contentFits: text.left >= box.x - .25 && text.right <= box.right + .25 };
      }),
      icon,
      content: [...document.querySelectorAll('#score, #time, #round, #best, #game-status')]
        .map(rect),
      choices: [...document.querySelectorAll('#game-actions button')].map(rect),
    };
  });
  expect(facts.board.visible).toBe(true);
  expect(Math.abs(facts.board.x + facts.board.width / 2 - facts.width / 2)).toBeLessThan(1);
  if (facts.width >= 1400) expect(facts.board.width).toBeGreaterThanOrEqual(700);
  if (facts.width === 640) expect(facts.board.width).toBeGreaterThanOrEqual(410);
  expect(facts.content.every(rect => rect.visible)).toBe(true);
  expect(facts.tools).toHaveLength(3);
  const [lead, , fullscreen] = facts.tools;
  expect(facts.tools.every(control => control.visible && control.hit && control.contentFits &&
    control.width >= 44 && control.height >= 44 &&
    Math.abs(control.width - lead.width) < .1 && Math.abs(control.height - lead.height) < .1)).toBe(true);
  expect(Math.abs(lead.x - facts.toolbar.x)).toBeLessThan(.1);
  expect(Math.abs(fullscreen.right - facts.toolbar.right)).toBeLessThan(.1);
  expect(Math.abs(facts.icon.x + facts.icon.width / 2 - fullscreen.x - fullscreen.width / 2)).toBeLessThan(.1);
  if (scroll === 0) expect(facts.scroll).toBe(0);
  return facts;
}

for (const [width, height] of layouts) {
  for (const colorScheme of ['light', 'dark']) {
    const touch = width < 1000;
    test.describe(`${width}×${height} ${colorScheme}`, () => {
      test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme, reducedMotion: 'reduce' });
      test('clue, timer and six equal choices stay playable without scrolling', async ({ page }) => {
        await open(page);
        await checkDeck(page);
        await clickVisible(page, page.locator('#start'), touch);
        await expect(page.locator('#time')).toHaveText('15 giây');
        await expect(page.locator('#game-status')).toHaveText(/chỗ mọi người bày bát đĩa/);
        await expect(page.locator(choices).first()).toBeFocused();
        const live = await checkDeck(page);
        expect(live.choices).toHaveLength(6);
        expect(live.choices.every(rect => rect.visible && rect.hit && rect.height >= 44 && rect.width >= 44)).toBe(true);
        expect(new Set(live.choices.map(rect => rect.x)).size).toBe(2);
        expect(new Set(live.choices.map(rect => rect.y)).size).toBe(3);
        const areas = live.choices.map(rect => [rect.width, rect.height]);
        expect(areas.every(([w, h]) => Math.abs(w - areas[0][0]) < .1 && Math.abs(h - areas[0][1]) < .1)).toBe(true);

        await clickVisible(page, page.locator('[data-spot="table"]'), touch);
        await expect(page.locator('#score')).toHaveText('10');
        await expect(page.locator('#game-summary')).toHaveText('Đoán đúng! +10 điểm.');
        await expect(page.locator('[data-spot="table"]')).toHaveAttribute('data-result', 'correct');
        expect((await checkDeck(page)).choices).toEqual(live.choices);
        await page.clock.runFor(1399);
        await expect(page.locator('#round')).toHaveText('1/10');
        await page.clock.runFor(1);
        await expect(page.locator('#round')).toHaveText('2/10');
        await expect(page.locator('#game-status')).toHaveText('Mình ngồi dưới mặt gỗ nơi bạn đặt sách vở.');
        expect((await checkDeck(page)).choices).toEqual(live.choices);
        await page.clock.runFor(14_999);
        await expect(page.locator('#time')).toHaveText('1 giây');
        await page.clock.runFor(1);
        await expect(page.locator('#time')).toHaveText('0 giây');
        await expect(page.locator('#game-summary')).toHaveText('Hết giờ! Chỗ trốn là Dưới gầm bàn.');
        expect((await checkDeck(page)).choices).toEqual(live.choices);
      });
    });
  }
}

for (const [width, height] of [[640, 360], [844, 390]]) {
  test(`${width}×${height} brings a scrolled verdict back before the next timer starts`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await clickVisible(page, page.locator('#start'), false);
    const correct = page.locator('[data-spot="table"]');
    await clickVisible(page, correct, false);
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'feedback');
    await expect(correct).toBeFocused();

    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, 110);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(100);
    expect(await page.locator('#time').evaluate(element =>
      element.getBoundingClientRect().top < document.querySelector('.site-header').getBoundingClientRect().bottom))
      .toBe(true);

    await page.clock.runFor(1399);
    await expect(page.locator('#round')).toHaveText('1/10');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'feedback');
    expect(await page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(100);

    await page.clock.runFor(1);
    await expect(page.locator('#round')).toHaveText('2/10');
    await expect(page.locator('#time')).toHaveText('15 giây');
    await expect(correct).toBeFocused();
    const next = await checkDeck(page);
    expect(next.choices).toHaveLength(6);
    expect(next.choices.every(rect => rect.visible && rect.hit)).toBe(true);

    await page.clock.runFor(14_999);
    await expect(page.locator('#time')).toHaveText('1 giây');
    await page.clock.runFor(1);
    await expect(page.locator('#time')).toHaveText('0 giây');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'feedback');
  });
}

test('pre-scrolled start, key shortcuts, native fullscreen and replay preserve the run', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(key => localStorage.setItem(key, '80'), storageKey);
  await open(page);
  await page.evaluate(() => window.scrollTo(0, 92));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.locator('#start').focus({ timeout: 1000 });
  await page.keyboard.press('Enter');
  await expect(page.locator('#time')).toHaveText('15 giây');
  await checkDeck(page, null);
  const fullscreen = page.locator('.game-fullscreen');
  await clickVisible(page, fullscreen, false);
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
  await checkDeck(page, null);
  await expect(fullscreen).toBeFocused();
  await page.evaluate(() => {
    window.fullscreenDigit = undefined;
    window.addEventListener('keydown', event => {
      if (event.key === '1') window.fullscreenDigit = event.defaultPrevented;
    }, { once:true });
  });
  await page.keyboard.press('1');
  expect(await page.evaluate(() => fullscreenDigit)).toBe(false);
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  await expect(page.locator('#game-summary')).toBeEmpty();
  await returnToChoices(page);
  await page.keyboard.press('1');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#game-summary')).toHaveText('Đoán sai. Chỗ trốn là Dưới gầm bàn.');
  await expect(page.locator('[data-spot="wardrobe"]')).toHaveAttribute('data-result', 'wrong');
  await clickVisible(page, fullscreen, false);
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
  await expect(fullscreen).toBeFocused();
  await checkDeck(page, null);
  await page.clock.runFor(1400);
  await page.keyboard.press('6');
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  await expect(page.locator('#score')).toHaveText('0');
  await returnToChoices(page);

  for (let round = 2; round <= 10; round++) {
    await expect(page.locator('#round')).toHaveText(`${round}/10`);
    await page.keyboard.press('6');
    await page.clock.runFor(1400);
  }

  await expect(page.locator('#score')).toHaveText('90');
  await expect(page.locator('#start')).toBeFocused();
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await expect(page.locator('#game-summary')).toHaveText('Tổng điểm 90 · Đoán đúng 9/10 vòng.');
  await expect(page.locator('.game-end-record')).toContainText('Kỷ lục: 90');
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('90');
  await checkDeck(page, null);

  await clickVisible(page, page.locator('#start'), false);
  await expect(page.locator('#time')).toHaveText('15 giây');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#round')).toHaveText('1/10');
  await expect(page.locator('#best')).toHaveText('90');
  await checkDeck(page, null);
});
