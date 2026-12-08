const { test, expect } = require('@playwright/test');

const games = [
  { slug: 'chup-anh', action: '#capture', hits: '#hits', random: .15, at: 810 },
  { slug: 'cau-ca', action: '#cast', hits: '#fish-caught', random: .1, at: 3470 },
];

async function opening(page, game, colorScheme) {
  // Keep the geometry steady while the clock is paused for game timing.
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(value => { Math.random = () => value; }, game.random);
  await page.goto(`/games/${game.slug}.html`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('main[data-reveal]')).toHaveClass(/\bis-visible\b/);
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

async function noScroll(page, label) {
  expect(await page.evaluate(() => [window.scrollX, window.scrollY]), label).toEqual([0, 0]);
}

async function pressVisibleButton(page, selector, width, height, pointer) {
  const target = page.locator(selector);
  await expect(target).toBeEnabled();
  await insideViewport(page, selector, width, height);
  // Locator.tap/click can silently scroll a target before dispatching input.
  // Verify this center actually receives input, then use viewport coordinates.
  const { x, y, hit } = await target.evaluate(button => {
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    return { x, y, hit: button.contains(document.elementFromPoint(x, y)) };
  });
  expect(hit, `${selector} receives input at its visible center`).toBe(true);
  await noScroll(page, `before ${selector}`);
  if (pointer === 'touch') await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await noScroll(page, `after ${selector}`);
}

for (const game of games) {
  test(`${game.slug}: 1560px centers playfield and gives stats two separate rails`, async ({ page }) => {
    await page.setViewportSize({ width: 1560, height: 918 });
    await opening(page, game, 'dark');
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
    await pressVisibleButton(page, '#start', 1560, 918, 'mouse');
    const playing = await insideViewport(page, '.play-area', 1560, 918);
    const action = await insideViewport(page, game.action, 1560, 918);
    expect(Math.abs(action.y - playing.y - playing.height)).toBeLessThanOrEqual(16);
    expect(action.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator(game.action)).toBeFocused();
    await expect(page.locator('#score')).toHaveText('0');

    await page.clock.runFor(game.at);
    await noScroll(page, 'before keyboard action');
    await page.keyboard.press('Space');
    await expect(page.locator(game.hits)).toHaveText('1');
    await expect(page.locator('#score')).toHaveText('10');
    await noScroll(page, 'after keyboard action');
  });

  for (const width of [320, 390]) {
    const height = width === 320 ? 700 : 844;
    test.describe(`${game.slug} ${width}px touch`, () => {
      test.use({ isMobile: true, hasTouch: true, viewport: { width, height } });
      test('keeps the first field and the working action visible without scroll', async ({ page }) => {
        await opening(page, game);
        await insideViewport(page, '.play-area', width, height);
        await pressVisibleButton(page, '#start', width, height, 'touch');

        const field = await insideViewport(page, '.play-area', width, height);
        const action = await insideViewport(page, game.action, width, height);
        expect(action.y - field.y - field.height).toBeLessThanOrEqual(16);
        expect(action.height).toBeGreaterThanOrEqual(44);
        expect(action.width).toBeGreaterThanOrEqual(44);
        await noScroll(page, 'playing layout');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

        await expect(page.locator('#score')).toHaveText('0');
        await page.clock.runFor(game.at);
        await pressVisibleButton(page, game.action, width, height, 'touch');
        await expect(page.locator(game.hits)).toHaveText('1');
        await expect(page.locator('#score')).toHaveText('10');
        await noScroll(page, 'after scoring');
      });
    });
  }
}
