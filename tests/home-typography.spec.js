const { test, expect } = require('@playwright/test');

for (const [width, height, colorScheme] of [[2048, 809, 'dark'], [375, 667, 'light']]) {
  test(`Welcome and Home use lighter bundled font weights at ${width}px ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/');
    const greeting = page.getByRole('heading', { name: 'Chào bạn', exact: true });
    const primary = page.getByRole('button', { name: 'Mở hộp quà', exact: true });
    const direct = page.getByRole('link', { name: 'Vào kho sáng tác →', exact: true });
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
    await expect(greeting).toBeInViewport();
    await expect(greeting).toHaveCSS('font-family', /Be Vietnam Pro/);
    await expect(greeting).toHaveCSS('font-weight', '700');
    await expect(page.locator('#welcome-note')).toHaveCSS('font-weight', '400');
    await expect(primary).toHaveCSS('font-weight', '600');
    await expect(direct).toBeInViewport();
    await expect(direct).toHaveCSS('font-weight', '600');
    await expect(direct).toHaveCSS('text-decoration-line', 'underline');

    await primary.focus();
    await page.keyboard.press('Tab');
    await expect(direct).toBeFocused();
    await page.keyboard.press('Enter');
    const library = page.getByRole('heading', { name: 'Kho sáng tác', exact: true });
    await expect(library).toBeFocused();
    await expect(library).toHaveCSS('font-weight', '700');
    await expect(page.locator('.library-intro')).toHaveCSS('font-weight', '400');
    const gateways = page.locator('.library-gateways .gateway-title');
    await expect(gateways).toHaveCount(3);
    for (const title of await gateways.all()) await expect(title).toHaveCSS('font-weight', '600');

    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter(face => face.family.includes('Be Vietnam Pro') && face.status === 'loaded')
        .map(face => face.weight);
    });
    expect(loaded).toEqual(expect.arrayContaining(['400', '600', '700']));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
