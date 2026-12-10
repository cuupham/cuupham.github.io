const { test, expect } = require('@playwright/test');

async function weight(page, selector, expected) {
  await expect(page.locator(selector).first()).toHaveCSS('font-weight', String(expected));
}

async function fitsWidth(page, width) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
}

test('desktop library, article and story cards have calm type without changing story display', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 864 });
  await page.goto('/games/');
  await weight(page, 'main h1', 700);
  await weight(page, '.game-card-title', 500);
  await weight(page, '.game-card-desc', 400);
  await weight(page, '.game-card-genre', 500);
  await weight(page, '.game-card-status', 500);
  const featured = await page.locator('#game-featured-title').textContent();
  await page.getByRole('searchbox', { name: 'Tìm trò chơi' }).fill(featured);
  await weight(page, '.game-card-featured', 600);
  await fitsWidth(page, 1366);

  await page.goto('/bai-viet/');
  await weight(page, '.article-card-title', 600);
  await weight(page, '.article-card-excerpt', 400);
  await page.goto('/bai-viet/bai-viet.html?bai=tobirift-co-gi');
  await weight(page, '.article-toc-title', 600);
  await weight(page, '.article-body p', 400);
  await weight(page, '.article-body h2', 700);
  await fitsWidth(page, 1366);

  await page.goto('/truyen/');
  await weight(page, '.story-card-body h2', 600);
  await page.goto('/truyen/doi-chong.html');
  await weight(page, '#story-title', 800);
  await weight(page, '.back-link', 600);
});

test.describe('dark touch reading and play', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark' });

  test('games preserve title hierarchy and native touch with lighter controls and feedback', async ({ page }) => {
    await page.goto('/games/do-min.html');
    await weight(page, '#game-title', 700);
    await weight(page, '.mine-difficulty button', 600);
    await weight(page, '.mine-input-mode button', 600);
    await weight(page, '#mine-count', 600);
    await weight(page, '.game-control-line > strong', 600);
    await expect(page.locator('.site-header .wordmark')).toHaveCSS('font-family', /Georgia/);
    await expect(page.locator('#start')).toBeEnabled();
    await page.locator('#start').tap();
    await expect(page.locator('[data-cell="0"]')).toBeFocused();
    await fitsWidth(page, 390);

    await page.goto('/games/doan-mon-an.html');
    await page.locator('#start').tap();
    await weight(page, '#answers button > span:last-child', 600);
    await weight(page, '#clues li', 400);
    await page.locator('#answers button').first().tap();
    await expect(page.locator('#game-status')).toHaveAttribute('data-result', /^(right|wrong)$/);
    await fitsWidth(page, 390);
  });

  test('reader chrome is softer without changing chapter type', async ({ page }) => {
    await page.goto('/truyen/read.html?story=doi-chong&tap=tap-1&chuong=chuong-1');
    await weight(page, '.reader-tool', 600);
    await weight(page, '#chapter-title', 700);
    await weight(page, '#chapter-body p', 400);
    await expect(page.locator('#chapter-body p').first()).toHaveCSS('font-family', /Times New Roman/);
    await fitsWidth(page, 390);
  });
});

test('new feature CSS still uses readable weights when a cached base lacks the role tokens', async ({ page }) => {
  const base = await page.request.get('/assets/styles/base.css');
  expect(base.ok()).toBe(true);
  // Simulate an older base response without coupling this test to a Git revision.
  const missingRoles = (await base.text()).replace(/^[ \t]*--weight-(regular|ui|title):\s*\d+;\s*\n/gm, '');
  expect(missingRoles).not.toMatch(/--weight-(regular|ui|title)\s*:/);
  await page.route(/\/assets\/styles\/base\.css(?:\?.*)?$/, route =>
    route.fulfill({ contentType: 'text/css; charset=utf-8', body: missingRoles }));

  await page.goto('/games/');
  const category = page.locator('.game-library-filters [data-category="Trí tuệ"]');
  await category.click();
  await expect(category).toHaveAttribute('aria-pressed', 'true');
  await weight(page, '.game-library-filters [aria-pressed="true"]', 600);
  await weight(page, '#game-library-title', 400);
  await weight(page, '.game-list .game-card-title', 500);
  await weight(page, '.game-card-genre', 500);

  await page.goto('/games/do-min.html');
  await weight(page, '.mine-difficulty button', 600);
  await weight(page, '.mine-input-mode button', 600);
  await weight(page, '.game-guide-link', 600);
  await weight(page, '.game-toolbar button', 600);
  await page.locator('#start').click();
  await weight(page, '.mine-cell', 700);

  await page.goto('/games/dua-xe.html');
  await weight(page, '[data-lane-status]', 600);
  await page.goto('/bai-viet/');
  await weight(page, '.article-card-title', 600);
  await page.goto('/truyen/');
  await weight(page, '.story-card-body h2', 600);
  await page.goto('/truyen/read.html?story=doi-chong&tap=tap-1&chuong=chuong-1');
  await weight(page, '.reader-tool', 600);
});
