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
  await expect(page.locator('#start')).toBeFocused();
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

for (const [width, height, colorScheme, hasTouch] of [[320, 700, 'dark', true], [640, 360, 'light', true], [1560, 918, 'dark', false]]) {
  test.describe(`Gõ phím keyboard ownership ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch, isMobile: hasTouch });

    test('outside keys are untouched; Tab and a real blank lane tap/click re-enter the board', async ({ page }) => {
      await openGame(page);
      const board = page.locator('#letter-board');
      const library = page.locator('.game-toolbar-library');
      await rawCenter(page, '#start', hasTouch);
      await expect(board).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator(letter).first()).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(library).toBeFocused();
      await page.evaluate(() => {
        window.outsideKeys = [];
        window.addEventListener('keydown', event => window.outsideKeys.push([event.key, event.defaultPrevented]));
      });
      await page.keyboard.press('n');
      await page.keyboard.press('z');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#round-status')).toHaveText('Đang chơi.');
      expect(await page.evaluate(() => window.outsideKeys)).toEqual([['n', false], ['z', false]]);

      await page.keyboard.press('Shift+Tab');
      await expect(page.locator(letter).first()).toBeFocused();
      await page.keyboard.press('Shift+n');
      await expect(board).toBeFocused(); // The owned native tile was removed.
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator(letter)).toHaveCount(0);
      await page.keyboard.press('Tab');
      await expect(library).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(board).toBeFocused(); // Tab re-entry also works between spawns.
      await page.keyboard.press('Tab');
      await expect(library).toBeFocused();
      const before = await page.evaluate(() => scrollY);
      await rawCenter(page, '.go-phim-lane', hasTouch);
      await expect(board).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(before);
      await page.clock.runFor(1300);
      await expect(page.locator(letter)).toHaveCount(1);
      await page.keyboard.press('n');
      await expect(page.locator('#score')).toHaveText('20');
      await expect(page.locator('#lives')).toHaveText('3');
    });
  });
}

test('ignores consumed, composing, repeat and modified input without taking a native key over', async ({ page }) => {
  await openGame(page);
  await rawCenter(page, '#start', false);
  const board = page.locator('#letter-board');
  await expect(board).toBeFocused();
  const cancellations = await board.evaluate(element => {
    const dispatch = init => {
      const event = new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true, ...init });
      element.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const untouched = [
      dispatch({ isComposing: true }), dispatch({ repeat: true }), dispatch({ altKey: true }),
      dispatch({ ctrlKey: true }), dispatch({ metaKey: true }),
    ];
    element.addEventListener('keydown', event => event.preventDefault(), { capture: true, once: true });
    return { untouched, consumed: dispatch({}) };
  });
  expect(cancellations).toEqual({ untouched: [false, false, false, false, false], consumed: true });
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#round-status')).toHaveText('Đang chơi.');
  await page.keyboard.press('n');
  await expect(page.locator('#score')).toHaveText('10');
});

test('loss preserves outside focus but restores Replay when an expiring letter owned focus', async ({ page }) => {
  await openGame(page);
  const board = page.locator('#letter-board');
  const start = page.locator('#start');
  const library = page.locator('.game-toolbar-library');
  const status = page.locator('#game-status');
  await rawCenter(page, '#start', false);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(library).toBeFocused();
  const scroll = await page.evaluate(() => scrollY);
  await page.clock.runFor(8500);
  await expect(status).toHaveText('Hết mạng!');
  await expect(library).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(scroll);

  await rawCenter(page, '#start', false);
  await page.keyboard.press('Tab');
  await expect(page.locator(letter).first()).toBeFocused();
  await page.clock.runFor(5650);
  await expect(page.locator('#lives')).toHaveText('2');
  await expect(board).toBeFocused(); // Natural fall, not an intentional hit.
  await page.clock.runFor(2500);
  await expect(status).toHaveText('Hết mạng!');
  await expect(start).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(board).toBeFocused();
  await expect(page.locator('#time')).toHaveText('60 giây');
});

test('a full unskipped 60 game seconds keep header focus on timeout and save earned hits', async ({ page }) => {
  await openGame(page);
  await rawCenter(page, '#start', false);
  const board = page.locator('#letter-board');
  const tiles = page.locator(letter);
  const clock = page.locator('#time');
  await expect(board).toBeFocused();
  let hits = 0;
  for (let elapsed = 0; elapsed <= 59_200; elapsed += 800) {
    if (elapsed) await page.clock.runFor(800);
    const letters = await tiles.count();
    for (let i = 0; i < letters; i++) await page.keyboard.press('n');
    hits += letters;
  }
  expect(hits).toBeGreaterThan(60);
  await expect(page.locator('#lives')).toHaveText('3');
  await expect(page.locator('#score')).toHaveText(String(hits * 10));
  await expect(clock).toHaveText('1 giây');
  const header = page.locator('.theme-toggle');
  await rawCenter(page, '.theme-toggle', false);
  await expect(header).toBeFocused();
  const before = await page.evaluate(() => scrollY);
  await page.clock.runFor(799);
  await expect(clock).toHaveText('1 giây');
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  await page.clock.runFor(17); // One animation frame beyond the 60,000 ms deadline.
  await expect(clock).toHaveText('0 giây');
  await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
  await expect(header).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(before);
  await expect(page.locator('#lives')).toHaveText('3');
  expect(await page.evaluate(() => localStorage.getItem('tobirift:go-phim:best'))).toBe(String(hits * 10));
});

test('typing still hits the oldest matching letter without stealing a newer tile’s focus', async ({ page }) => {
  await openGame(page);
  await rawCenter(page, '#start', false);
  const tiles = page.locator(letter);
  await page.clock.runFor(1300);
  await expect(tiles).toHaveText(['N', 'N']);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const newer = await tiles.nth(1).elementHandle();
  expect(await newer.evaluate(tile => document.activeElement === tile)).toBe(true);
  await page.keyboard.press('n');
  await expect(page.locator('#score')).toHaveText('10');
  await expect(tiles).toHaveCount(1);
  expect(await newer.evaluate(tile => document.activeElement === tile)).toBe(true);
  await page.keyboard.press('Space');
  await expect(page.locator('#score')).toHaveText('20');
  await expect(tiles).toHaveCount(0);
  await expect(page.locator('#letter-board')).toBeFocused();
  await newer.dispose();
});
