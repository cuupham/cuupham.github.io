const { test, expect } = require('@playwright/test');

const path = '/games/go-phim.html';
const letter = '.go-phim-letter';
const metrics = ['.site-header', '.go-phim-identity', '.go-phim-hud', '#letter-board', '#start', '.game-toolbar', '#round-status'];

async function openGame(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Alternating valid lanes, letter N, original spawn/clock logic.
  await page.addInitScript(() => { Math.random = () => .5; });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
}

function boxes(page) {
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
    const { x, y, width, height, left, right, top, bottom } = document.querySelector(selector).getBoundingClientRect();
    return [selector, { x, y, width, height, left, right, top, bottom }];
  })), metrics);
}

function expectInView(rect, width, height, topEdge) {
  expect(rect.width).toBeGreaterThan(0);
  expect(rect.top).toBeGreaterThanOrEqual(topEdge - .5);
  expect(rect.bottom).toBeLessThanOrEqual(height + .5);
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(width + .5);
}

async function center(page, selector) {
  return page.locator(selector).first().evaluate(element => {
    const { left, top, width, height, bottom } = element.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    return { x, y, width, height, bottom, reachable: element.contains(document.elementFromPoint(x, y)) };
  });
}

async function rawCenter(page, selector, touch) {
  const point = await center(page, selector);
  expect(point.reachable).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
  return point;
}

