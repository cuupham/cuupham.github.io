const { test, expect } = require('@playwright/test');

const path = '/games/bat-buom.html';
const bestKey = 'tobirift:bat-buom:best';
const butterfly = { x: 204, y: 182 };
const bee = { x: 294, y: 200 };
const lowBee = { x: 416, y: 344 };

async function openGame(page, { fakeClock = true, reducedMotion = 'reduce' } = {}) {
  await page.emulateMedia({ reducedMotion });
  if (fakeClock) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1_000);
  }
  await page.addInitScript(({ bee, lowBee, butterfly }) => {
    // Placement order is two bees, then four butterflies. Keep them away
    // from each other so the ordinary hit resolver determines each result.
    const points = [bee, lowBee, butterfly, { x: 90, y: 69 }, { x: 383, y: 86 }, { x: 97, y: 311 }];
    const stream = points.flatMap(({ x, y }) => [(x - 28) / 424, (y - 28) / 344, 0, 0, 0, .5, 0]);
    let index = 0;
    Math.random = () => stream[index++ % stream.length];
  }, { bee, lowBee, butterfly });
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function tabToStart(page) {
  const start = page.locator('#start');
  for (let i = 0; i < 24; i += 1) {
    if (await start.evaluate(element => element === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  await expect(start).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#board')).toBeFocused();
}

async function assertAimAt(page, expected) {
  const marker = page.locator('#keyboard-aim');
  await expect(marker).toBeVisible();
  const point = await marker.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    const board = document.querySelector('#board');
    const field = board.getBoundingClientRect();
    return {
      x: (bounds.left + bounds.width / 2 - field.left) * board.width / field.width,
      y: (bounds.top + bounds.height / 2 - field.top) * board.height / field.height,
    };
  });
  expect(Math.abs(point.x - expected.x)).toBeLessThan(.1);
  expect(Math.abs(point.y - expected.y)).toBeLessThan(.1);
}

async function pointerPosition(page, point) {
  return page.locator('#board').evaluate((board, point) => {
    const field = board.getBoundingClientRect();
    const x = field.left + point.x * field.width / board.width;
    const y = field.top + point.y * field.height / board.height;
    return { x, y, targetsBoard: document.elementFromPoint(x, y) === board };
  }, point);
}

test.describe('Bắt bướm on desktop', () => {
  test.use({ viewport: { width: 1560, height: 918 } });

  test('starts with Tab and Enter, catches with Space and Enter, and clears aim on blur and replay', async ({ page }) => {
    await openGame(page);
    const board = page.locator('#board');
    const marker = page.locator('#keyboard-aim');
    await expect(board).toHaveAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Enter Space');
    await tabToStart(page);
    await expect(marker).toBeHidden();
    await expect(page.locator('#time')).toHaveText('60 giây');
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('Shift+Space');
    await expect(marker).toBeHidden();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#lives')).toHaveText('3');

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowUp');
    await assertAimAt(page, butterfly);
    await page.setViewportSize({ width: 960, height: 760 });
    await assertAimAt(page, butterfly);
    await page.keyboard.press('Space');
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#lives')).toHaveText('3');
    await expect(page.locator('#round-status')).toHaveText('Bướm · +10 điểm');

    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await assertAimAt(page, bee);
    await page.keyboard.press('Enter');
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#lives')).toHaveText('2');
    await expect(page.locator('#round-status')).toHaveText('Ong · −1 mạng');

    await page.keyboard.down('ArrowLeft');
    await page.clock.runFor(100);
    await page.keyboard.down('Shift');
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('Shift');
    const releasedAt = await marker.evaluate(element => element.style.left);
    await page.clock.runFor(100);
    expect(await marker.evaluate(element => element.style.left)).toBe(releasedAt);

    await page.keyboard.down('ArrowLeft');
    await page.clock.runFor(1_250);
    await page.keyboard.up('ArrowLeft');
    await assertAimAt(page, { x: 18, y: 200 });

    await page.keyboard.press('Tab');
    await expect(page.locator('.game-toolbar-library')).toBeFocused();
    await expect(marker).toBeHidden();
    await page.keyboard.press('Shift+Tab');
    await expect(board).toBeFocused();
    await expect(marker).toBeHidden();
    await page.keyboard.press('ArrowRight');
    await assertAimAt(page, { x: 258, y: 200 });

    await page.clock.fastForward(60_000);
    const replay = page.locator('#restart');
    await expect(replay).toBeFocused();
    await expect(marker).toBeHidden();
    await expect(page.locator('#time')).toHaveText('0 giây');
    await page.keyboard.press('Enter');
    await expect(board).toBeFocused();
    await expect(marker).toBeHidden();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#lives')).toHaveText('3');
    await expect(page.locator('#best')).toHaveText('10');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('10');
  });

  test('switches from keyboard to real mouse aiming without changing the pointer hit', async ({ page }) => {
    await openGame(page);
    await page.locator('#start').click();
    const marker = page.locator('#keyboard-aim');
    await expect(marker).toBeHidden();
    await page.keyboard.press('ArrowRight');
    await assertAimAt(page, { x: 258, y: 200 });
    const point = await pointerPosition(page, butterfly);
    expect(point.targetsBoard).toBe(true);
    await page.mouse.move(point.x, point.y);
    await expect(marker).toBeHidden();
    await page.mouse.click(point.x, point.y);
    await expect(marker).toBeHidden();
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#lives')).toHaveText('3');
  });
});

function boxes(page) {
  return page.evaluate(() => {
    const selectors = ['.site-header', '.bat-buom-hud', '#board', '#start', '#lives', '#time', '.game-fullscreen', '#restart'];
    return Object.fromEntries(selectors.map(selector => {
      const { x, y, top, bottom, left, right, width, height } = document.querySelector(selector).getBoundingClientRect();
      return [selector, { x, y, top, bottom, left, right, width, height }];
    }));
  });
}

function expectInView(rect, width, height, topEdge) {
  expect(rect.height).toBeGreaterThan(0);
  expect(rect.top).toBeGreaterThanOrEqual(topEdge - .5);
  expect(rect.bottom).toBeLessThanOrEqual(height + .5);
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(width + .5);
}

async function tapBox(page, rect) {
  await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light']]) {
  test.describe(`Bắt bướm on touch at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true, colorScheme });

    test('raw Start restores the full pre-scrolled stage; raw taps catch and lose a life at the low edge', async ({ page }) => {
      await openGame(page);
      const ready = await boxes(page);
      expectInView(ready['#start'], width, height, ready['.site-header'].bottom);
      expect(ready['#start'].height).toBeGreaterThanOrEqual(44);

      // Leave Start reachable, while deliberately putting the deck top
      // under the sticky site header. Raw taps cannot cause locator auto-scroll.
      await page.evaluate(top => window.scrollTo(0, top), ready['.bat-buom-hud'].top - ready['.site-header'].bottom + 25);
      const pre = await boxes(page);
      expect(pre['.bat-buom-hud'].top).toBeLessThan(pre['.site-header'].bottom);
      expectInView(pre['#start'], width, height, pre['.site-header'].bottom);
      await tapBox(page, pre['#start']);
      await expect(page.locator('#board')).toBeFocused();
      await expect(page.locator('#time')).toHaveText('60 giây');
      const live = await boxes(page);
      for (const selector of ['.bat-buom-hud', '#board', '#lives', '#time', '.game-fullscreen']) {
        expectInView(live[selector], width, height, live['.site-header'].bottom);
      }
      expect(live['#board'].width / live['#board'].height).toBeCloseTo(6 / 5, 3);
      expect(Math.abs((live['#board'].left + live['#board'].right) / 2 - width / 2)).toBeLessThan(1);
      expect(live['.game-fullscreen'].height).toBeGreaterThanOrEqual(44);

      const marker = page.locator('#keyboard-aim');
      // Keep the existing intrinsic hit radius through layout scaling. Both
      // coordinates are actual touches, not a synthetic board click.
      const justOutside = await pointerPosition(page, { x: butterfly.x - 32, y: butterfly.y });
      await page.touchscreen.tap(justOutside.x, justOutside.y);
      await expect(page.locator('#score')).toHaveText('0');
      for (const target of [{ x: butterfly.x - 25, y: butterfly.y }, lowBee]) {
        const point = await pointerPosition(page, target);
        expect(point.targetsBoard).toBe(true);
        await page.touchscreen.tap(point.x, point.y);
      }
      await expect(marker).toBeHidden();
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#lives')).toHaveText('2');

      if (width !== 640) return;
      await page.clock.fastForward(60_033);
      await expect(page.locator('#time')).toHaveText('0 giây');
      await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
      const finished = await boxes(page);
      expectInView(finished['#restart'], width, height, finished['.site-header'].bottom);
      await tapBox(page, finished['#restart']);
      await expect(page.locator('#time')).toHaveText('60 giây');
      await expect(page.locator('#lives')).toHaveText('3');
      await expect(page.locator('#best')).toHaveText('10');
    });
  });
}

test.describe('Bắt bướm fullscreen in a short landscape window', () => {
  test.use({ viewport: { width: 640, height: 360 }, colorScheme: 'dark' });

  test('can enter fullscreen and leave with a visible board, clock, and lives without resetting time', async ({ page }) => {
    await openGame(page);
    await tabToStart(page);
    await page.clock.runFor(1100);
    await expect(page.locator('#time')).toHaveText('59 giây');

    const fullscreen = page.locator('.game-fullscreen');
    // At this old scroll position the header obscures the stage. Enter from
    // the visible fullscreen control, as when the player scrolls for tools.
    await page.evaluate(() => window.scrollTo(0, 60));
    const within = await boxes(page);
    expect(within['#board'].top).toBeLessThan(within['.site-header'].bottom);
    const trigger = within['.game-fullscreen'];
    await page.mouse.click(trigger.x + trigger.width / 2, trigger.y + trigger.height / 2);
    await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(40);
    const full = await boxes(page);
    expectInView(full['#board'], 640, 360, 0);
    expect(full['#board'].width).toBeGreaterThan(within['#board'].width);
    expectInView(full['#time'], 640, 360, 0);
    await page.mouse.click(full['.game-fullscreen'].x + full['.game-fullscreen'].width / 2,
      full['.game-fullscreen'].y + full['.game-fullscreen'].height / 2);
    await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
    await page.clock.runFor(40);

    const exit = await boxes(page);
    for (const selector of ['#board', '#time', '#lives']) {
      expectInView(exit[selector], 640, 360, exit['.site-header'].bottom);
    }
    await expect(page.locator('#time')).toHaveText('59 giây');
    expect(await page.evaluate(() => scrollY)).toBeLessThan(12);
  });
});

for (const [width, height] of [[320, 700], [844, 390]]) {
  test.describe(`Bắt bướm native fullscreen exit at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true });

    test('restores the deck after the native exit event while preserving canvas focus', async ({ page }) => {
      // Fullscreen's compositor event is native; don't advance a mocked RAF
      // before the browser has actually delivered it to the page.
      await openGame(page, { fakeClock: false });
      await page.evaluate(() => window.scrollTo(0, 100));
      await page.locator('#start').tap();
      await page.locator('.game-fullscreen').tap();
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
      const board = page.locator('#board');
      await board.focus();
      await page.keyboard.press('ArrowLeft');
      await expect(page.locator('#keyboard-aim')).toBeVisible();
      await expect(page.locator('#time')).toHaveText('59 giây');

      // This leaves fullscreen like Escape, unlike clicking the toolbar,
      // which would move focus away from the canvas first.
      await page.evaluate(async () => {
        const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
        await document.exitFullscreen();
        await changed;
        await new Promise(requestAnimationFrame);
      });
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
      await expect(board).toBeFocused();
      const restored = await boxes(page);
      for (const selector of ['#board', '#time', '#lives']) {
        expectInView(restored[selector], width, height, restored['.site-header'].bottom);
      }
      await expect(page.locator('#time')).toHaveText(/^(5[0-9]) giây$/);
      await expect(page.locator('#lives')).toHaveText('3');

      // Repair is one-shot; afterward the player's manual scroll still works.
      const delta = await page.evaluate(async () => {
        const initial = scrollY;
        window.scrollBy(0, 90);
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return scrollY - initial;
      });
      expect(delta).toBe(90);
    });
  });
}

