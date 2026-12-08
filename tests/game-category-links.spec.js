const { test, expect } = require('@playwright/test');

test('game breadcrumbs lead to a visible, correctly filtered catalog', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.goto('/games/doan-quoc-gia.html');
  const breadcrumb = page.getByRole('navigation', { name: 'Đường dẫn' });
  const category = breadcrumb.getByRole('link', { name: 'Trí tuệ', exact: true });
  await expect(category).toHaveAttribute('href', /^\/games\/\?cat=.+#game-library-title$/);
  await category.click();
  await page.waitForURL(url => url.pathname === '/games/' && url.searchParams.get('cat') === 'Trí tuệ');
  await expect(page.getByRole('heading', { name: 'Tìm game để chơi' })).toBeInViewport();
  await expect(page.getByRole('button', { name: /^Trí tuệ \(/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.game-list .game-card-meta').first()).toContainText('Trí tuệ');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Đoán quốc gia' })).toBeVisible();
});

test('keyboard activates the visible game category badge on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/dua-thuyen.html');
  const badge = page.locator('.game-meta').getByRole('link', { name: 'Đua', exact: true });
  await badge.press('Enter');
  await page.waitForURL(url => url.pathname === '/games/' && url.searchParams.get('cat') === 'Đua');
  await expect(page.getByRole('button', { name: /^Đua \(/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.game-list .game-card')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
