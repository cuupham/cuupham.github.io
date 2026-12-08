const { test, expect } = require('@playwright/test');

test.use({ javaScriptEnabled: false });

test('article explains how to read without an indefinite loading message when JavaScript is disabled', async ({ page }) => {
  await page.goto('/bai-viet/bai-viet.html?bai=chon-o-di-mua');
  await expect(page.getByRole('heading', { name: 'Bật JavaScript để đọc bài viết' })).toBeVisible();
  await expect(page.locator('#article-loading')).toBeHidden();
  const back = page.getByRole('link', { name: '← Bài viết', exact: true });
  await expect(back).toHaveAttribute('href', '/bai-viet/');
  await back.press('Enter');
  await expect(page).toHaveURL(/\/bai-viet\/$/);
});
