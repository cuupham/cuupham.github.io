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

test('Batch 3 opening controls meet the mobile CTA size', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [game, selector] of [
    ['snake', '#start'],
    ['tetris', '#overlay-action'],
    ['2048', '#overlay-action'],
    ['do-min', '#start'],
    ['co-caro', '#new-game'],
  ]) {
    await page.goto(`/games/${game}.html`);
    const start = page.locator(selector);
    await expect(start).toBeVisible();
    const { width, height } = await start.boundingBox();
    expect(width, game).toBeGreaterThanOrEqual(160);
    expect(height, game).toBeGreaterThanOrEqual(52);
  }
});

test('Batch 3 Snake end overlay shows replay, another game and the library', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/snake.html');
  const overlay = page.locator('#game-overlay');
  await overlay.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(overlay.getByRole('button', { name: 'Chơi lại', exact: true })).toBeVisible({ timeout: 12_000 });
  const next = overlay.getByRole('link', { name: 'Trò chơi khác' });
  await expect(next).toBeVisible();
  await expect(next).not.toHaveAttribute('href', '/games/snake.html');
  await expect(overlay.getByRole('link', { name: 'Về thư viện' })).toHaveAttribute('href', '/games/');
});

test('Batch 3 related rows show six to eight other games across categories', async ({ page }) => {
  for (const game of ['snake', '2048', 'dua-thuyen', 'lac-xi-ngau', 'memory', 'truot-so', 'co-caro']) {
    await page.goto(`/games/${game}.html`);
    const cards = page.locator('.game-related .game-card');
    const count = await cards.count();
    expect(count, game).toBeGreaterThanOrEqual(6);
    expect(count, game).toBeLessThanOrEqual(8);
    await expect(page.locator(`.game-related a[href="/games/${game}.html"]`)).toHaveCount(0);
  }
});
