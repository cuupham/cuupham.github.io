const { test, expect } = require('@playwright/test');

for (const width of [320, 390, 1440]) for (const theme of ['light', 'dark']) {
  test(`reading surfaces have one home link, no overflow and clear controls at ${width}px/${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.addInitScript(theme => localStorage.setItem('tobirift-theme', theme), theme);
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    await page.goto('/truyen/');
    await expect(page.locator('#tim-ten')).toBeVisible();
    expect(await noOverflow()).toBe(true);
    const header = page.locator('.site-header');
    const home = header.getByRole('link', { name: 'Tobirift', exact: true });
    await expect(home).toHaveAttribute('href', '/');
    await expect(header.locator('a[href="/"]:visible')).toHaveCount(1);
    await home.focus();
    await expect(home).toBeFocused();
    await expect(header.getByRole('link', { name: 'Trang chủ', exact: true })).toHaveCount(0);
    const fields = await page.locator('.filters :is(input, select)').evaluateAll(nodes =>
      nodes.map(node => Math.round(node.getBoundingClientRect().height)));
    expect(fields).toHaveLength(3);
    expect(fields.every(height => height >= 44)).toBe(true);

    await page.goto('/truyen/doi-chong.html');
    const first = page.locator('#tap-list details').first();
    await expect(first).toHaveJSProperty('open', true);
    await first.locator('summary').press('Enter');
    await expect(first).toHaveJSProperty('open', false);
    expect(await noOverflow()).toBe(true);

    await page.goto('/bai-viet/');
    await expect(page.getByRole('searchbox', { name: 'Tìm bài viết' })).toBeVisible();
    expect(await noOverflow()).toBe(true);
    await page.goto('/bai-viet/bai-viet.html?bai=choi-sudoku-tren-tobirift');
    await expect(page.locator('.article-body a').first()).toHaveCSS('text-decoration-line', 'underline');
    expect(await noOverflow()).toBe(true);

    await page.goto('/truyen/read.html?story=doi-chong&tap=tap-1&chuong=chuong-1');
    await expect(page.locator('#chapter-title')).toHaveText(/^Chương 1:/);
    await page.locator('#settings-toggle').click();
    await expect(page.locator('#reader-settings')).toBeInViewport();
    const panelColor = await page.locator('#reader-settings').evaluate(node => getComputedStyle(node).backgroundColor);
    await page.locator('#toc-open').click();
    const toc = page.getByRole('dialog', { name: 'Mục lục truyện' });
    await expect(toc).toBeInViewport();
    await expect(toc).toHaveCSS('background-color', panelColor);
  });
}
