const { test, expect } = require('@playwright/test');

const destinations = [
  ['Truyện', '/truyen/'], ['Game', '/games/'], ['Bài viết', '/bai-viet/'], ['Về Tobirift', '/#ve'],
];

for (const [width, theme] of [[1440, 'dark'], [320, 'light'], [320, 'dark'], [375, 'light'], [375, 'dark']]) {
  test(`Home footer at ${width}px in ${theme}: compact and keyboard reachable`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.addInitScript(value => localStorage.setItem('tobirift-theme', value), theme);
    await page.goto('/#library');
    await page.evaluate(() => document.fonts.ready);

    const footer = page.locator('#library .home-footer');
    const brand = footer.getByRole('link', { name: 'Tobirift', exact: true });
    const blurb = footer.getByText('Kho sáng tác cá nhân.', { exact: true });
    const navigation = footer.getByRole('navigation', { name: 'Điều hướng cuối trang' });
    const links = destinations.map(([name]) => navigation.getByRole('link', { name, exact: true }));
    await expect(brand).toHaveAttribute('href', '/');
    await expect(navigation.getByRole('link')).toHaveCount(links.length);
    await expect(footer.locator('.home-footer-copyright')).toHaveText(/^© \d{4} Tobirift$/);

    const [outer, logo, description, first, second] = await Promise.all(
      [footer, brand, blurb, ...links.slice(0, 2)].map(locator => locator.boundingBox()),
    );
    expect(logo.width).toBeLessThan(outer.width / 2);
    expect(logo.height).toBeGreaterThanOrEqual(43.99);
    expect(description.y).toBeGreaterThanOrEqual(logo.y + logo.height - 1);
    if (width === 1440) {
      expect(first.x).toBeGreaterThan(outer.x + outer.width / 2);
      expect(Math.abs(first.y - logo.y)).toBeLessThan(32);
      expect(outer.height).toBeLessThan(150);
    } else {
      expect(first.y).toBeGreaterThanOrEqual(description.y + description.height - 1);
      expect(Math.abs(first.y - second.y)).toBeLessThan(1);
      expect(second.x).toBeGreaterThan(first.x);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }

    await brand.focus();
    for (const [i, link] of links.entries()) {
      await expect(link).toHaveAttribute('href', destinations[i][1]);
      const bounds = await link.boundingBox();
      expect(bounds.height).toBeGreaterThanOrEqual(43.99);
      expect(bounds.x).toBeGreaterThanOrEqual(outer.x - 1);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      await expect(link).toHaveCSS('outline-style', 'solid');
    }
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/#ve$/);
    await expect(page.getByRole('heading', { name: 'Về Tobirift', exact: true })).toBeInViewport();
    await expect(page.locator('#welcome')).toBeHidden();
  });
}

test('Home footer stays hidden while first-visit Welcome is visible', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Chào bạn', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Điều hướng cuối trang' })).toHaveCount(0);
  await expect(page.locator('.home-footer')).toBeHidden();
});
