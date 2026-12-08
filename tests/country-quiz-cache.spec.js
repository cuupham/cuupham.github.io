const { test, expect } = require('@playwright/test');

const country = '/games/doan-quoc-gia.html';

test('both country category links work with the game scripts unavailable', async ({ page }) => {
  const gameScripts = /\/(doan-quoc-gia|game-common)\.js(?:\?|$)/;
  for (const selector of ['.game-breadcrumb', '.game-meta']) {
    await page.route(gameScripts, route => route.abort());
    await page.goto(country);
    const link = page.locator(selector).getByRole('link', { name: 'Trí tuệ', exact: true });
    await expect(link).toHaveAttribute('href', /^\/games\/\?cat=.+#game-library-title$/);
    // The landing library still runs its normal scripts.
    await page.unroute(gameScripts);
    await link.click();
    await page.waitForURL(url => url.pathname === '/games/' && url.searchParams.get('cat') === 'Trí tuệ');
    await expect(page.getByRole('button', { name: /^Trí tuệ \(/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.game-list .game-card').first()).toBeVisible();
  }
});

for (const width of [390, 1560]) {
  test(`country answer hit boxes are equal in dark mode at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 918 });
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    // A previously cached, unversioned stylesheet cannot affect the fresh page.
    await page.route(/\/(games|clue-quiz)\.css$/, route => route.abort());
    await page.goto(country);
    await expect(page.locator('link[href^="/assets/styles/games.css?v="]')).toHaveCount(1);
    await expect(page.locator('link[href^="/assets/styles/clue-quiz.css?v="]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Luyện tập', exact: true }).click();
    const buttons = page.getByRole('group', { name: 'Đáp án', exact: true }).getByRole('button');
    await expect(buttons).toHaveCount(4);
    // The lower row may start just below the fold on a narrow screen.
    await buttons.last().scrollIntoViewIfNeeded();
    const sizes = await buttons.evaluateAll(items => items.map(button => {
      const { x, y, width, height } = button.getBoundingClientRect();
      const hit = document.elementFromPoint(x + width - 5, y + height / 2);
      return { width, height, hit: hit?.closest('button') === button };
    }));
    expect(sizes, 'all four actual hit boxes').toEqual(sizes.map(() => ({ ...sizes[0], hit: true })));
    expect(sizes[0].width).toBeGreaterThan(width === 1560 ? 200 : 80);
    expect(sizes[0].height).toBeGreaterThanOrEqual(44);
  });
}
