const { test, expect } = require('@playwright/test');

const slugs = ['doan-mon-an', 'doan-quoc-gia', 'doan-con-vat'];

for (const slug of slugs) {
  test(`${slug}: untimed practice waits for the player and leaves the classic record intact`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.clock.install();
    await page.addInitScript(slug => {
      localStorage.setItem(`tobirift:${slug}:best`, '40');
      // Fisher-Yates puts the real answer in slot four with this fixed generator.
      Math.random = () => 0;
    }, slug);

    await page.goto(`/games/${slug}.html`);
    const practice = page.locator('#practice');
    const round = page.locator('#round');
    const next = page.locator('#quiz-next');
    const answers = page.locator('#answers button');
    await expect(practice).toBeVisible();
    await practice.click();
    await expect(answers.first()).toBeFocused();
    await expect(page.locator('#time')).toHaveText('Luyện tập');
    await page.clock.fastForward(20_000);
    await expect(round).toHaveText('1/10');
    const target = await answers.last().boundingBox();
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

    // Answer by keyboard, leave the feedback in place, then continue by touch/click.
    await page.keyboard.press('4');
    await expect(page.locator('#game-status')).toContainText('Chính xác');
    await expect(answers.last()).toHaveAttribute('data-correct', '');
    await expect(next).toBeFocused();
    await page.clock.fastForward(20_000);
    await expect(round).toHaveText('1/10');
    await next.click();

    for (let question = 2; question <= 10; question++) {
      await expect(round).toHaveText(`${question}/10`);
      await expect(answers.first()).toBeFocused();
      await page.keyboard.press('4');
      await next.click();
    }
    await expect(page.locator('#game-summary')).toContainText('100 điểm');
    await expect(page.locator('#game-summary')).toContainText('không lưu vào kỷ lục');
    await expect(practice).toBeFocused();
    await expect(practice).toHaveText('Luyện lại');
    await expect(page.locator('#start')).toHaveText('Chơi thử thách');
    await expect(page.locator('#best')).toHaveText('40');
    expect(await page.evaluate(slug => localStorage.getItem(`tobirift:${slug}:best`), slug)).toBe('40');
  });
}

test('classic quiz retains the 15-second timer, automatic advance, and record storage', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/games/doan-mon-an.html');
  await page.locator('#start').click();
  await expect(page.locator('#round')).toHaveText('1/10');
  await expect(page.locator('#time')).toHaveText('15 giây');
  await page.clock.fastForward(15_001);
  await expect(page.locator('#game-status')).toContainText('Hết giờ');
  await expect(page.locator('#quiz-next')).toBeHidden();
  await page.clock.fastForward(1_350);

  for (let question = 2; question <= 10; question++) {
    await expect(page.locator('#round')).toHaveText(`${question}/10`);
    await page.locator('#answers button').last().click();
    await expect(page.locator('#score')).toHaveText(String((question - 1) * 10));
    await page.clock.fastForward(1_350);
  }
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await expect(page.locator('#best')).toHaveText('90');
  expect(await page.evaluate(() => localStorage.getItem('tobirift:doan-mon-an:best'))).toBe('90');
});
