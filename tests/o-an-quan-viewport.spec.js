const { test, expect } = require('@playwright/test');

const path = '/games/o-an-quan.html';

async function withinView(page, selectors) {
  for (const selector of selectors) {
    await expect(page.locator(selector), selector).toBeInViewport({ ratio: 1 });
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
}

const board = '.o-an-quan-board';
const pit = 'button[data-pit="0"]';
const directions = ['#directions [data-direction="-1"]', '#directions [data-direction="1"]'];

test('Ô ăn quan centers its board and keeps direction choices visible through keyboard play', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto(path);
  await withinView(page, ['#start', board, '#player-score', '#computer-score', '#turn', '#game-guide', '#rules']);
  const table = await page.locator('.o-an-quan-play').boundingBox();
  const rail = await page.locator('.o-an-quan-stage > .hud').boundingBox();
  const guide = await page.locator('#game-guide').boundingBox();
  expect(Math.abs(table.x + table.width / 2 - 780)).toBeLessThanOrEqual(1);
  expect(table.width).toBeGreaterThanOrEqual(700);
  expect(rail.x + rail.width).toBeLessThan(table.x);
  expect(guide.x).toBeGreaterThan(table.x + table.width);
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).press('Enter');
  await expect(page.locator(pit)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator(directions[0])).toBeFocused();
  await withinView(page, [board, pit, ...directions]);
  await page.keyboard.press('Enter');
  await expect(page.locator('#round-status')).toContainText('Đến lượt');
  await expect(page.locator('#directions')).toBeHidden();
});

for (const [width, height] of [[390, 844], [320, 700], [667, 375]]) {
  test.describe(`Ô ăn quan ${width}px touch`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });
    test('chooses a pit and scatters without scrolling or shrinking touch targets', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('tobirift:o-an-quan:dan-gian:best', JSON.stringify({ wins: 3, margin: 11 }));
      });
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      await page.goto(path);
      await withinView(page, ['#start', board, '#player-score', '#computer-score', '#turn']);
      await page.getByRole('button', { name: 'Bắt đầu', exact: true }).tap();
      await page.locator(pit).tap();
      await expect(page.locator(pit)).toHaveAttribute('aria-pressed', 'true');
      await withinView(page, [board, pit, ...directions]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      for (const selector of [pit, ...directions]) {
        const { width: hitWidth, height: hitHeight } = await page.locator(selector).boundingBox();
        expect(Math.min(hitWidth, hitHeight)).toBeGreaterThanOrEqual(44);
      }
      await page.locator(directions[1]).tap();
      await expect(page.locator(pit).locator('strong')).toHaveText('0');
      await expect(page.locator('#directions')).toBeHidden();
      await expect(page.locator('#round-status')).toContainText('Bạn rải phải');
      await page.clock.runFor(180);
      await expect(page.locator('button[data-pit="1"] strong')).toHaveText('6');
      await page.locator('[data-game-restart="restart"]').tap();
      await expect(page.locator(pit).locator('strong')).toHaveText('5');
      await expect(page.locator('#best-score')).toHaveText('3 ván thắng · Hiệu điểm +11');
    });
  });
}
