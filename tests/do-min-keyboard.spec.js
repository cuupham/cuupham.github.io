const { test, expect } = require('@playwright/test');

const path = '/games/do-min.html';
const recordKey = 'tobirift-do-min-best-de';
const cell = (page, index) => page.locator(`[data-cell="${index}"]`);
const flagCount = page => page.locator('#mine-count');
const timer = page => page.locator('#timer');
const start = page => page.getByRole('button', { name: 'Bắt đầu', exact: true });

test('Dò mìn leaves modified keyboard shortcuts to the browser', async ({ page }) => {
  await page.goto(path);
  await start(page).click();

  const first = cell(page, 0);
  await expect(first).toBeFocused();

  // Observe, without intercepting, native Playwright key presses that reach the page.
  await page.evaluate(() => {
    window.lastMineKey = null;
    document.querySelector('#board').addEventListener('keydown', event => {
      if (!['Control', 'Meta', 'Alt', 'Shift'].includes(event.key)) window.lastMineKey = event;
    }, { capture: true });
  });

  for (const [shortcut, key] of [
    ['Control+f', 'f'], ['Meta+f', 'f'], ['Alt+f', 'f'], ['Control+Shift+F', 'F'],
    ['Control+ArrowRight', 'ArrowRight'], ['Meta+ArrowRight', 'ArrowRight'], ['Alt+ArrowDown', 'ArrowDown'],
  ]) {
    await page.keyboard.press(shortcut);
    expect(await page.evaluate(() => {
      const event = window.lastMineKey;
      window.lastMineKey = null;
      return event && { key: event.key, trusted: event.isTrusted, prevented: event.defaultPrevented };
    }), shortcut).toEqual({ key, trusted: true, prevented: false });
    await expect(first).toBeFocused();
    await expect(first).toHaveAttribute('tabindex', '0');
    await expect(page.locator('.mine-cell[data-state="hidden"]')).toHaveCount(81);
    await expect(flagCount(page)).toHaveText('0/10');
    await expect(timer(page)).toHaveText('0 giây');
  }
});

test('Dò mìn keeps arrows, flagging, native button activation and replay records', async ({ page }) => {
  await page.addInitScript(key => {
    let seed = 41;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    localStorage.setItem(key, '17');
  }, recordKey);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(path);
  await expect(page.locator('#best-time')).toHaveText('17 giây');
  await start(page).click();
  await page.keyboard.press('ArrowRight');
  const second = cell(page, 1);
  await expect(second).toBeFocused();
  await expect(cell(page, 0)).toHaveAttribute('tabindex', '-1');
  await expect(second).toHaveAttribute('tabindex', '0');

  await page.keyboard.press('f');
  await expect(second).toHaveAttribute('data-state', 'flag');
  await expect(flagCount(page)).toHaveText('1/10');
  await page.keyboard.press('Shift+F');
  await expect(second).toHaveAttribute('data-state', 'hidden');
  await expect(flagCount(page)).toHaveText('0/10');

  // Right-click uses contextmenu rather than the keyboard handler.
  await second.click({ button: 'right' });
  await expect(second).toHaveAttribute('data-state', 'flag');
  await second.click({ button: 'right' });
  await expect(second).toHaveAttribute('data-state', 'hidden');
  await expect(flagCount(page)).toHaveText('0/10');
  await page.clock.runFor(1250);
  await expect(timer(page)).toHaveText('0 giây');

  await second.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(cell(page, 0)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(cell(page, 0)).toHaveAttribute('data-state', 'open');
  await page.clock.runFor(1250);
  await expect(timer(page)).toHaveText('1 giây');

  // This seeded field places a mine at row 3, column 6.
  await expect(cell(page, 23)).toHaveAttribute('data-state', 'hidden');
  await cell(page, 23).press('Space');
  await expect(page.locator('#game-status')).toHaveText('Bạn đã mở trúng mìn!');
  await expect(cell(page, 23)).toHaveAttribute('data-state', 'mine');
  const replay = page.locator('#game-overlay').getByRole('button', { name: 'Chơi lại', exact: true });
  await expect(replay).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(cell(page, 0)).toBeFocused();
  await expect(page.locator('.mine-cell[data-state="hidden"]')).toHaveCount(81);
  await expect(flagCount(page)).toHaveText('0/10');
  await expect(timer(page)).toHaveText('0 giây');
  await expect(page.locator('#best-time')).toHaveText('17 giây');
  expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('17');
  await page.keyboard.press('Space');
  await expect(cell(page, 0)).toHaveAttribute('data-state', 'open');
});

test.describe('Dò mìn on touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a long press toggles a flag without revealing, then a tap opens the cell', async ({ page, context }) => {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.goto(path);
    await start(page).tap();
    const first = cell(page, 0);
    await first.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await first.boundingBox();
    const touch = { x: x + width / 2, y: y + height / 2 };
    const client = await context.newCDPSession(page);

    for (const [state, count] of [['flag', '1/10'], ['hidden', '0/10']]) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] });
      await page.clock.runFor(550);
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(first).toHaveAttribute('data-state', state);
      await expect(flagCount(page)).toHaveText(count);
      await expect(timer(page)).toHaveText('0 giây');
    }
    await first.tap();
    await expect(first).toHaveAttribute('data-state', 'open');
    await page.clock.runFor(1250);
    await expect(timer(page)).toHaveText('1 giây');
  });
});
