const { test, expect } = require('@playwright/test');

test('library search finds Snake by its Vietnamese title or URL name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/');

  const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
  const cards = page.locator('.game-card:visible');
  await expect(cards).toHaveCount(70);
  for (const query of ['Rắn', 'snake']) {
    await search.fill(query);
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('Rắn săn mồi');
  }
});

test('library category filter narrows the visible cards', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/');

  const cards = page.locator('.game-card:visible');
  await expect(cards).toHaveCount(70);
  const filter = page.getByRole('button', { name: /^Trí tuệ \(\d+\)$/ });
  const count = Number((await filter.innerText()).match(/\d+/)[0]);
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(70);
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(count);
});

test('library loads at most four stylesheets', async ({ page }) => {
  const requests = [];
  page.on('request', request => {
    if (request.resourceType() === 'stylesheet') requests.push(request.url());
  });
  await page.goto('/games/');

  const links = await page.locator('link[rel="stylesheet"]').count();
  expect(links).toBeLessThanOrEqual(4);
  expect(requests).toHaveLength(links);
});
