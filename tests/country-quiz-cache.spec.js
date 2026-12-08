const { test, expect } = require('@playwright/test');

const country = '/games/doan-quoc-gia.html';

test('both country category links work with the game scripts unavailable', async ({ page }) => {
  const gameScripts = /\/(doan-quoc-gia|game-common)\.js(?:\?|$)/;
  for (const selector of ['.game-breadcrumb', '.game-meta']) {
    await page.route(gameScripts, route => route.abort());
    await page.goto(country);
    const link = page.locator(selector).getByRole('link', { name: 'Trí tuệ', exact: true });
    await expect(link).toHaveAttribute('href', /^\/games\/\?cat=.+#game-library-title$/);
    await expect(link).toHaveCSS('text-decoration-line', 'none');
    await link.hover();
    await expect(link).toHaveCSS('text-decoration-line', 'none');
    await link.focus();
    await expect(link).toBeFocused();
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
    // The fresh page must not need a stale unversioned stylesheet or controller.
    await page.route(/\/(?:(?:games|clue-quiz)\.css|(?:doan-quoc-gia|clue-quiz)\.js)$/, route => route.abort());
    await page.goto(country);
    await expect(page.locator('link[href^="/assets/styles/games.css?v="]')).toHaveCount(1);
    await expect(page.locator('link[href^="/assets/styles/clue-quiz.css?v="]')).toHaveCount(1);
    await expect(page.locator('script[src^="/src/pages/doan-quoc-gia.js?v="]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    const buttons = page.getByRole('group', { name: 'Đáp án', exact: true }).getByRole('button');
    await expect(buttons).toHaveCount(4);
    // The lower row may start just below the fold on a narrow screen.
    await buttons.last().scrollIntoViewIfNeeded();
    const sizes = await buttons.evaluateAll(items => items.map(button => {
      const { x, y, width, height } = button.getBoundingClientRect();
      const hit = document.elementFromPoint(x + width - 5, y + height / 2);
      return { x, y, width, height, hit: hit?.closest('button') === button };
    }));
    const [a, b, c, d] = sizes;
    expect(sizes.every(box => box.hit && Math.abs(box.width - a.width) <= 1 &&
      Math.abs(box.height - a.height) <= 1)).toBe(true);
    expect([a.y, b.y, c.y, d.y]).toEqual([a.y, a.y, c.y, c.y]);
    expect([a.x, b.x, c.x, d.x]).toEqual([a.x, b.x, a.x, b.x]);
    expect(c.y).toBeGreaterThan(a.y);
    expect(b.x).toBeGreaterThan(a.x);
    expect(sizes[0].width).toBeGreaterThan(width === 1560 ? 200 : 80);
    expect(sizes[0].height).toBeGreaterThanOrEqual(44);
  });
}
