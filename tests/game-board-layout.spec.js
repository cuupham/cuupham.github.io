const { test, expect } = require('@playwright/test');

test('Cờ caro shows the complete keyboard-playable board at desktop size', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/games/co-caro.html');
  const grid = page.getByRole('grid', { name: 'Bàn cờ caro' });
  await expect(grid).toHaveAttribute('aria-rowcount', '15');
  await expect(grid.getByRole('gridcell')).toHaveCount(225);
  const dimensions = await page.locator('.co-caro-board-scroll').evaluate(e => [
    e.clientWidth, e.scrollWidth, e.clientHeight, e.scrollHeight,
  ]);
  expect(dimensions[1]).toBe(dimensions[0]);
  expect(dimensions[3]).toBe(dimensions[2]);
  const start = grid.getByRole('button', { name: 'Hàng 8, cột 8, ô trống', exact: true });
  await start.press('ArrowRight');
  const next = grid.getByRole('button', { name: 'Hàng 8, cột 9, ô trống', exact: true });
  await expect(next).toBeFocused();
  await next.press('Enter');
  await expect(grid.getByRole('button', { name: 'Hàng 8, cột 9, X', exact: true })).toBeVisible();
});

test('Cờ caro confines mobile overflow and lets players return to the center', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/co-caro.html');
  const scroller = page.locator('.co-caro-board-scroll');
  const grid = page.getByRole('grid', { name: 'Bàn cờ caro' });
  const first = grid.getByRole('button', { name: 'Hàng 1, cột 1, ô trống', exact: true });
  await expect(first).toHaveCSS('width', '44px');
  expect(await scroller.evaluate(e => e.scrollWidth > e.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await scroller.evaluate(e => e.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Về giữa bàn' }).click();
  expect(await scroller.evaluate(e => e.scrollLeft)).toBeGreaterThan(0);
  await expect(grid.getByRole('button', { name: 'Hàng 8, cột 8, ô trống', exact: true })).toHaveAttribute('tabindex', '0');
});

test('Dò mìn has an explicit tap mode for placing and removing flags', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await page.goto('/games/do-min.html');
    await page.locator('#start').tap();
    const first = page.locator('.mine-cell').first();
    const flag = page.getByRole('button', { name: 'Cắm / gỡ cờ' });
    await flag.tap();
    await expect(flag).toHaveAttribute('aria-pressed', 'true');
    await first.tap();
    await expect(first).toHaveAccessibleName(/đã cắm cờ/);
    await first.tap();
    await expect(first).not.toHaveAccessibleName(/đã cắm cờ/);
    await page.getByRole('button', { name: 'Mở ô', exact: true }).tap();
    await first.tap();
    await expect(page.locator('#game-overlay')).toBeHidden();
    await expect(first).not.toHaveAccessibleName(/chưa mở/);
  } finally {
    await context.close();
  }
});
