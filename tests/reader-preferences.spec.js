const { test, expect } = require('@playwright/test');

const chapter = '/truyen/read.html?story=trieu-dinh-duoi-mai-cho&tap=tap-1&chuong=chuong-1';
const guide = '/bai-viet/bai-viet.html?bai=theo-doi-truyen-dang-ra';

test('returning to light mode restores the saved reader paper after a font change in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(chapter);
  await expect(page.getByRole('heading', { name: /Chương 1: Cái sạp/ })).toBeVisible();
  const reader = page.locator('#reader');
  await page.getByRole('button', { name: 'Aa', exact: true }).click();
  await page.getByRole('button', { name: 'Trắng', exact: true }).click();
  await expect(reader).toHaveAttribute('data-reader-theme', 'trang');
  await page.getByRole('button', { name: 'Chuyển sang giao diện tối' }).click();
  await expect(reader).toHaveAttribute('data-reader-theme', 'den');
  await page.getByRole('button', { name: 'Aa', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Trắng', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '22px', exact: true }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tobirift:settings'))))
    .toMatchObject({ theme: 'trang', fontSize: 22 });
  await page.reload();
  await expect(reader).toHaveAttribute('data-reader-theme', 'den');
  await page.getByRole('button', { name: 'Chuyển sang giao diện sáng' }).click();
  await expect(reader).toHaveAttribute('data-reader-theme', 'trang');
  await page.getByRole('button', { name: 'Aa', exact: true }).click();
  await expect(page.getByRole('button', { name: '22px', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Trắng', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('narrow reader honors explicitly saved 18px settings and retains defaults for a fresh reader', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(chapter);
  const reader = page.locator('#reader');
  await expect(reader).toHaveAttribute('data-reader-theme', 'sepia');
  await expect.poll(() => reader.evaluate(el => el.style.getPropertyValue('--reader-font-size'))).toBe('20px');
  await page.evaluate(() => localStorage.setItem('tobirift:settings', JSON.stringify({
    fontSize: 18, lineHeight: 1.7, fontFamily: 'sans', theme: 'trang',
  })));
  await page.reload();
  await expect(reader).toHaveAttribute('data-reader-theme', 'trang');
  await expect(reader).toHaveAttribute('data-reader-font', 'sans');
  await expect.poll(() => reader.evaluate(el => el.style.getPropertyValue('--reader-font-size'))).toBe('18px');
});

test('ongoing-story guide matches current catalog labels and retains original heading links', async ({ page }) => {
  await page.goto(guide);
  await expect(page.getByRole('heading', { name: 'Cách theo dõi truyện đang ra trên Tobirift' })).toBeVisible();
  await expect(page.locator('article')).toContainText('bấm tên truyện');
  await expect(page.locator('article')).not.toContainText('Cập nhật khung');
  await expect(page.locator('article')).not.toContainText('Làng Không Được Gọi Tên Người Chết');
  await expect(page.locator('#vi-sao-so-ngay-lan-chuong')).toContainText('Nhìn số chương');
  await expect(page.locator('#xem-ngay-va-so-chuong')).toContainText('Mở mục lục');
});
