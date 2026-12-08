const { test, expect } = require('@playwright/test');

test('game library spotlight and wrapped cards stay usable on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/games/');
  const featured = page.locator('#game-featured');
  await expect(featured.getByRole('heading')).not.toBeEmpty();
  await expect(featured.getByRole('link', { name: /^Chơi ngay/ })).toHaveAttribute('href', /^\/games\/[\w-]+\.html$/);
  const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
  await expect(search).toBeVisible();
  const descriptions = page.locator('.game-list .game-card-desc');
  await expect(descriptions.first()).toBeVisible();
  expect(await descriptions.evaluateAll(elements => elements.every(el => el.clientHeight + 1 >= el.scrollHeight))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  for (const button of await page.locator('.game-library-filters button').all()) {
    const bounds = await button.boundingBox();
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  }
});

test('clear an empty game search, restore the URL filters with Back, and retain keyboard focus', async ({ page }) => {
  await page.goto('/games/?q=zzzzkhongtontai&sort=oldest&keep=yes');
  const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
  const sort = page.getByRole('combobox', { name: 'Sắp xếp' });
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trò chơi' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: '0 trò chơi' })).toHaveText('0 trò chơi');
  const reset = page.getByRole('button', { name: 'Xem tất cả game' });
  await reset.focus();
  await page.keyboard.press('Enter');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await expect(sort).toHaveValue('newest');
  await expect(page.locator('.game-list .game-card')).toHaveCount(12);
  const url = new URL(page.url());
  expect(url.searchParams.has('q')).toBe(false);
  expect(url.searchParams.has('sort')).toBe(false);
  expect(url.searchParams.get('keep')).toBe('yes');
  await page.goBack();
  await expect(search).toHaveValue('zzzzkhongtontai');
  await expect(sort).toHaveValue('oldest');
  await expect(reset).toBeVisible();
  await page.goForward();
  await expect(search).toHaveValue('');
  await expect(sort).toHaveValue('newest');
});

test('search descriptions and show move records without sorting them as points', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('tobirift:xep-bong:best', '9999');
    localStorage.setItem('tobirift:xoay-hinh:best', '8888');
    localStorage.setItem('tobirift-snake-best', '16');
  });
  await page.goto('/games/?sort=score');
  const cards = page.locator('.game-list .game-card');
  await expect(cards.first()).toHaveAttribute('href', '/games/snake.html');
  const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
  await search.fill('menh gia');
  await expect(cards.first()).toHaveAttribute('href', '/games/dem-tien.html');
  for (const [query, label] of [['xep bong', /nước đi/], ['xoay hinh', /lần xoay/]]) {
    await search.fill(query);
    await expect(cards.first().locator('.game-card-status')).toHaveText(label);
  }
});

test('wide layout leaves the first game card visible without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/games/');
  await expect(page.locator('.game-list .game-card-title').first()).toBeInViewport();
});
