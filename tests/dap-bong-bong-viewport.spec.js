const { test, expect } = require('@playwright/test');

const path = '/games/dap-bong-bong.html';
const bestKey = 'tobirift:dap-bong-bong:best';
const normal = '.dap-bong-bong-bubble[data-kind="normal"]';
const spike = '.dap-bong-bong-bubble[data-kind="spiky"]';
const gold = '.dap-bong-bong-bubble[data-kind="gold"]';
const selectors = ['.site-header', '.dap-bong-bong-identity', '#bubble-board', '#start', '#score', '#popped', '#time', '#best', '.dap-bong-bong-scores', '.dap-bong-bong-timing', '.game-fullscreen'];

async function openGame(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    // Real spawn stream: normal lane 0, spike lane 1, gold lane 3 at the
    // original 1× speed factor. The round state is not set by the test.
    const samples = [.60, .10, .5, .25, .25, .5, .10, .90, .5];
    let next = 0;
    Math.random = () => samples[next++ % samples.length];
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
}

function boxes(page) {
  return page.evaluate(items => Object.fromEntries(items.map(selector => {
    const { x, y, width, height, left, right, top, bottom } = document.querySelector(selector).getBoundingClientRect();
    return [selector, { x, y, width, height, left, right, top, bottom }];
  })), selectors);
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
    const { left, top, width, height } = element.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    return { x, y, width, height, reachable: element.contains(document.elementFromPoint(x, y)) };
  });
}

async function rawCenter(page, selector, touch) {
  const hit = await center(page, selector);
  expect(hit.reachable).toBe(true);
  if (touch) await page.touchscreen.tap(hit.x, hit.y);
  else await page.mouse.click(hit.x, hit.y);
  return hit;
}

async function assertDeck(page, width, height) {
  const live = await boxes(page);
  const header = live['.site-header'].bottom;
  for (const selector of ['.dap-bong-bong-identity', '#bubble-board', '#score', '#popped', '#time', '#best', '.game-fullscreen']) {
    expectInView(live[selector], width, height, header);
  }
  const scores = live['.dap-bong-bong-scores'];
  const timing = live['.dap-bong-bong-timing'];
  expect(scores.width).toBeCloseTo(timing.width, 0);
  expect(scores.height).toBeCloseTo(timing.height, 0);
  expect(scores.top).toBeCloseTo(timing.top, 0);
  expect(Math.abs((live['#bubble-board'].left + live['#bubble-board'].right) / 2 - width / 2)).toBeLessThan(1);
  return live;
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light']]) {
  test.describe(`Đập bong bóng touch ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme, isMobile: true, hasTouch: true });

    test('raw Start restores the pre-scrolled deck, then a real first target and Replay stay reachable', async ({ page }) => {
      await openGame(page);
      const ready = await boxes(page);
      expectInView(ready['#start'], width, height, ready['.site-header'].bottom);
      expect(ready['#start'].height).toBeGreaterThanOrEqual(44);
      await page.evaluate(y => window.scrollTo(0, y), ready['.dap-bong-bong-identity'].top - ready['.site-header'].bottom + 20);
      const partial = await boxes(page);
      expect(partial['.dap-bong-bong-identity'].top).toBeLessThan(partial['.site-header'].bottom);
      await rawCenter(page, '#start', true);
      await expect(page.locator('#bubble-board')).toBeFocused();
      await expect(page.locator('#time')).toHaveText('60 giây');
      const live = await assertDeck(page, width, height);

      await page.clock.runFor(650);
      const target = await rawCenter(page, normal, true);
      expect(target.width).toBeCloseTo(Math.min(60, Math.max(44, width * .14)), 1);
      expect(target.height).toBeCloseTo(target.width, 1);
      expect(target.y).toBeLessThan(live['#bubble-board'].bottom);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#popped')).toHaveText('1');
      await page.clock.fastForward(59_400);
      await expect(page.locator('#game-summary')).toHaveText('10 điểm · Đã đập 1 bong bóng');
      await expect(page.locator('#time')).toHaveText('0 giây');
      const ended = await assertDeck(page, width, height);
      expectInView(ended['#start'], width, height, ended['.site-header'].bottom);
      await expect(page.locator('#game-overlay .game-end-record')).toHaveText('Kỷ lục: 10');
      await rawCenter(page, '#start', true);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#time')).toHaveText('60 giây');
      expect((await boxes(page))['#bubble-board'].top).toBeCloseTo(live['#bubble-board'].top, 1);
    });
  });
}

for (const [width, height, colorScheme] of [[1488, 778, 'dark'], [1560, 918, 'light']]) {
  test.describe(`Đập bong bóng desktop ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme });

    test('centered wide board, no-scroll Start and exact normal, spike, and gold scoring', async ({ page }) => {
      await openGame(page);
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await rawCenter(page, '#start', false);
      const live = await assertDeck(page, width, height);
      expect(live['#bubble-board'].width).toBeGreaterThanOrEqual(736);

      await page.clock.runFor(650);
      const first = await rawCenter(page, normal, false);
      // A second click at the same physical point must not add the removed
      // bubble's points again.
      await page.mouse.click(first.x, first.y);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#popped')).toHaveText('1');
      await page.clock.runFor(850);
      await rawCenter(page, spike, false);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#popped')).toHaveText('2');
      await page.clock.runFor(850);
      await rawCenter(page, gold, false);
      await expect(page.locator('#score')).toHaveText('20');
      await expect(page.locator('#popped')).toHaveText('3');

      await page.clock.fastForward(57_500);
      await expect(page.locator('#time')).toHaveText('1 giây');
      await expect(page.locator('#game-overlay')).toBeHidden();
      await page.clock.runFor(220);
      await expect(page.locator('#time')).toHaveText('0 giây');
      await expect(page.locator('#game-summary')).toHaveText('20 điểm · Đã đập 3 bong bóng');
      await expect(page.locator('#game-overlay .game-end-record')).toHaveText('Kỷ lục: 20');
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('20');
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await rawCenter(page, '#start', false);
      await expect(page.locator('#best')).toHaveText('20');
      await expect(page.locator('#time')).toHaveText('60 giây');
    });
  });
}

