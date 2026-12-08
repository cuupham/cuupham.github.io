const { test, expect } = require('@playwright/test');

for (const [name, path] of [['games', '/games/'], ['articles', '/bai-viet/']]) {
  test(`${name}: Back clears missing search and sort, Forward restores them`, async ({ page }) => {
    await page.goto(path);
    const sort = page.getByRole('combobox', { name: 'Sắp xếp' });
    const search = page.getByRole('searchbox');
    const query = 'khong co ket qua kiem thu';

    await expect(sort).toHaveValue('newest');
    await sort.selectOption('title');
    await search.fill(query);
    await expect(page).toHaveURL(url => url.searchParams.get('sort') === 'title' && url.searchParams.get('q') === query);
    await expect(page.locator('.catalog-results')).toContainText(/^0 /);

    await page.goBack();
    await expect(sort).toHaveValue('newest');
    await expect(search).toHaveValue('');
    await expect(page).toHaveURL(url => !url.searchParams.has('q') && !url.searchParams.has('sort'));
    await expect(page.locator('.catalog-results')).not.toContainText(/^0 /);

    await page.goForward();
    await expect(sort).toHaveValue('title');
    await expect(search).toHaveValue(query);
    await expect(page.locator('.catalog-results')).toContainText(/^0 /);
  });
}

test('games: accent-insensitive search covers the description shown on a card', async ({ page }) => {
  await page.goto('/games/');
  await page.getByRole('searchbox', { name: 'Tìm trò chơi' }).fill('menh gia');
  await expect(page.locator('.catalog-results')).toContainText(/^1 trò chơi/);
  await expect(page.locator('.game-list .game-card')).toHaveAttribute('href', '/games/dem-tien.html');
});
