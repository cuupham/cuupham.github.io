const { test, expect } = require('@playwright/test');

async function fullBox(page, selector) {
  const box = await page.locator(selector).boundingBox();
  expect(box, selector).not.toBeNull();
  const safeTop = await page.locator('.site-header').evaluate(header => header.getBoundingClientRect().bottom);
  const { width, height } = page.viewportSize();
  expect(box.y, selector).toBeGreaterThanOrEqual(safeTop - 1);
  expect(box.y + box.height, selector).toBeLessThanOrEqual(height + 1);
  expect(box.x, selector).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width, selector).toBeLessThanOrEqual(width + 1);
  return box;
}

for (const [width, height, paced] of [[320, 700, true], [390, 844, false], [640, 360, true], [844, 390, false], [1560, 918, false]]) {
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 900, colorScheme: paced ? 'dark' : 'light' });

    test('sees the court, controls and clock from opening to replay without page scroll', async ({ page }) => {
      const startTime = new Date('2026-12-08T12:00:00Z');
      await page.clock.install({ time: startTime });
      await page.clock.pauseAt(new Date(+startTime + 500));
      await page.addInitScript(() => {
        Math.random = () => .5;
        localStorage.setItem('tobirift:keo-co:best', '7');
      });
      await page.goto('/games/keo-co.html');
      await page.locator('#pull').waitFor();
      await page.evaluate(() => document.fonts.ready);
      const pull = page.locator('#pull');
      const court = await fullBox(page, '.keo-co-court');
      expect(Math.abs(court.x + court.width / 2 - width / 2)).toBeLessThan(2);
      if (width > 1000) expect(court.width).toBeGreaterThanOrEqual(730);
      await fullBox(page, '#keo-co-mode');
      await fullBox(page, '#time');
      await fullBox(page, '#keo-co-mode-help');
      const start = await fullBox(page, '#pull');
      expect(start.height).toBeGreaterThanOrEqual(44);
      if (paced) await page.locator('#keo-co-mode').selectOption('paced');
      const rawPull = async () => {
        const box = await fullBox(page, '#pull');
        if (width < 900) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      };
      const shift = () => page.locator('#rope').evaluate(rope => parseFloat(rope.style.getPropertyValue('--rope-shift')));
      const noScroll = () => expect(page.evaluate(() => scrollY)).resolves.toBe(0);
      await rawPull();
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
      await expect(page.locator('#time')).toHaveText('10 giây');
      const active = await fullBox(page, '#pull');
      expect(Math.abs(active.y - start.y)).toBeLessThan(2);
      await noScroll();

      const prev = await shift();
      await rawPull();
      expect(await shift()).toBeLessThan(prev);
      if (paced) {
        await expect(page.locator('#pace-status')).toHaveText('Đang kéo tự động…');
        await fullBox(page, '#pace-status');
        await expect(pull).toHaveAttribute('aria-disabled', 'true');
        await page.clock.runFor(2_000);
        await expect(page.locator('#pace-status')).toHaveText('Đang hồi sức…');
        await page.clock.runFor(1_100);
        await expect(page.locator('#pace-status')).toHaveText('Sẵn sàng kéo.');
      } else {
        const first = await shift();
        await pull.press('Space');
        expect(await shift()).toBeLessThan(first);
      }

      await page.clock.runFor(10_050);
      await expect(pull).toHaveText('Hiệp tiếp theo');
      await fullBox(page, '.keo-co-court');
      await fullBox(page, '#time');
      await noScroll();
      await rawPull();
      await page.clock.runFor(10_050);
      await expect(pull).toHaveText('Chơi lại');
      await expect(page.locator('#game-summary')).toHaveText(paced ? 'Tỉ số 0–2 · Không ghi kỷ lục' : 'Tỉ số 0–2');
      const outcome = await fullBox(page, '#game-status');
      const summary = await fullBox(page, '#game-summary');
      const replay = await fullBox(page, '#pull');
      expect(outcome.y + outcome.height).toBeLessThan(summary.y);
      expect(summary.y + summary.height).toBeLessThan(replay.y);
      await fullBox(page, '.keo-co-court');
      await fullBox(page, '#time');
      await noScroll();
      await rawPull();
      await expect(page.locator('#round')).toHaveText('1/3');
      await expect(page.locator('#time')).toHaveText('10 giây');
      await expect(page.locator('#best')).toHaveText('7 trận');
      await noScroll();
    });
  });
}
