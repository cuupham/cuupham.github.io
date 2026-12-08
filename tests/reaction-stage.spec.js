const { test, expect } = require('@playwright/test');

const games = [
  { slug: 'chup-anh', action: '#capture', hits: '#hits', random: .15, at: 810 },
  { slug: 'cau-ca', action: '#cast', hits: '#fish-caught', random: .1, at: 3470 },
];

async function opening(page, game) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(value => { Math.random = () => value; }, game.random);
  await page.goto(`/games/${game.slug}.html`);
}

async function insideViewport(page, selector, width, height) {
  const box = await page.locator(selector).boundingBox();
  expect(box, selector).not.toBeNull();
  expect(box.x, selector).toBeGreaterThanOrEqual(0);
  expect(box.y, selector).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, selector).toBeLessThanOrEqual(width + 1);
  expect(box.y + box.height, selector).toBeLessThanOrEqual(height + 1);
  return box;
}

for (const game of games) {
  test(`${game.slug}: 1560px centers playfield and gives stats two separate rails`, async ({ page }) => {
    await page.setViewportSize({ width: 1560, height: 918 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await opening(page, game);
    await expect(page.locator('#start')).toHaveText('Bắt đầu');
    const field = await insideViewport(page, '.play-area', 1560, 918);
    const primary = await insideViewport(page, '[data-stage-slot="primary"]', 1560, 918);
    const secondary = await insideViewport(page, '[data-stage-slot="secondary"]', 1560, 918);
    const guide = await insideViewport(page, '#game-guide', 1560, 918);
    expect(field.width).toBeGreaterThanOrEqual(675);
    expect(field.height).toBeGreaterThanOrEqual(395);
    expect(Math.abs(field.x + field.width / 2 - 780)).toBeLessThanOrEqual(1);
    expect(primary.x + primary.width).toBeLessThan(field.x);
    expect(secondary.x).toBeGreaterThan(field.x + field.width);
    expect(guide.x).toBeGreaterThan(field.x + field.width);
    await insideViewport(page, '#start', 1560, 918);

    await page.locator('#start').click();
    const playing = await insideViewport(page, '.play-area', 1560, 918);
    const action = await insideViewport(page, game.action, 1560, 918);
    expect(Math.abs(action.y - playing.y - playing.height)).toBeLessThanOrEqual(16);
    expect(action.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => scrollY)).toBe(0);

    await page.clock.runFor(game.at);
    await page.keyboard.press('Space');
    await expect(page.locator(game.hits)).toHaveText('1');
    await expect(page.locator('#score')).not.toHaveText('0');
  });

  for (const width of [320, 390]) {
    const height = width === 320 ? 700 : 844;
    test.describe(`${game.slug} ${width}px touch`, () => {
      test.use({ isMobile: true, hasTouch: true, viewport: { width, height } });
      test('keeps the first field and the working action visible without scroll', async ({ page }) => {
        await opening(page, game);
        await insideViewport(page, '#start', width, height);
        await insideViewport(page, '.play-area', width, height);
        await page.locator('#start').tap();

        const field = await insideViewport(page, '.play-area', width, height);
        const action = await insideViewport(page, game.action, width, height);
        expect(action.y - field.y - field.height).toBeLessThanOrEqual(16);
        expect(action.height).toBeGreaterThanOrEqual(44);
        expect(action.width).toBeGreaterThanOrEqual(44);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

        await page.clock.runFor(game.at);
        await page.locator(game.action).tap();
        await expect(page.locator(game.hits)).toHaveText('1');
        await expect(page.locator('#score')).not.toHaveText('0');
      });
    });
  }
}
