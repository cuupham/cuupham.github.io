const { test, expect } = require('@playwright/test');
const importSource = require('./import-source.js');
const fs = require('node:fs');
const path = require('node:path');

const score = '#score';
const status = '#game-status';
const board = '#board';
const fieldset = '.direction-pad';
const root = '.snake-game';
const plan = '#snake-opening';
const dir = name => `[data-direction="${name}"]`;
const downFood = 227.5 / 397;
const rightFood = 208.5 / 397;
const key = 'tobirift-snake-best';

async function open(page, theme = 'dark', seed = downFood, best) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.addInitScript(({ seed, best, key }) => {
    Math.random = () => seed;
    if (best !== undefined) localStorage.setItem(key, String(best));
    let hidden = false;
    Object.defineProperty(document, 'hidden', { get: () => hidden });
    window.hideSnakeDocument = value => {
      hidden = value;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    const arc = CanvasRenderingContext2D.prototype.arc;
    CanvasRenderingContext2D.prototype.arc = function (x, y, radius) {
      // Read the rendered head, not internal engine state. Its radius differs
      // from decals, food, body scales and facial details.
      if (this.canvas.id === 'board' && Math.abs(radius - 24 * .62) < .001) window.snakeHead = { x, y };
      return arc.apply(this, arguments);
    };
  }, { seed, best, key });
  await page.goto('/games/snake.html');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('main')).toHaveClass(/is-visible/);
}

async function position(page, selector, hittable = false) {
  const target = page.locator(selector);
  const data = await target.evaluate(element => {
    const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
    const x = (left + right) / 2, y = (top + bottom) / 2;
    const points = [[x, y],[left + 4, y],[right - 4, y],[x, top + 4],[x, bottom - 4]];
    return {
      x, y, left, top, right, bottom, width, height, viewport: [innerWidth, innerHeight], scroll: [scrollX, scrollY],
      hit: points.every(([a, b]) => element.contains(document.elementFromPoint(a, b))),
    };
  });
  expect(data.left, selector).toBeGreaterThanOrEqual(0);
  expect(data.top, selector).toBeGreaterThanOrEqual(0);
  expect(data.right, selector).toBeLessThanOrEqual(data.viewport[0] + .5);
  expect(data.bottom, selector).toBeLessThanOrEqual(data.viewport[1] + .5);
  expect(data.scroll).toEqual([0, 0]);
  expect(data.width, selector).toBeGreaterThan(0);
  expect(data.height, selector).toBeGreaterThan(0);
  if (hittable) {
    expect(data.width, selector).toBeGreaterThanOrEqual(44);
    expect(data.height, selector).toBeGreaterThanOrEqual(44);
    expect(data.hit, selector).toBe(true);
  }
  return data;
}