test.describe('Đập bong bóng keyboard and fullscreen in landscape', () => {
  test.use({ viewport: { width: 640, height: 360 } });

  test('a focused target remains playable; native fullscreen exit restores the deck and keeps timing', async ({ page }) => {
    await openGame(page);
    const start = page.locator('#start');
    for (let i = 0; i < 20 && !await start.evaluate(el => el === document.activeElement); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(start).toBeFocused();
    await page.keyboard.press('Enter');
    await page.clock.runFor(650);
    await page.keyboard.press('Tab');
    await expect(page.locator(normal).first()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#score')).toHaveText('10');
    expect(await page.locator('#bubble-board').evaluate(el => el.scrollTop)).toBe(0);

    await rawCenter(page, '.game-fullscreen', false);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#bubble-board').focus();
    await page.clock.runFor(32);
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
    });
    await page.clock.runFor(32);
    await assertDeck(page, 640, 360);
    await expect(page.locator('#bubble-board')).toBeFocused();
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#time')).toHaveText('60 giây');
  });
});

test.describe('Đập bong bóng original travel in the short board', () => {
  test.use({ viewport: { width: 640, height: 360 } });

  test('retains the clipped-edge hit boundaries and legacy dwell after widening during flight', async ({ page }) => {
    await openGame(page);
    await rawCenter(page, '#start', false);
    await page.clock.runFor(250);
    const target = await page.locator(normal).first().elementHandle();
    expect(target).not.toBeNull();

    const position = () => target.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const board = el.parentElement.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      return {
        width: rect.width,
        field: board.height,
        lane: (x - board.left) / board.width,
        distance: board.bottom - rect.top,
        contained: rect.top >= board.top && rect.bottom <= board.bottom,
        canHit: document.elementFromPoint(x, y) === el,
      };
    });
    const entering = await position();
    expect(entering.field).toBeLessThan(304);
    expect(entering.distance).toBeLessThan(30);
    expect(entering.canHit).toBe(false);
    await page.clock.runFor(100); // 350ms: center just inside the bottom.
    const insideBottom = await position();
    expect(insideBottom.canHit).toBe(true);
    expect(insideBottom.contained).toBe(false);
    await page.clock.runFor(300); // 650ms: fully inside, as in the old 304px board.
    expect((await position()).contained).toBe(true);

    // Resizing updates DOM geometry before native ResizeObserver delivery.
    // Wait for that rendering step before advancing the virtual flight clock.
    await page.evaluate(() => {
      const board = document.querySelector('#bubble-board');
      const previousHeight = board.clientHeight;
      window.bubbleBoardResized = new Promise(resolve => {
        const observer = new ResizeObserver(() => {
          if (board.clientHeight === previousHeight) return;
          observer.disconnect();
          resolve();
        });
        observer.observe(board);
      });
    });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(() => window.bubbleBoardResized);
    await page.clock.runFor(32);
    const wider = await position();
    expect(wider.field).toBeGreaterThan(entering.field);
    expect(wider.width).toBe(entering.width);
    expect(wider.lane).toBeCloseTo(entering.lane, 4);
    expect(wider.canHit).toBe(true);

    await page.clock.runFor(1918); // 2600ms: still fully on board.
    expect((await position()).contained).toBe(true);
    await page.clock.runFor(300); // 2900ms: upper edge clipped but center playable.
    const insideTop = await position();
    expect(insideTop.contained).toBe(false);
    expect(insideTop.canHit).toBe(true);
    await page.clock.runFor(360); // 3260ms: center outside, button not yet removed.
    expect((await position()).canHit).toBe(false);
    await page.clock.runFor(160); // 3420ms: original target fully out of the 304px logical path.
    expect(await target.evaluate(el => el.isConnected)).toBe(false);
    await expect(page.locator('#score')).toHaveText('0');
  });
});