async function assertDeck(page, width, height) {
  const live = await boxes(page);
  const header = live['.site-header'].bottom;
  for (const selector of metrics.slice(1).filter(selector => selector !== '#start')) {
    expectInView(live[selector], width, height, header);
  }
  const hudChips = await page.locator('.go-phim-hud .stat-chip').evaluateAll(chips => chips.map(chip => {
    const bounds = chip.getBoundingClientRect();
    return [bounds.width, bounds.height];
  }));
  expect(hudChips).toHaveLength(5);
  for (const chip of hudChips) {
    expect(chip[0]).toBeCloseTo(hudChips[0][0], 0);
    expect(chip[1]).toBeCloseTo(hudChips[0][1], 0);
  }
  expect(Math.abs((live['#letter-board'].left + live['#letter-board'].right) / 2 - width / 2)).toBeLessThan(1);
  return live;
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light']]) {
  test.describe(`Gõ phím touch ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true, colorScheme });

    test('raw Start, correctly timed 44px letter tap and Replay all work without locator scrolling', async ({ page }) => {
      await openGame(page);
      const ready = await boxes(page);
      expectInView(ready['#start'], width, height, ready['.site-header'].bottom);
      expect(ready['#start'].height).toBeGreaterThanOrEqual(44);

      // Reproduce a user who has already scrolled, leaving only the title
      // edge hidden under the sticky header but the native Start exposed.
      await page.evaluate(y => window.scrollTo(0, y), ready['.go-phim-identity'].top - ready['.site-header'].bottom + 24);
      const partial = await boxes(page);
      expect(partial['.go-phim-identity'].top).toBeLessThan(partial['.site-header'].bottom);
      await rawCenter(page, '#start', true);
      await expect(page.locator('#letter-board')).toBeFocused();
      await expect(page.locator('#time')).toHaveText('60 giây');
      const live = await assertDeck(page, width, height);

      await page.clock.runFor(5500); // 100ms before the first letter lands.
      await expect(page.locator(letter).first()).toHaveText('N');
      const target = await rawCenter(page, letter, true);
      expect(target.width).toBeCloseTo(44, 1);
      expect(target.height).toBeCloseTo(44, 1);
      expect(live['#letter-board'].bottom - target.bottom).toBeLessThan(16);
      await page.touchscreen.tap(target.x, target.y);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#hits')).toHaveText('1');
      await expect(page.locator('#lives')).toHaveText('3');

      await page.clock.fastForward(4200);
      await expect(page.locator('#game-status')).toHaveText('Hết mạng!');
      await expect(page.locator('#lives')).toHaveText('0');
      const ended = await assertDeck(page, width, height);
      expectInView(ended['#start'], width, height, ended['.site-header'].bottom);
      await rawCenter(page, '#start', true);
      await expect(page.locator('#time')).toHaveText('60 giây');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('10');
    });
  });
}

for (const colorScheme of ['dark', 'light']) {
  test.describe(`Gõ phím desktop ${colorScheme}`, () => {
    test.use({ viewport: { width: 1560, height: 918 }, colorScheme });

    test('wider board with visible hit line; wrong and right keys then all three genuine landings', async ({ page }) => {
      await openGame(page);
      const start = page.locator('#start');
      for (let i = 0; i < 20 && !await start.evaluate(el => el === document.activeElement); i++) {
        await page.keyboard.press('Tab');
      }
      await expect(start).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#letter-board')).toBeFocused();
      const live = await assertDeck(page, 1560, 918);
      expect(live['#letter-board'].width).toBeGreaterThanOrEqual(760);
      expect(await page.evaluate(() => scrollY)).toBe(0);

      await page.clock.runFor(5450);
      await page.keyboard.press('z');
      await expect(page.locator('#round-status')).toHaveText('Không có chữ Z đang rơi.');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#lives')).toHaveText('3');
      const beforeHit = await center(page, letter);
      expect(beforeHit.reachable).toBe(true);
      expect(live['#letter-board'].bottom - beforeHit.bottom).toBeLessThan(18);
      await page.keyboard.press('n');
      await expect(page.locator('#round-status')).toHaveText('Đúng chữ N! +10 điểm.');
      await expect(page.locator('#score')).toHaveText('10');
      await page.clock.runFor(1410);
      await expect(page.locator('#round-status')).toContainText('đã chạm đáy');
      await expect(page.locator('#lives')).toHaveText('2');
      await page.clock.runFor(1110);
      await expect(page.locator('#lives')).toHaveText('1');
      await page.clock.runFor(1300);
      await expect(page.locator('#lives')).toHaveText('0');
      await expect(page.locator('#game-status')).toHaveText('Hết mạng!');
      expect(await page.evaluate(() => localStorage.getItem('tobirift:go-phim:best'))).toBe('10');
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  });
}

test('Tab can leave and return to a native letter; the real finish clock reaches 0 from 1 without life loss', async ({ page }) => {
  await openGame(page);
  await rawCenter(page, '#start', false);
  await page.keyboard.press('Tab');
  await expect(page.locator(letter).first()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.game-toolbar-library')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator(letter).first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#letter-board')).toBeFocused();
  await expect(page.locator('#score')).toHaveText('10');

  // Jump the browser clock while no letter is falling. The game itself
  // handles the final spawn and deadline; the internal state is not touched.
  await page.clock.fastForward(59_650);
  await expect(page.locator('#time')).toHaveText('1 giây');
  await expect(page.locator('#lives')).toHaveText('3');
  await page.clock.runFor(400);
  await expect(page.locator('#time')).toHaveText('0 giây');
  await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
  await expect(page.locator('#game-overlay .game-end-record')).toHaveText('Kỷ lục: 10');
  await rawCenter(page, '#start', false);
  await expect(page.locator('#time')).toHaveText('60 giây');
});

test.describe('Gõ phím in fullscreen landscape', () => {
  test.use({ viewport: { width: 640, height: 360 } });

  test('native exit keeps focus, the clock and the hit line in the viewport', async ({ page }) => {
    await openGame(page);
    await rawCenter(page, '#start', false);
    await rawCenter(page, '.game-fullscreen', false);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#letter-board').focus();
    await page.keyboard.press('n');
    await expect(page.locator('#score')).toHaveText('10');
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
    });
    await page.clock.runFor(48);
    await expect(page.locator('#letter-board')).toBeFocused();
    await expect(page.locator('#time')).toHaveText('60 giây');
    await assertDeck(page, 640, 360);
  });
});
