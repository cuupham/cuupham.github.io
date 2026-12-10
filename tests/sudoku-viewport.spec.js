const { test, expect } = require('@playwright/test');

const path = '/games/sudoku.html';

async function rect(locator) {
  const raw = await locator.boundingBox();
  expect(raw).not.toBeNull();
  // Normalize Chromium's sub-pixel float noise; preserve meaningful geometry.
  const bounds = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, Number(value.toFixed(2))]));
  return { ...bounds, right: Number((bounds.x + bounds.width).toFixed(2)), bottom: Number((bounds.y + bounds.height).toFixed(2)) };
}

test('Sudoku opens with its square board centered between desktop information and input rails', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => localStorage.setItem('tobirift:sudoku:best:easy', '82'));
  await page.goto(path);

  const board = page.locator('#board');
  await expect(board.getByRole('button')).toHaveCount(81);
  await expect(page.locator('#best-time')).toHaveText('01:22');
  const field = await rect(board);
  expect(field.width).toBeCloseTo(field.height, 0);
  expect(field.x + field.width / 2).toBeCloseTo(780, 0);
  const [hud, guide, pad, reset, actions] = await Promise.all([
    '.sudoku .hud', '#game-guide', '#number-pad', '#new-game', '.sudoku-actions',
  ].map(selector => rect(page.locator(selector))));
  for (const bounds of [field, hud, guide, pad, reset, actions]) {
    expect(bounds.y).toBeGreaterThan(0);
    expect(bounds.bottom).toBeLessThanOrEqual(918);
  }
  expect(hud.right).toBeLessThan(field.x);
  expect(guide.right).toBeLessThan(field.x);
  expect(pad.x).toBeGreaterThan(field.right);
  expect(reset.x).toBeGreaterThan(field.right);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test.describe('Sudoku touch layout', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('390px shows the board and number controls together and keeps notes, hints and restart usable', async ({ page }) => {
    await page.goto(path);
    const board = page.locator('#board');
    const cells = board.getByRole('button');
    await expect(cells).toHaveCount(81);

    const frame = await rect(page.locator('.sudoku-play-area'));
    const pad = page.getByRole('group', { name: 'Bàn phím số' });
    const padBounds = await rect(pad);
    const actions = await rect(page.locator('.sudoku-actions'));
    expect(frame.x).toBeGreaterThanOrEqual(0);
    expect(frame.right).toBeLessThanOrEqual(390);
    expect(frame.height).toBeGreaterThanOrEqual(400);
    expect(padBounds.y - frame.bottom).toBeLessThan(60);
    expect(actions.bottom).toBeLessThanOrEqual(844);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    for (const button of await pad.getByRole('button').all()) {
      const bounds = await rect(button);
      expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(44);
    }
    const cell = await rect(cells.first());
    expect(Math.min(cell.width, cell.height)).toBeGreaterThanOrEqual(44);
    const entry = board.locator('.sudoku-cell[tabindex="0"]');
    await expect(entry).toHaveAccessibleName(/ô trống/);
    await page.getByRole('button', { name: 'Ghi chú' }).tap();
    await pad.getByRole('button', { name: '5', exact: true }).tap();
    await expect(entry).toHaveAccessibleName(/ghi chú 5$/);
    await page.getByRole('button', { name: 'Gợi ý (2)' }).tap();
    await expect(entry).toHaveAccessibleName(/số gợi ý$/);
    await expect(page.getByRole('button', { name: 'Gợi ý (1)' })).toBeVisible();
    await page.getByRole('button', { name: 'Ván mới' }).tap();
    await expect(page.locator('#mistakes')).toHaveText('0/3');
    await expect(page.locator('#timer')).toHaveText('00:00');
    await expect(page.getByRole('button', { name: 'Gợi ý (2)' })).toBeVisible();
  });

  test('320px keeps horizontal scrolling inside the game board', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(path);
    const frame = page.locator('.sudoku-play-area');
    const pan = frame.locator('.sudoku-board-pan');
    const last = page.locator('#board .sudoku-cell:nth-child(9)');
    await expect(page.locator('#board .sudoku-cell')).toHaveCount(81);
    expect((await rect(frame)).bottom).toBeLessThanOrEqual(700);
    expect((await rect(last)).right).toBeGreaterThan(320);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await pan.evaluate(node => { node.scrollLeft = node.scrollWidth; });
    expect((await rect(last)).right).toBeLessThanOrEqual(320);
    expect(await frame.evaluate(node => node.scrollLeft)).toBe(0);
    expect((await rect(last)).width).toBeGreaterThanOrEqual(44);
  });
});
