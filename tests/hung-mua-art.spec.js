const { test, expect } = require('@playwright/test');

const path = '/games/hung-mua.html';

test.describe('Hứng mưa illustrated play deck', () => {
  test.use({ viewport: { width: 1560, height: 918 }, colorScheme: 'dark', reducedMotion: 'reduce' });

  test('loads the local scene, aligns the two stat panels and keeps one guide in fullscreen', async ({ page }) => {
    const scene = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/assets/images/games/hung-mua/courtyard.svg');
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect((await scene).ok()).toBe(true);

    await expect(page.getByRole('heading', { name: 'Cách chơi', exact: true })).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Cách chơi', exact: true })).toHaveCount(0);
    const field = page.locator('#field');
    const bucket = page.locator('#bucket');
    await expect(bucket.locator('svg')).toBeVisible();
    const [fieldBox, bucketBox, left, right] = await Promise.all(
      ['#field', '#bucket', '[data-stage-slot="primary"]', '[data-stage-slot="secondary"]']
        .map(selector => page.locator(selector).boundingBox()));
    expect(Math.abs(left.y - right.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(left.width - right.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(bucketBox.width / fieldBox.width - .18)).toBeLessThan(.005);
    expect(Math.abs((bucketBox.y - fieldBox.y) / fieldBox.height - .86)).toBeLessThan(.005);

    const controls = await page.locator('.hung-mua-game .game-toolbar > :is(a, button)').evaluateAll(
      elements => elements.map(element => [element.offsetWidth, element.offsetHeight]));
    expect(controls).toHaveLength(3);
    expect(controls.every(([width, height]) => width >= 44 && height >= 44)).toBe(true);
    expect(new Set(controls.map(dimensions => dimensions.join('x'))).size).toBe(1);

    const fullscreen = page.getByRole('button', { name: 'Toàn màn hình' });
    await fullscreen.click();
    await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toHaveAttribute('aria-pressed', 'true');
    await expect(field).toBeInViewport({ ratio: 1 });
    await expect(bucket).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Thoát toàn màn hình' }).click();
    await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Hứng mưa touch catch feedback', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: 'light' });

  test('shows quiet +10 and −10 at the same bucket while maintaining the real score and count', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1_000);
    await page.addInitScript(() => { Math.random = () => .25; });
    await page.goto(path);

    const start = page.locator('#start');
    await expect(start).toBeInViewport({ ratio: 1 });
    const button = await start.boundingBox();
    await page.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2);
    const field = await page.locator('#field').boundingBox();
    await page.touchscreen.tap(field.x + field.width * .265, field.y + field.height * .55);

    const impact = page.locator('#catch-impact');
    await page.clock.runFor(2_160);
    await expect(impact).toBeVisible();
    await expect(impact).toHaveText('+10');
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#caught')).toHaveText('1');

    await page.clock.runFor(340);
    await expect(impact).toBeHidden();
    await page.clock.runFor(2_800);
    await expect(impact).toBeVisible();
    await expect(impact).toHaveText('−10');
    await expect(page.locator('#score')).toHaveText('50');
    await expect(page.locator('#caught')).toHaveText('6');
    await expect(page.locator('#time')).toHaveText('55 giây');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});

for (const [width, height] of [[640, 360], [844, 390]]) {
  test.describe(`Hứng mưa landscape rails at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

    test('aligns both HUDs without moving the field or clipping the Start and catch line', async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const field = page.locator('#field');
      const bucket = page.locator('#bucket');
      const start = page.locator('#start');
      const before = await field.boundingBox();
      await expect(field).toBeInViewport({ ratio: 1 });
      await expect(bucket).toBeInViewport({ ratio: 1 });
      await expect(start).toBeInViewport({ ratio: 1 });
      const measureRails = () => page.locator('.hung-mua-hud').evaluateAll(rails => rails.map(rail => {
        const box = rail.getBoundingClientRect();
        return {
          top: box.top,
          bottom: box.bottom,
          cells: Array.from(rail.children, cell => cell.getBoundingClientRect().height),
        };
      }));
      const rails = await measureRails();
      expect(rails).toHaveLength(2);
      expect(rails[0]).toEqual(rails[1]);
      expect(rails[0].cells[0]).toBe(rails[0].cells[1]);
      expect(rails[0].bottom).toBeLessThanOrEqual(height);
      expect(Math.abs(before.x + before.width / 2 - width / 2)).toBeLessThanOrEqual(1);

      const cta = await start.boundingBox();
      await page.touchscreen.tap(cta.x + cta.width / 2, cta.y + cta.height / 2);
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
      await expect(bucket).toBeInViewport({ ratio: 1 });
      expect(await field.boundingBox()).toEqual(before);
      expect(await measureRails()).toEqual(rails);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });
  });
}
