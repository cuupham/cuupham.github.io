const { test, expect } = require('@playwright/test');

test('Đoán con vật shows matching art for every visible choice and swaps it with the next question', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/games/doan-con-vat.html');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  const options = page.locator('#answers button');
  const imageFor = label => page.getByRole('button', { name: label, exact: true }).locator('img');
  const first = imageFor('Hươu cao cổ');
  await expect(first).toHaveAttribute('src', /\/huou-cao-co\.svg$/);
  await expect(first).toHaveAttribute('alt', '');
  expect(await options.locator('img').count()).toBe(4);
  await expect.poll(() => options.locator('img').evaluateAll(imgs =>
    imgs.every(img => img.complete && img.naturalWidth > 0))).toBe(true);

  await page.keyboard.press('4');
  await expect(page.locator('#game-status')).toContainText('Chính xác');
  await page.clock.fastForward(1_350);
  await expect(page.locator('#clues')).toContainText('sọc đen trắng');
  const zebra = imageFor('Ngựa vằn');
  await expect(zebra).toHaveAttribute('src', /\/ngua-van\.svg$/);
  await expect.poll(() => options.locator('img').evaluateAll(imgs =>
    imgs.every(img => img.complete && img.naturalWidth > 0))).toBe(true);
});
