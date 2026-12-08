const { test, expect } = require('@playwright/test');

test('Đoán quốc gia loads the correct flag after a guess or timeout, never before', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => { Math.random = () => 0; });
  const flagRequests = [];
  page.on('request', req => {
    if (req.url().includes('/doan-quoc-gia/flags/')) flagRequests.push(new URL(req.url()).pathname);
  });
  await page.goto('/games/doan-quoc-gia.html');
  const flag = page.locator('.quiz-feedback-image');
  const status = page.locator('#game-status');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.locator('#clues')).toContainText('Tokyo');
  await expect(flag).toHaveCount(0);
  expect(flagRequests).toEqual([]);

  await page.keyboard.press('1');
  await expect(status).toContainText('Nhật Bản');
  await expect(flag).toHaveAttribute('alt', '');
  await expect(flag).toHaveAttribute('src', /\/jp\.svg$/);
  await expect.poll(() => flag.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);

  await page.clock.fastForward(1_350);
  await expect(page.locator('#clues')).toContainText('Seoul');
  await expect(flag).toHaveCount(0);
  expect(flagRequests.map(path => path.split('/').at(-1))).toEqual(['jp.svg']);

  await page.clock.fastForward(15_100);
  await expect(status).toContainText('Hàn Quốc');
  await expect(flag).toHaveAttribute('src', /\/kr\.svg$/);
  await expect.poll(() => flag.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
});
