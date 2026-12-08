const { test, expect } = require('@playwright/test');

const slugs = ['doan-mon-an', 'doan-quoc-gia', 'doan-con-vat'];

for (const slug of slugs) {
  test(`${slug}: one timed game saves the record and allows a replay`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.clock.install();
    await page.addInitScript(slug => {
      localStorage.setItem(`tobirift:${slug}:best`, '40');
      // Fisher-Yates puts the real answer in slot four with this fixed generator.
      Math.random = () => 0;
    }, slug);

    await page.goto(`/games/${slug}.html`);
    const start = page.getByRole('button', { name: 'Bắt đầu', exact: true });
    const overlay = page.locator('[data-game-overlay]');
    const round = page.locator('#round');
    const answers = page.locator('#answers button');
    await expect(overlay.getByRole('button')).toHaveCount(1);
    await expect(page.getByText('Luyện tập', { exact: true })).toHaveCount(0);
    await expect(page.locator('#best')).toHaveText('40');
    await start.click();
    await expect(answers.first()).toBeFocused();
    await expect(page.locator('#time')).toHaveText('15 giây');
    await expect(round).toHaveText('1/10');
    const target = await answers.last().boundingBox();
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

    await page.clock.fastForward(15_001);
    await expect(page.locator('#game-status')).toContainText('Hết giờ');
    await expect(answers.last()).toHaveAttribute('data-correct', '');
    await expect(page.locator('#score')).toHaveText('0');
    await page.clock.fastForward(1_350);

    for (let question = 2; question <= 10; question++) {
      await expect(round).toHaveText(`${question}/10`);
      if (question % 2 === 0) await page.keyboard.press('4');
      else await answers.last().click();
      await expect(page.locator('#game-status')).toContainText('Chính xác');
      await expect(page.locator('#score')).toHaveText(String((question - 1) * 10));
      await page.clock.fastForward(1_350);
    }
    await expect(page.locator('#game-summary')).toContainText('9/10 câu · 90 điểm. Kỷ lục: 90 điểm.');
    const replay = overlay.getByRole('button', { name: 'Chơi lại', exact: true });
    await expect(overlay.getByRole('button')).toHaveCount(1);
    await expect(replay).toBeFocused();
    await expect(page.locator('#best')).toHaveText('90');
    expect(await page.evaluate(slug => localStorage.getItem(`tobirift:${slug}:best`), slug)).toBe('90');

    await replay.click();
    await expect(round).toHaveText('1/10');
    await expect(page.locator('#time')).toHaveText('15 giây');
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best')).toHaveText('90');
  });
}
