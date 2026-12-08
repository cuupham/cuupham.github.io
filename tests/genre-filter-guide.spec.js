const { test, expect } = require('@playwright/test');

test('the genre guide leads readers to the actual catalog filter', async ({ page }) => {
  await page.goto('/bai-viet/bai-viet.html?bai=tim-truyen-theo-the-loai');
  const body = page.locator('.article-body');
  await expect(body).toContainText('Lọc theo thể loại');
  await expect(body).not.toContainText('không có bộ lọc thể loại');
  await body.getByRole('link', { name: 'danh sách truyện Tiên hiệp' }).click();
  await expect(page.getByRole('combobox', { name: 'Lọc theo thể loại' })).toHaveValue('Tiên hiệp');
  await expect(page.locator('#story-grid').getByRole('link', { name: /Tàn Chung Vấn Đạo/ })).toBeVisible();
});