for (const colorScheme of ['light', 'dark']) {
  test.describe(`Bắt bướm desktop deck in ${colorScheme}`, () => {
    test.use({ viewport: { width: 1560, height: 918 }, colorScheme });
    test('fits a larger centered board between visible HUD and equal-width controls', async ({ page }) => {
      await openGame(page);
      const ready = await boxes(page);
      expectInView(ready['#start'], 1560, 918, ready['.site-header'].bottom);
      await tabToStart(page);
      const live = await boxes(page);
      for (const selector of ['#board', '#time', '#lives', '.game-fullscreen']) {
        expectInView(live[selector], 1560, 918, live['.site-header'].bottom);
      }
      expect(live['#board'].width).toBeGreaterThanOrEqual(700);
      expect(Math.abs((live['#board'].left + live['#board'].right) / 2 - 780)).toBeLessThan(1);
      expect(live['.bat-buom-hud'].right).toBeLessThan(live['#board'].left);
      expect(live['.game-fullscreen'].left).toBeGreaterThan(live['#board'].right);
      expect(live['.game-fullscreen'].width).toBeCloseTo(live['.bat-buom-hud'].width, 0);
    });
  });
}


async function tapInView(page, locator) {
  const point = await locator.evaluate(element => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    return { x, y, hit: element.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.hit).toBe(true);
  await page.touchscreen.tap(point.x, point.y);
}

async function expectResultInView(page, width, height) {
  const rects = await page.evaluate(() => {
    const visibleParts = ['#game-status', '#game-summary', '#restart', '#best', '.game-end-links > a'];
    const topEdge = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    return {
      topEdge,
      result: visibleParts.flatMap(selector => [...document.querySelectorAll(selector)].map(element => {
        const bounds = element.getBoundingClientRect();
        const { left, top, right, bottom, width, height } = bounds;
        return { left, top, right, bottom, width, height,
          hit: element.contains(document.elementFromPoint(left + width / 2, top + height / 2)) };
      })),
    };
  });
  expect(rects.result).toHaveLength(6);
  await expect(page.locator('.game-end-record')).toBeHidden();
  for (const rect of rects.result) {
    expectInView(rect, width, height, rects.topEdge);
    expect(rect.hit).toBe(true);
  }
}

for (const [width, height] of [[640, 360], [844, 390]]) {
  test.describe(`Bắt bướm result visibility at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true });

    test('shows a timed result once after a real wheel scroll during play', async ({ page }) => {
      await openGame(page);
      await tapInView(page, page.locator('#start'));
      await expect(page.locator('#board')).toBeFocused();
      await page.mouse.move(width * .5, height * .55);
      await page.mouse.wheel(0, 225);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');

      await page.clock.fastForward(59_900);
      await expect(page.locator('#time')).toHaveText('1 giây');
      await expect(page.locator('#restart')).toBeHidden();
      await page.clock.runFor(150);
      await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
      await expect(page.locator('#time')).toHaveText('0 giây');
      await expect(page.locator('#restart')).toBeFocused();
      await expectResultInView(page, width, height);

      const resultScroll = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, 100);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(resultScroll + 50);
      const manualScroll = await page.evaluate(() => scrollY);
      await page.clock.runFor(250);
      expect(await page.evaluate(() => scrollY)).toBe(manualScroll);
    });

    test('can replay after native fullscreen exits with a result from a pre-scrolled page', async ({ page }) => {
      await openGame(page);
      await tapInView(page, page.locator('#start'));
      await page.evaluate(() => window.scrollTo({ top: 60, behavior: 'instant' }));
      expect(await page.evaluate(() => scrollY)).toBe(60);
      expect((await boxes(page))['#board'].top).toBeLessThan((await boxes(page))['.site-header'].bottom);
      const fullscreen = page.locator('.game-fullscreen');
      await tapInView(page, fullscreen);
      await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
      await page.clock.fastForward(60_050);
      await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
      const replay = page.locator('#restart');
      await expect(replay).toBeFocused();
      await expectResultInView(page, width, height);

      await page.evaluate(async () => {
        const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
        await document.exitFullscreen();
        await changed;
      });
      await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
      await page.clock.runFor(48);
      await expect(replay).toBeFocused();
      await expectResultInView(page, width, height);
      await tapInView(page, replay);
      await expect(page.locator('#time')).toHaveText('60 giây');
      await expect(page.locator('#lives')).toHaveText('3');
      await expect(page.locator('#board')).toBeFocused();
    });
  });
}

test('a timed result leaves outside focus and scroll alone', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await openGame(page);
  await page.locator('#start').click();
  await page.mouse.move(320, 190);
  await page.mouse.wheel(0, 225);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);

  // The sticky header stays usable while a round is running. Leave the
  // game via a real click without triggering navigation away from the page.
  const outside = page.locator('.theme-toggle');
  await outside.click();
  await expect(outside).toBeFocused();
  const oldScroll = await page.evaluate(() => scrollY);
  await page.clock.fastForward(60_050);
  await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
  await expect(outside).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(oldScroll);
});

async function activateAtCenter(page, target, touch) {
  const point = await target.evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const cx = x + width / 2, cy = y + height / 2;
    return { x: cx, y: cy, hit: element.contains(document.elementFromPoint(cx, cy)) };
  });
  expect(point.hit).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function captureArt(page, name) {
  const dir = process.env.TOBI_BUTTERFLY_EVIDENCE;
  if (!dir) return;
  await page.screenshot({ path: `${dir}/${name}.png` });
}

async function expectToolsInView(page, phase) {
  const state = await page.evaluate(() => {
    const overlay = document.querySelector('#play-area');
    const toolbar = document.querySelector('.bat-buom-side .game-toolbar');
    const headerBottom = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const boxes = [...toolbar.children].filter(el => el.getBoundingClientRect().width).map(el => {
      const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
      const points = [[left+2,(top+bottom)/2],[right-2,(top+bottom)/2],[(left+right)/2,top+2],[(left+right)/2,bottom-2]];
      return { left, top, right, bottom, width, height, hit: points.every(([x, y]) => el.contains(document.elementFromPoint(x, y))) };
    });
    return { phase: overlay.dataset.phase, boxes, headerBottom, width: innerWidth, height: innerHeight, scroll: scrollY };
  });
  expect(state.phase).toBe(phase);
  expect(state.boxes).toHaveLength(phase === 'finished' ? 2 : 4);
  expect(state.scroll).toBe(0);
  for (const box of state.boxes) {
    expectInView(box, state.width, state.height, state.headerBottom);
    expect(Math.min(box.height, box.width)).toBeGreaterThanOrEqual(44);
    expect(box.hit).toBe(true);
    expect(box.height).toBeCloseTo(state.boxes[0].height, 1);
    expect(box.width).toBeCloseTo(state.boxes[0].width, 1);
  }
}

async function impactPixels(page, x, y, rgb) {
  return page.locator('#board').evaluate((board, { x, y, rgb }) => {
    const { data } = board.getContext('2d').getImageData(x - 23, y - 23, 46, 46);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === rgb[0] && data[i + 1] === rgb[1] && data[i + 2] === rgb[2] && data[i + 3] > 150) count++;
    }
    return count;
  }, { x, y, rgb });
}

for (const [width, height, colorScheme, reducedMotion] of [
  [320, 700, 'dark', 'reduce'],
  [390, 844, 'light', 'no-preference'],
  [568, 320, 'light', 'reduce'],
  [640, 360, 'dark', 'no-preference'],
  [1067, 815, 'dark', 'reduce'],
  [1560, 918, 'light', 'no-preference'],
]) {
  test(`Bắt bướm garden, guide, live hit cues and one result at ${width}×${height} ${colorScheme}`, async ({ browser, baseURL }) => {
    const touch = width < 1000;
    const page = await browser.newPage({ baseURL, viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme });
    const name = `${width}x${height}-${colorScheme}`;
    try {
      await openGame(page, { reducedMotion });
      // Measure gameplay layout after the shared entrance transition, not mid-transform.
      const main = page.locator('main');
      await expect(main).toHaveClass(/\bis-visible\b/);
      await expect(main).toHaveCSS('transform', 'none');
      const initial = await boxes(page);
      const board = page.locator('#board');
      await expect(board).toHaveCSS('background-image', 'none');
      await expect(board).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      const guideLink = page.getByRole('link', { name: 'Cách chơi' });
      const dialog = page.getByRole('dialog', { name: 'Cách chơi' });
      const stage = initial['#board'];
      expectInView(stage, width, height, initial['.site-header'].bottom);
      expect(stage.width / stage.height).toBeCloseTo(6 / 5, 3);
      expect(stage.left + stage.width / 2).toBeCloseTo(width / 2, 0);
      await expectToolsInView(page, 'ready');
      await expect(page.locator('.bat-buom-garden')).toHaveAttribute('aria-hidden', 'true');
      await expect(page.locator('.bat-buom-garden')).toHaveCSS('pointer-events', 'none');
      await captureArt(page, `${name}-ready`);
      await activateAtCenter(page, page.locator('#start'), touch);
      await expect(board).toBeFocused();
      await expect(page.locator('#time')).toHaveText('60 giây');
      expect((await boxes(page))['#board']).toEqual(stage);
      await expectToolsInView(page, 'playing');
      await captureArt(page, `${name}-playing`);

      const catchColor = [234, 248, 202], mistakeColor = [255, 174, 146];
      const hit = async point => {
        const { x, y, targetsBoard } = await pointerPosition(page, point);
        expect(targetsBoard).toBe(true);
        if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      };
      await hit({ x: butterfly.x - 34, y: butterfly.y });
      expect(await impactPixels(page, butterfly.x, butterfly.y, catchColor)).toBe(0);
      await expect(page.locator('#score')).toHaveText('0');
      await hit(butterfly);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#lives')).toHaveText('3');
      expect(await impactPixels(page, butterfly.x, butterfly.y, catchColor)).toBeGreaterThan(8);
      await captureArt(page, `${name}-catch`);
      await page.clock.runFor(160);
      expect(await impactPixels(page, butterfly.x, butterfly.y, catchColor)).toBe(0);
      await hit(bee);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#lives')).toHaveText('2');
      expect(await impactPixels(page, bee.x + 8, bee.y, mistakeColor)).toBeGreaterThan(8);
      await captureArt(page, `${name}-bee`);
      const status = await page.locator('#round-status').boundingBox();
      expect(status.y + status.height).toBeLessThanOrEqual(height);
      await page.clock.runFor(160);
      expect(await impactPixels(page, bee.x + 8, bee.y, mistakeColor)).toBe(0);

      await activateAtCenter(page, guideLink, touch);
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Đóng' })).toBeFocused();
      await expect(dialog).toContainText('Mũi tên để ngắm, Enter hoặc Space để bắt.');
      await expect(dialog).toContainText('Chạm ong mất 1 mạng.');
      await captureArt(page, `${name}-help`);
      await page.evaluate(() => {
        window.backdropWheelPrevented = false;
        window.addEventListener('wheel', event => { window.backdropWheelPrevented = event.defaultPrevented; }, { once: true });
      });
      await page.mouse.move(1, height / 2);
      await page.mouse.wheel(0, 160);
      await expect.poll(() => page.evaluate(() => window.backdropWheelPrevented)).toBe(true);
      await page.clock.runFor(1100);
      await expect(page.locator('#time')).toHaveText('59 giây');
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(guideLink).toBeFocused();
      expect((await boxes(page))['#board']).toEqual(stage);

      await page.clock.fastForward(60_000);
      await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
      await expect(page.locator('#restart')).toBeFocused();
      await expect(page.locator('#best')).toHaveText('10');
      await expect(page.locator('.bat-buom-deck').getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(page.locator('.bat-buom-deck').getByRole('link', { name: /thư viện/i })).toHaveCount(1);
      await expectResultInView(page, width, height);
      await expectToolsInView(page, 'finished');
      expect((await boxes(page))['#board']).toEqual(stage);
      await captureArt(page, `${name}-result`);

      await activateAtCenter(page, page.locator('#restart'), touch);
      await expect(board).toBeFocused();
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#time')).toHaveText('60 giây');
      await expect(page.locator('#lives')).toHaveText('3');
      await expect(page.locator('#best')).toHaveText('10');
      await expectToolsInView(page, 'playing');
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('10');
      await captureArt(page, `${name}-replay`);
    } finally {
      await page.close();
    }
  });
}

test('Bắt bướm results keep the actual filtered catalog link after three real bee hits', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto('/games/?cat=Ph%E1%BA%A3n+x%E1%BA%A1&q=b%C6%B0%E1%BB%9Bm&sort=score');
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await expect(page).toHaveURL(url => url.searchParams.get('page') === '1');
  const catalog = page.url();
  // Use the real card and resulting referrer, then seed only the game's layout.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  const points = [bee, lowBee, butterfly, { x: 90, y: 69 }, { x: 383, y: 86 }, { x: 97, y: 311 }];
  await page.addInitScript(points => {
    const rand = points.flatMap(({ x, y }) => [(x - 28) / 424, (y - 28) / 344, 0, 0, 0, .5, 0]);
    let i = 0;
    Math.random = () => rand[i++ % rand.length];
  }, points);
  await page.locator('.game-list a[href="/games/bat-buom.html"]').click();
  expect(await page.evaluate(() => document.referrer)).toBe(catalog);
  await expect(page.locator('.game-toolbar-library')).toHaveAttribute('href', catalog);
  await activateAtCenter(page, page.locator('#start'), false);
  async function hit(point) {
    const pos = await pointerPosition(page, point);
    expect(pos.targetsBoard).toBe(true);
    await page.mouse.click(pos.x, pos.y);
  }
  await hit(butterfly);
  await hit(bee);
  await hit(lowBee);
  await expect(page.locator('#lives')).toHaveText('1');
  // Replenishment is checked on a frame after 550ms, not at a fixed timer tick.
  const beeTint = [255, 200, 93];
  await page.clock.runFor(500);
  expect(await impactPixels(page, bee.x, bee.y, beeTint)).toBe(0);
  await page.clock.runFor(100);
  expect(await impactPixels(page, bee.x, bee.y, beeTint)).toBeGreaterThan(0);
  await hit(bee);
  await expect(page.locator('#lives')).toHaveText('0');
  await expect(page.locator('#game-status')).toHaveText('Bạn đã hết mạng!');
  await expect(page.locator('#game-summary')).toHaveText('Bạn ghi được 10 điểm.');
  await expect(page.locator('#restart')).toBeFocused();
  await expect(page.locator('#best')).toHaveText('10');
  await expect(page.locator('.game-toolbar-library')).toBeHidden();
  const back = page.getByRole('link', { name: 'Về thư viện', exact: true });
  await expect(back).toHaveCount(1);
  await expect(back).toHaveAttribute('href', catalog);
  await activateAtCenter(page, back, false);
  await expect(page).toHaveURL(catalog);
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await expect(page.locator('#game-search')).toHaveValue('bướm');
  await expect(page.getByRole('button', { name: /^Phản xạ \(/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.game-list a[href="/games/bat-buom.html"]')).toBeVisible();
});
