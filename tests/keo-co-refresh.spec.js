const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    Math.random = () => .5;
    localStorage.setItem('tobirift:keo-co:best', '7');
  });
  await page.goto('/games/keo-co.html');
});

test('paced Tug of War can win with six isolated activations and leaves the classic record intact', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#keo-co-mode').selectOption('paced');
  const pull = page.locator('#pull');
  const pace = page.locator('#pace-status');
  await pull.click();
  await expect(page.locator('#keo-co-mode')).toBeDisabled();
  expect((await pull.boundingBox()).height).toBeGreaterThanOrEqual(44);
  for (let round = 0; round < 2; round += 1) {
    for (let burst = 0; burst < 3; burst += 1) {
      await expect(pace).toContainText('Sẵn sàng kéo');
      await pull.press('Enter');
      await expect(pull).toBeDisabled();
      await expect(pace).toContainText('Đang kéo');
      await page.clock.runFor(2_000);
      await expect(pace).toContainText('hồi sức');
      await page.clock.runFor(1_100);
    }
    await page.clock.runFor(850);
    await expect(page.locator('#score')).toHaveText(String(round + 1));
    if (round === 0) {
      await expect(pull).toHaveText('Hiệp tiếp theo');
      await pull.click();
    }
  }
  await expect(page.locator('#game-status')).toHaveText('Bạn thắng trận!');
  await expect(page.locator('#game-summary')).toContainText('Không ghi kỷ lục');
  await expect(page.locator('#best')).toHaveText('7 trận');
  expect(await page.evaluate(() => localStorage.getItem('tobirift:keo-co:best'))).toBe('7');
  await expect(page.locator('#keo-co-mode')).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('classic Tug of War still reads and increments the existing record only on a match win', async ({ page }) => {
  const pull = page.locator('#pull');
  await pull.press('Enter');
  for (let round = 0; round < 2; round += 1) {
    for (let hit = 0; hit < 45; hit += 1) await pull.press('Space');
    await page.clock.runFor(10_050);
    if (round === 0) {
      await expect(page.locator('#best')).toHaveText('7 trận');
      await pull.press('Enter');
    }
  }
  await expect(page.locator('#game-status')).toHaveText('Bạn thắng trận!');
  await expect(page.locator('#best')).toHaveText('8 trận');
  expect(await page.evaluate(() => localStorage.getItem('tobirift:keo-co:best'))).toBe('8');
});

test('toolbar restarts a paced match in place with a fresh clock and preserved mode', async ({ page }) => {
  await page.locator('#keo-co-mode').selectOption('paced');
  const pull = page.locator('#pull');
  await pull.click();
  await page.clock.runFor(10_050);
  await pull.click();
  await expect(page.locator('#round')).toHaveText('2/3');
  await page.clock.runFor(8_000);
  await pull.press('Enter');
  await expect(pull).toBeDisabled();
  await page.evaluate(() => { window.tugRestartSentinel = 'same-page'; });
  await page.locator('#restart-match').click();
  await expect(page.locator('#keo-co-mode')).toHaveValue('paced');
  await expect(page.locator('#round')).toHaveText('1/3');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#time')).toHaveText('10 giây');
  await expect(pull).toBeFocused();
  await expect(pull).toBeEnabled();
  await page.clock.runFor(2_400);
  await expect(pull).toHaveText('Kéo theo nhịp');
  expect(await page.evaluate(() => window.tugRestartSentinel)).toBe('same-page');
});
