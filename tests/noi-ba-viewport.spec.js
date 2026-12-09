const { test, expect } = require('@playwright/test');

const path = '/games/noi-ba.html';
const board = '#noi-ba-board';
const cta = '#overlay-action';
const bestKey = 'tobirift:noi-ba:best';
const cell = index => `${board} [data-cell="${index}"]`;
const colors = page => page.locator(`${board} [data-cell]`).evaluateAll(tiles =>
  tiles.map(tile => tile.dataset.color));

async function open(page, seed, reducedMotion = 'reduce') {
  await page.emulateMedia({ reducedMotion });
  await page.addInitScript(initial => {
    let seed = initial;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  }, seed);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator(`${board} [data-cell]`)).toHaveCount(64);
}

function measure(page, selector) {
  return page.locator(selector).first().evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    const header = document.querySelector('.site-header');
    const top = document.fullscreenElement || header.contains(el) ? 0 : header.getBoundingClientRect().bottom;
    return {
      x, y, left: r.left, top: r.top, bottom: r.bottom, right: r.right,
      width: r.width, height: r.height,
      inView: r.left >= -.1 && r.right <= innerWidth + .1 &&
        r.top >= top - .1 && r.bottom <= innerHeight + .1 && r.width > 0 && r.height > 0,
      hit: el.contains(document.elementFromPoint(x, y)),
    };
  });
}

async function press(page, selector, touch = false) {
  const bounds = await measure(page, selector);
  expect(bounds.inView && bounds.hit, `${selector}: ${JSON.stringify(bounds)}`).toBe(true);
  if (touch) await page.touchscreen.tap(bounds.x, bounds.y);
  else await page.mouse.click(bounds.x, bounds.y);
}

async function swipe(page, context, from, to) {
  const [a,b] = await Promise.all([measure(page, cell(from)), measure(page, cell(to))]);
  for (const position of [a,b]) expect(position.inView && position.hit).toBe(true);
  const session = await context.newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
  for (const step of [1,2,3,4]) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: a.x + (b.x - a.x) * step / 4, y: a.y + (b.y - a.y) * step / 4 }],
    });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}

async function fullBoard(page, viewport, { playing = false, atTop = true } = {}) {
  const bounds = await measure(page, board);
  expect(bounds.inView).toBe(true);
  expect(bounds.width).toBeCloseTo(bounds.height, 0);
  expect(bounds.x).toBeCloseTo(viewport.width / 2, 0);
  if (atTop) expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);

  for (const selector of ['#score','#remaining','#best']) expect((await measure(page, selector)).inView).toBe(true);
  if (playing) expect((await measure(page, '#game-status')).inView).toBe(true);
  const targets = await page.evaluate(({ board, playing }) => {
    const header = document.querySelector('.site-header');
    const top = document.fullscreenElement ? 0 : header.getBoundingClientRect().bottom;
    return [...document.querySelectorAll(`${board} [data-cell]`)].map(tile => {
      const box = tile.getBoundingClientRect();
      const within = box.top >= top - .1 && box.bottom <= innerHeight + .1 &&
        box.left >= -.1 && box.right <= innerWidth + .1;
      const hit = tile.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      return [within, !playing || hit, box.width, box.height];
    });
  }, { board, playing });
  expect(targets).toHaveLength(64);
  expect(targets.every(([within, hit, width, height]) =>
    within && hit && width >= 30 && height >= 30 && Math.abs(width - height) < .1)).toBe(true);
  return bounds;
}

async function expire(page) {
  await page.clock.fastForward(89_000);
  await expect(page.locator('#remaining')).toHaveText('1 giây');
  await expect(page.locator('#game-overlay')).toBeHidden();
  await page.clock.runFor(999);
  await expect(page.locator('#remaining')).toHaveText('1 giây');
  await expect(page.locator('#game-overlay')).toBeHidden();
  await page.clock.runFor(1);
  await expect(page.locator('#remaining')).toHaveText('0 giây');
  await expect(page.locator(cta)).toHaveText('Chơi lại');
}

async function resultAndReplay(page, context, viewport, expected, touch, atTop = true) {
  await expect(page.locator('#overlay-title')).toHaveText('Hết giờ!');
  await expect(page.locator('#overlay-sub')).toHaveText(`Điểm ${expected} · Kỷ lục ${expected}`);
  await expect(page.locator(cta)).toBeFocused();
  await expect(page.locator(board)).toHaveAttribute('inert', '');
  expect((await measure(page, cta)).height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe(String(expected));
  await fullBoard(page, viewport, { atTop });
  if (touch) {
    await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-end', '');
    // The virtual 90 s do not advance Chromium's native gesture clock.
    // Separate Replay from the prior swipe/wheel in wall time, keeping
    // game time paused and preserving the immediate layout checks above.
    await new Promise(resolve => setTimeout(resolve, 400));
    const bounds = await measure(page, cta);
    expect(bounds.inView && bounds.hit).toBe(true);
    const session = await context.newCDPSession(page);
    try {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: bounds.x, y: bounds.y }],
      });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await session.detach();
    }
  } else {
    await press(page, cta);
  }
  await expect(page.locator('#game-overlay')).toBeHidden();
  await expect(page.locator(cell(0))).toBeFocused();
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#remaining')).toHaveText('90 giây');
  await expect(page.locator('#best')).toHaveText(String(expected));
  await fullBoard(page, viewport, { playing: true, atTop });
}

