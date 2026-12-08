const { test, expect } = require('@playwright/test');

const PATH = '/games/tetris.html';
const ESSENTIAL = ['#board-tetris', '.hud', '#tetris-mode', '#direction-pad', '#hard-drop', '#tetris-pause'];

async function fullyInView(page, selectors) {
  for (const selector of selectors) {
    await expect(page.locator(selector), selector).toBeInViewport({ ratio: 1 });
  }
}

async function inspectBoard(page) {
  const board = page.locator('#board-tetris');
  const rect = await board.boundingBox();
  const intrinsic = await board.evaluate(canvas => canvas.width / canvas.height);
  expect(intrinsic).toBe(.5);
  expect(rect.width * 2).toBeCloseTo(rect.height, 0);
  return rect;
}

async function tapVisible(page, locator) {
  const { x, y, width, height } = await locator.boundingBox();
  await page.touchscreen.tap(x + width / 2, y + height / 2);
}

test('Tetris has the full board and short guide in the desktop opening and play viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(PATH);
  await fullyInView(page, [...ESSENTIAL, '#game-guide', '#overlay-action', '#restart']);
  const board = await inspectBoard(page);
  const hud = await page.locator('.hud').boundingBox();
  expect(board.width).toBeGreaterThan(360);
  expect(board.y).toBeLessThan(180);
  expect(hud.x + hud.width).toBeLessThan(board.x);
  const tools = await page.locator('.tetris-control-deck').boundingBox();
  expect(board.x + board.width).toBeLessThan(tools.x);
  expect(Math.abs(board.x + board.width / 2 - 780)).toBeLessThan(2);
  expect(hud.width).toBeCloseTo(tools.width, 0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).press('Enter');
  await expect(page.locator('#board-tetris')).toBeFocused();
  await fullyInView(page, [...ESSENTIAL, '#game-guide', '#restart']);
  expect(await page.evaluate(() => scrollY)).toBe(0);

  await page.keyboard.press('p');
  await expect(page.locator('#game-overlay').getByRole('button', { name: 'Tiếp tục', exact: true })).toBeFocused();
  await page.keyboard.press('p');
  await expect(page.locator('#game-overlay')).toBeHidden();
  await expect(page.locator('#board-tetris')).toBeFocused();
});

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 700 }, { width: 667, height: 375 }]) {
  test.describe(`Tetris ${viewport.width}×${viewport.height} touch`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('opens and starts with board, scores and touch targets visible together', async ({ page }) => {
      await page.goto(PATH);
      await fullyInView(page, [...ESSENTIAL, '#overlay-action']);
      const board = await inspectBoard(page);
      const deck = await page.locator('.tetris-control-deck').boundingBox();
      expect(board.x + board.width).toBeLessThan(deck.x);
      expect(await page.evaluate(() => scrollY)).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);

      for (const button of await page.locator('.tetris-control-deck button').all()) {
        const box = await button.boundingBox();
        // The transformed rectangle can report a sub-thousandth of a CSS
        // pixel below the exact 44px layout size on hosted Chromium.
        expect(Math.round(box.width * 1000) / 1000).toBeGreaterThanOrEqual(44);
        expect(Math.round(box.height * 1000) / 1000).toBeGreaterThanOrEqual(44);
      }
      await tapVisible(page, page.getByRole('button', { name: 'Bắt đầu', exact: true }));
      await expect(page.locator('#game-overlay')).toBeHidden();
      await expect(page.locator('#tetris-pause')).toBeEnabled();
      await fullyInView(page, ESSENTIAL);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  });
}

test('Tetris still lets a stored record coexist with an untimed practice round', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('tobirift-tetris-best', '80'));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(PATH);
  await expect(page.locator('#best')).toHaveText('80');
  await page.locator('#tetris-mode').selectOption('practice');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.locator('#game-status')).toContainText('Không lưu kỷ lục');
  const canvas = page.locator('#board-tetris');
  const before = await canvas.evaluate(board => board.toDataURL());
  await page.clock.runFor(2000);
  expect(await canvas.evaluate(board => board.toDataURL())).toBe(before);
  await page.locator('#hard-drop').click();
  expect(await canvas.evaluate(board => board.toDataURL())).not.toBe(before);
  await expect(page.locator('#best')).toHaveText('80');
  expect(await page.evaluate(() => localStorage.getItem('tobirift-tetris-best'))).toBe('80');
});
