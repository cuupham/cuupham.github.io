const { test, expect } = require('@playwright/test');

const chapter = '/truyen/read.html?story=doi-chong&tap=tap-1&chuong=chuong-1';
const luminance = color => {
  const numbers = color.match(/[\d.]+/g).slice(0, 3).map(Number);
  const srgb = color.startsWith('color(srgb') ? numbers : numbers.map(value => value / 255);
  const linear = srgb.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return linear.reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
};

for (const [paper, label] of [['trang', 'Trắng'], ['sepia', 'Sepia'], ['den', 'Đen']]) {
  test(`current chapter has readable contrast on ${label} with the site in light mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(chapter);
    await expect(page.locator('#chapter-title')).toHaveText(/^Chương 1:/);
    await page.getByRole('button', { name: 'Aa', exact: true }).click();
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(page.locator('#reader')).toHaveAttribute('data-reader-theme', paper);
    await page.getByRole('button', { name: 'Mục lục', exact: true }).click();
    const selected = page.locator('.toc-chapters a[aria-current="true"]');
    await expect(selected).toBeVisible();
    const colors = await selected.evaluate(el => {
      const css = getComputedStyle(el);
      return [css.color, css.backgroundColor];
    });
    const [a, b] = colors.map(luminance);
    expect((Math.max(a,b) + .05) / (Math.min(a,b) + .05)).toBeGreaterThanOrEqual(4.5);
  });
}
