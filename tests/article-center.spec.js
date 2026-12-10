const { test, expect } = require('@playwright/test');

async function layout(page) {
  await expect(page.locator('.article-body p').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const box = selector => {
      const node = document.querySelector(selector);
      if (!node) return null;
      const r = node.getBoundingClientRect();
      return { left: r.left, right: r.right, center: (r.left + r.right) / 2, w: r.width };
    };
    return {
      screen: document.documentElement.clientWidth,
      full: document.documentElement.scrollWidth,
      body: box('.article-body'), head: box('.article-head'), toc: box('.article-toc'),
      textAlign: getComputedStyle(document.querySelector('.article-body p')).textAlign,
    };
  });
}
const longArticle = '/bai-viet/bai-viet.html?bai=cham-soc-giay-da';

for (const [width, theme] of [[1860, 'dark'], [1280, 'light']]) {
  test(`reading column, not the whole spread, is centered at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 970 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto(longArticle);
    await expect(page.getByRole('navigation', { name: 'Mục lục bài viết' })).toBeVisible();
    const r = await layout(page);
    expect(Math.abs(r.body.center - r.screen / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.head.left - r.body.left)).toBeLessThanOrEqual(1);
    expect(r.toc.left - r.body.right).toBeGreaterThanOrEqual(30);
    expect(r.toc.right).toBeLessThanOrEqual(r.screen);
    expect(r.full).toBe(r.screen);
    expect(['left', 'start']).toContain(r.textAlign);
    expect(r.body.w).toBeLessThanOrEqual(576);
    await page.locator('.article-toc a').first().press('Enter');
    await expect(page).toHaveURL(/#vi-sao-phai-xem-loai-da-truoc$/);
  });
}
test('short desktop articles without a TOC and narrow articles stay centered', async ({ page }) => {
  await page.setViewportSize({ width: 1363, height: 936 });
  await page.goto('/bai-viet/bai-viet.html?bai=9-truyen-tren-tobirift');
  let r = await layout(page);
  expect(r.toc).toBeNull();
  expect(Math.abs(r.body.center - r.screen / 2)).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(longArticle);
  await expect(page.getByRole('navigation', { name: 'Mục lục bài viết' })).toBeVisible();
  r = await layout(page);
  expect(Math.abs(r.toc.center - r.body.center)).toBeLessThanOrEqual(1);
  expect(Math.abs(r.body.center - r.screen / 2)).toBeLessThanOrEqual(1);
  expect(r.full).toBe(r.screen);
});