async function press(page, selector, touch = false) {
  const { x, y } = await position(page, selector, true);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function expectedPlan(page, direction, label, touch) {
  await expect(page.locator(plan)).toBeVisible();
  await expect(page.locator('#snake-opening-label')).toHaveText(label);
  const selected = page.locator(`${fieldset} button[aria-pressed="true"]`);
  await expect(selected).toHaveCount(1);
  await expect(selected).toHaveAttribute('data-direction', direction);
  await expect(selected).toHaveAttribute('aria-label', label);
  if (await selected.isVisible()) await expect(selected).toHaveAccessibleName(label);
  // Direction feedback must not enter the live countdown numeral.
  await expect(page.locator('[role="status"]').filter({ has: page.locator('#snake-opening-label') })).toHaveCount(0);
  if (touch) {
    await position(page, dir(direction), true);
    expect(await selected.evaluate(el => getComputedStyle(el, '::after').content)).toContain('✓');
  }
}

async function evidence(page, viewport, theme, stage) {
  const out = process.env.TOBI_SNAKE_EVIDENCE;
  if (!out) return;
  fs.mkdirSync(out, { recursive: true });
  const name = path.join(out, `snake-${viewport}-${theme}-${stage}`);
  await page.screenshot({ path: name + '.png' });
  fs.writeFileSync(name + '.json', JSON.stringify(await page.evaluate(() =>
    Object.fromEntries(['#board', '#game-status', '#snake-opening', '.direction-pad', '#score', '#snake-pause', '#start']
      .map(s => [s, {
        rect: document.querySelector(s).getBoundingClientRect().toJSON(), text: document.querySelector(s).textContent.trim(),
      }]))), null, 2));
}

test('SnakeRound seals the last legal opening against initial Right without extending live turn capacity', async () => {
  const { SnakeRound } = await importSource('../src/features/snake/snake-round.js');
  const round = new SnakeRound({ countdown: true });
  expect(round.openingDirection).toBe('right');
  round.planOpening('up');
  round.turn('down'); // The live queue cannot compete during preparation.
  expect(round.openingDirection).toBe('up');
  round.planOpening('left');
  round.planOpening('toString');
  expect(round.openingDirection).toBe('up');
  round.planOpening('down');
  expect(round.openingDirection).toBe('down');
  expect(round.snake[0]).toEqual({ x: 10, y: 10 });
  round.finishCountdown();
  expect(round.openingDirection).toBeNull();
  round.planOpening('right');
  round.turn('up');
  round.step();
  expect(round.snake[0]).toEqual({ x: 10, y: 11 });
  round.turn('right');
  round.turn('left'); // One legal turn per movement cell.
  round.step();
  expect(round.snake[0]).toEqual({ x: 11, y: 11 });
  round.step();
  expect(round.snake[0]).toEqual({ x: 12, y: 11 });

  const straight = new SnakeRound({ countdown: true });
  straight.planOpening('up');
  straight.planOpening('right');
  expect(straight.openingDirection).toBe('right');
  straight.step(); // First step seals the plan even if invoked directly.
  expect(straight.snake[0]).toEqual({ x: 11, y: 10 });
  expect(straight.openingDirection).toBeNull();
  const liveOnly = new SnakeRound();
  liveOnly.turn('up');
  liveOnly.turn('down');
  liveOnly.step();
  expect(liveOnly.snake[0]).toEqual({ x: 10, y: 9 });
});

for (const [width, height] of [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]]) {
  test.describe(`Snake ${width}×${height}`, () => {
    const touch = width < 1000;
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    for (const theme of ['light', 'dark']) {
      test(`${theme}: switch Up→Down at 1, reject reverse without scrolling and eat in the first cell`, async ({ page }) => {
        await open(page, theme);
        const initial = await position(page, board);
        await press(page, '#start', touch);
        await expect(page.locator(status)).toHaveText('3');
        await expectedPlan(page, 'right', 'Phải', touch);
        expect(await position(page, board)).toEqual(initial);
        await position(page, plan);
        if (touch) {
          for (const direction of ['up', 'left', 'right', 'down']) await position(page, dir(direction), true);
          await press(page, dir('up'), true);
        } else {
          await expect(page.locator(root)).toBeFocused();
          await page.keyboard.press('ArrowUp');
        }
        await expectedPlan(page, 'up', 'Lên', touch);
        await evidence(page, width, theme, 'three-up');
        if (touch) await press(page, dir('left'), true);
        else await page.keyboard.press('ArrowLeft');
        await expectedPlan(page, 'up', 'Lên', touch);
        await page.clock.runFor(990);
        await expect(page.locator(status)).toHaveText('3');
        await page.clock.runFor(35);
        await expect(page.locator(status)).toHaveText('2');
        await expectedPlan(page, 'up', 'Lên', touch);
        await page.clock.runFor(965);
        await expect(page.locator(status)).toHaveText('2');
        await page.clock.runFor(35);
        await expect(page.locator(status)).toHaveText('1');
        if (touch) await press(page, dir('down'), true);
        else await page.keyboard.press('s');
        await expectedPlan(page, 'down', 'Xuống', touch);
        await evidence(page, width, theme, 'one-down');
        await page.clock.runFor(965);
        await expect(page.locator(status)).toHaveText('1');
        await expect(page.locator(score)).toHaveText('0');
        await page.clock.runFor(35);
        await expect(page.locator('#game-overlay')).toBeHidden();
        await expect(page.locator(plan)).toBeHidden();
        await expect(page.locator(`${fieldset} [aria-pressed]`)).toHaveCount(0);
        // A live turn is ignored until the planned first cell is traversed.
        if (touch) await press(page, dir('up'), true);
        else await page.keyboard.press('ArrowUp');
        await expect(page.locator(score)).toHaveText('0');
        await page.clock.runFor(150);
        await expect(page.locator(score)).toHaveText('1');
        expect(await position(page, board)).toEqual({ ...initial, hit: true });
        await evidence(page, width, theme, 'first-food');
      });
    }
  });
}

test('manual + visibility pause preserve the pending direction and remaining countdown; Right cancels it', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page, 'dark', rightFood);
  await press(page, '#start');
  await press(page, dir('up'));
  await expectedPlan(page, 'up', 'Lên', false);
  await page.clock.runFor(1_350);
  await expect(page.locator(status)).toHaveText('2');
  await press(page, '#snake-pause');
  await expect(page.locator(status)).toHaveText('Đã tạm dừng');
  await expect(page.locator(plan)).toBeHidden();
  await expect(page.locator(dir('down'))).toBeDisabled();
  await page.clock.runFor(4_000);
  await press(page, '#start');
  await expect(page.locator(status)).toHaveText('2');
  await expectedPlan(page, 'up', 'Lên', false);
  await press(page, dir('down'));
  await page.evaluate(() => window.hideSnakeDocument(true));
  await page.clock.runFor(4_000);
  await page.evaluate(() => window.hideSnakeDocument(false));
  await expect(page.locator('#start')).toBeFocused();
  await expect(page.locator(status)).toHaveText('Đã tạm dừng');
  await press(page, '#start');
  await expect(page.locator(status)).toHaveText('2');
  await expectedPlan(page, 'down', 'Xuống', false);
  await page.clock.runFor(620);
  await expect(page.locator(status)).toHaveText('2');
  await page.clock.runFor(70);
  await expect(page.locator(status)).toHaveText('1');
  await press(page, dir('right'));
  await expectedPlan(page, 'right', 'Phải', false);
  await page.keyboard.press('ArrowLeft');
  await expectedPlan(page, 'right', 'Phải', false);
  await page.clock.runFor(1_150);
  await expect(page.locator(score)).toHaveText('1');
});