for (const [width, height] of [[320,700],[390,844],[640,360],[844,390],[1560,918]]) {
  const touch = width < 1000;
  const viewport = { width, height };
  test.describe(`Nối ba ${width}×${height}`, () => {
    test.use({ viewport, isMobile: touch, hasTouch: touch, colorScheme: width === 390 ? 'light' : 'dark' });

    test('all 64 cells and the clock fit from first entry through replay', async ({ page, context }) => {
      await open(page, touch ? 50 : 42);
      await expect(page.locator('#remaining')).toHaveText('90 giây');
      const stage = await fullBoard(page, viewport);
      if (width >= 640) {
        const [hud,feedback] = await Promise.all([measure(page,'.noi-ba-hud'),measure(page,'#game-status')]);
        expect(hud.right).toBeLessThan(stage.left);
        expect(feedback.left).toBeGreaterThan(stage.right);
      }
      if (width === 1560) expect(stage.width).toBe(640);
      if (width === 320) expect(stage.width).toBe(320);
      await press(page, cta, touch);
      await expect(page.locator(cell(0))).toBeFocused();
      await fullBoard(page, viewport, { playing: true });
      const startingColors = await colors(page);
      if (touch) {
        await swipe(page, context, 58, 59); // Last row, seed 50.
        await expect(page.locator(cell(59))).toBeFocused();
      } else {
        await page.keyboard.press('ArrowDown');
        await expect(page.locator(cell(8))).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.locator(cell(8))).toHaveAttribute('aria-pressed', 'true');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(page.locator(cell(16))).toBeFocused();
      }
      await expect(page.locator('#score')).toHaveText('30');
      await expect(page.locator('#game-status')).toHaveText('+30 điểm');
      await expect.poll(() => colors(page)).not.toEqual(startingColors);
      expect((await colors(page)).every(color => /^[0-5]$/.test(color))).toBe(true);
      await fullBoard(page, viewport, { playing: true });
      await expire(page);
      await resultAndReplay(page, context, viewport, 30, touch);
    });
  });
}

test.describe('Nối ba focus and initial reported movement', () => {
  const viewport = { width: 640, height: 360 };
  test.use({ viewport, isMobile: true, hasTouch: true, colorScheme: 'dark' });

  test('reported 50→51 swipe scores, then late scroll does not hide an owned replay', async ({ page, context }) => {
    await open(page, 42);
    await press(page, cta, true);
    await swipe(page, context, 50, 51);
    await expect(page.locator('#score')).toHaveText('30');
    await expect(page.locator(cell(51))).toBeFocused();
    // Native wheel, while the tile still owns keyboard focus.
    await page.mouse.wheel(0, 610);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
    expect((await measure(page, board)).inView).toBe(false);
    await expect(page.locator(cell(51))).toBeFocused();
    await expire(page);
    expect(await page.evaluate(() => scrollY)).toBeLessThan(40);
    await resultAndReplay(page, context, viewport, 30, true, false);
  });

  test('normal-motion bottom-row swipe still runs the real cascade, time and record', async ({ page, context }) => {
    await open(page, 52, 'no-preference');
    await expect.poll(async () => (await measure(page, cta)).hit).toBe(true);
    await press(page, cta, true);
    await swipe(page, context, 61, 62);
    await expect(page.locator('#score')).toHaveText('90');
    await expect(page.locator('#game-status')).toHaveText('+60 điểm · Chuỗi ×2');
    // Wait for the final refill animation before asserting the board is hit-ready.
    await expect.poll(() => page.locator(board).evaluate(el =>
      el.getAnimations({ subtree: true }).some(animation => animation.playState === 'running'))).toBe(false);
    await fullBoard(page, viewport, { playing: true });
    await expect(page.locator('#remaining')).toHaveText('90 giây');
    await page.clock.runFor(1000);
    await expect(page.locator('#remaining')).toHaveText('89 giây');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('90');
  });

  test('timer ending leaves an outside focused related link and scroll alone', async ({ page }) => {
    await open(page, 42);
    await press(page, cta, true);
    const related = page.locator('.game-related .game-card').first();
    for (let step = 0; step < 12 && !await related.evaluate(el => el === document.activeElement); step++) {
      await page.keyboard.press('Tab');
    }
    await expect(related).toBeFocused();
    const before = await page.evaluate(() => scrollY);
    expect(before).toBeGreaterThan(0);
    await expire(page);
    await expect(related).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(before);
  });

  test('native fullscreen retains a square board and its exit stays hittable', async ({ page }) => {
    await open(page, 42);
    const fullscreen = '.noi-ba .game-fullscreen';
    await press(page, fullscreen, true);
    await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed', 'true');
    await fullBoard(page, viewport);
    await press(page, cta, true);
    await fullBoard(page, viewport, { playing: true });
    await press(page, fullscreen, true);
    await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed', 'false');
    await fullBoard(page, viewport, { playing: true });
  });
});
