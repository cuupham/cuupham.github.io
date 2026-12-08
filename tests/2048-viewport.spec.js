const { test, expect } = require('@playwright/test');

const path = '/games/2048.html';

async function inFirstView(page, selectors, { atTop = true } = {}) {
  for (const selector of selectors) {
    await expect(page.locator(selector), selector).toBeInViewport({ ratio: 1 });
  }
  if (atTop) expect(await page.evaluate(() => scrollY)).toBe(0);
}

const essential = ['#board-2048', '#score', '#best', '#controls-2048', '#restart'];

test('2048 uses a full square board and a readable score and guide rail on dark desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => localStorage.setItem('tobirift-2048-best', '36'));
  await page.goto(path);
  await expect(page.locator('#best')).toHaveText('36');
  await inFirstView(page, [...essential, '#game-guide', '#overlay-action']);

  const board = await page.locator('#board-2048').boundingBox();
  const hud = await page.locator('.hud').boundingBox();
  const guide = await page.locator('#game-guide').boundingBox();
  expect(board.width).toBeGreaterThanOrEqual(680);
  expect(board.height).toBeCloseTo(board.width, 0);
  expect(board.y).toBeLessThan(180);
  expect(hud.x + hud.width).toBeLessThan(board.x);
  expect(guide.x).toBe(hud.x);
  expect(board.width + hud.width).toBeGreaterThan(1000);

  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.locator('#board-2048')).toBeFocused();
  await inFirstView(page, [...essential, '#game-guide']);
});

test.describe('2048 touch layouts', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('390px opening keeps the square board and controls in view, and a swipe still saves the record', async ({ page, context }) => {
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.goto(path);
    await inFirstView(page, [...essential, '#overlay-action', '#game-guide']);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).tap();
    await inFirstView(page, [...essential, '#game-guide']);
    const board = await page.locator('#board-2048').boundingBox();
    const hud = await page.locator('.hud').boundingBox();
    expect(hud.y + hud.height).toBeLessThan(board.y);
    expect(board.height).toBeCloseTo(board.width, 0);

    const cdp = await context.newCDPSession(page);
    const y = board.y + board.height / 2;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: board.x + board.width * .75, y }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x: board.x + board.width * .25, y }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('#score')).toHaveText('8');
    await expect(page.locator('#best')).toHaveText('8');
    expect(await page.evaluate(() => localStorage.getItem('tobirift-2048-best'))).toBe('8');

    await inFirstView(page, essential);
  });

  test('320px keeps play and movement controls in view without horizontal scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.goto(path);
    await inFirstView(page, [...essential, '#overlay-action']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).tap();
    await inFirstView(page, essential, { atTop: false });
    await page.getByRole('button', { name: 'Trượt sang trái' }).tap();
    await expect(page.locator('#score')).toHaveText('8');
    await page.locator('#restart').tap();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best')).toHaveText('8');
    await inFirstView(page, essential, { atTop: false });
    for (const button of await page.locator('#controls-2048 button').all()) {
      const { width, height } = await button.boundingBox();
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    }
  });
});