test('real board swipe works live; only one turn per cell, then the next legal turn works', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 640, height: 360 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    // At countdown's end, the first up cell has food. Down would miss it.
    await open(page, 'light', 190.5 / 397);
    await press(page, '#start', true);
    await page.clock.runFor(3_025);
    await expect(page.locator('#game-overlay')).toBeHidden();
    const { x, y } = await position(page, board);
    const cdp = await context.newCDPSession(page);
    const swipe = async (dx, dy) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await swipe(0, -47);
    await swipe(0, 47);
    await page.clock.runFor(150);
    await expect(page.locator(score)).toHaveText('1');
    const up = await page.evaluate(() => window.snakeHead);

    // Move Right; the next Up tap in the same cell cannot overwrite it.
    await swipe(47, 0);
    await swipe(0, -47);
    await page.clock.runFor(174);
    const right = await page.evaluate(() => window.snakeHead);
    expect(right.x).toBeGreaterThan(up.x + 7);
    await expect(page.locator(score)).toHaveText('2');
    // Turning Down is now legal; without the preceding Right it was a reversal.
    await swipe(0, 47);
    await page.clock.runFor(160);
    const down = await page.evaluate(() => window.snakeHead);
    expect(down.y).toBeGreaterThan(right.y + 7);
    await expect(page.locator('#game-overlay')).toBeHidden();
    await expect(page.locator(score)).toHaveText('2');
    await position(page, board);
    await cdp.detach();
  } finally {
    await context.close();
  }
});

test('collision preserves an externally focused theme button and never re-enables dead controls', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, 'light', 0);
  await press(page, '#start');
  const external = page.locator('.theme-toggle');
  await external.focus();
  await page.clock.runFor(5_400);
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await expect(external).toBeFocused();
  await expect(page.locator(dir('down'))).toBeDisabled();
  await expect(page.locator('#snake-pause')).toBeDisabled();
  await expect(page.locator(plan)).toBeHidden();
  await page.keyboard.press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await position(page, '#start', true);
});

test('focused pad moves to game on collision, never scrolls, and Replay clears planned direction and keeps the best', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page, 'dark', downFood, 10);
  await press(page, '#start');
  await press(page, dir('up'));
  await press(page, dir('down'));
  await expect(page.locator(dir('down'))).toBeFocused();
  await page.clock.runFor(5_450);
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await expect(page.locator('#start')).toBeFocused();
  await expect(page.locator(score)).toHaveText('1');
  await expect(page.locator('#best-score')).toHaveText('10');
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('10');
  await press(page, '#start');
  await page.clock.runFor(32);
  await expect(page.locator(status)).toHaveText('3');
  await expect(page.locator(score)).toHaveText('0');
  await expectedPlan(page, 'right', 'Phải', false);
  await position(page, board);
});

test('native fullscreen and a focused toolbar do not change the editable opening', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await open(page, 'light');
  await press(page, '#start');
  await page.keyboard.press('ArrowUp');
  await press(page, '.game-fullscreen');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.dataset.gameId)).toBe('snake');
  await expectedPlan(page, 'up', 'Lên', false);
  await expect(page.locator('.game-fullscreen')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expectedPlan(page, 'up', 'Lên', false);
  await page.locator(root).focus();
  await page.keyboard.press('ArrowDown');
  await expectedPlan(page, 'down', 'Xuống', false);
  await press(page, '.game-fullscreen');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(false);
  await expectedPlan(page, 'down', 'Xuống', false);
  await page.clock.runFor(3_175);
  await expect(page.locator(score)).toHaveText('1');
});

test('a held older key cannot overwrite the newer choice before the first step', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page);
  await press(page, '#start');
  await page.keyboard.down('ArrowUp');
  await expectedPlan(page, 'up', 'Lên', false);
  await page.clock.runFor(2_025);
  await expect(page.locator(status)).toHaveText('1');
  await page.keyboard.press('ArrowDown');
  await expectedPlan(page, 'down', 'Xuống', false);
  await page.keyboard.down('ArrowUp'); // Chrome emits a repeated keydown for the held key.
  await expectedPlan(page, 'down', 'Xuống', false);
  await page.keyboard.up('ArrowUp');
  await page.clock.runFor(1_150);
  await expect(page.locator(score)).toHaveText('1');
  await position(page, board);
});
