const { test, expect } = require('@playwright/test');

const pagePath = '/games/nhay-lo-co.html';
const recordKey = 'tobirift:nhay-lo-co:best';
const board = '#track';

async function tap(page, locator) {
  const point = await locator.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    return { x, y, hit: element.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.hit).toBe(true);
  await page.touchscreen.tap(point.x, point.y);
}

async function tabTo(page, locator) {
  for (let step = 0; step < 10 && !await locator.evaluate(element => element === document.activeElement); step++) {
    await page.keyboard.press('Tab');
  }
  await expect(locator).toBeFocused();
}

async function begin(page, touch = true) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { Math.random = () => .999; });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(pagePath);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const main = page.locator('main');
  await expect(main).toHaveClass(/is-visible/);
  await expect(main).toHaveCSS('transform', 'none');

  const start = page.locator('#start');
  if (touch) {
    await tap(page, start);
  } else {
    await tabTo(page, start);
    await page.keyboard.press('Enter');
  }
  const track = page.locator(board);
  await expect(track).toBeFocused();
  await page.clock.runFor(820);
  if (touch) await tap(page, track);
  else await page.keyboard.press('Space');
  await page.clock.runFor(300);
  await expect(page.locator('#score')).toHaveText('11');
  await expect(page.locator('#distance')).toHaveText('1');
  await expect(page.locator('#lives')).toHaveText('3');
  return errors;
}

async function finish(page) {
  await page.clock.runFor(5500);
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
  await expect(page.locator('#lives')).toHaveText('0');
  await expect(page.locator('#score')).toHaveText('11');
  await expect(page.locator('#best')).toHaveText('1');
  expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('1');
}

for (const { width, height, touch } of [
  { width: 640, height: 360, touch: true },
  { width: 1067, height: 815, touch: false },
]) {
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });

    test('natural result retains the actual related-game Tab destination and Enter follows it', async ({ page }) => {
      const errors = await begin(page, touch);
      const related = page.locator('.game-related a[href="/games/nhay-vuot.html"]');
      for (let step = 0; step < 4; step++) await page.keyboard.press('Tab');
      await expect(related).toBeFocused();
      await expect(related).toBeInViewport();
      const scroll = await page.evaluate(() => scrollY);
      expect(scroll).toBeGreaterThan(0);

      await finish(page);
      expect(await page.evaluate(() => scrollY)).toBe(scroll);
      await expect(related).toBeFocused();
      await expect(related).toBeInViewport();
      expect(errors).toEqual([]);

      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/games\/nhay-vuot\.html$/);
      await expect(page.getByRole('heading', { name: 'Nhảy vượt', exact: true })).toBeVisible();
    });
  });
}

test.describe('640×360 owned focus and tools', () => {
  test.use({ viewport: { width: 640, height: 360 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('natural result does not steal focus from the native fullscreen toolbar button', async ({ page }) => {
    const errors = await begin(page);
    const fullscreen = page.getByRole('button', { name: 'Toàn màn hình' });
    await tabTo(page, fullscreen);
    const scroll = await page.evaluate(() => scrollY);
    await finish(page);
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
    await expect(fullscreen).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.getAttribute('data-game-id')))
      .toBe('nhay-lo-co');
    await expect(page.locator('#score')).toHaveText('11');
    await expect(page.locator('#lives')).toHaveText('0');
    expect(errors).toEqual([]);
  });

  test('canvas-owned result brings the actual Replay back into view and Enter replays', async ({ page }) => {
    const errors = await begin(page);
    await page.mouse.move(320, 210);
    await page.mouse.wheel(0, 355);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(150);
    await expect(page.locator(board)).toBeFocused();

    await finish(page);
    const replay = page.locator('#restart');
    await expect(replay).toBeFocused();
    await expect(replay).toBeInViewport({ ratio: 1 });
    expect(await replay.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
    })).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.locator(board)).toBeFocused();
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#lives')).toHaveText('3');
    await expect(page.locator('#best')).toHaveText('1');
    expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('1');
    expect(errors).toEqual([]);
  });
});
