const { expect, test } = require('@playwright/test');

const URL = '/games/ban-bong-bay.html';
const sizes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];
const storageKey = 'tobirift:ban-bong-bay:best';

async function openGame(browser, baseURL, width, height, scheme, bombWave = false) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, isMobile: touch, hasTouch: touch,
    colorScheme: scheme, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(bombWave => {
    const opening = [.25, .15, .02, .5, 0, .9];
    const bomb = [.05, .2, .96, .45, .8];
    let index = 0;
    Math.random = () => {
      if (index < opening.length) return opening[index++];
      const next = index++ - opening.length;
      return bombWave ? bomb[next % bomb.length] : (bomb[next] ?? .55);
    };
    window.drawnTargets = [];
    const { clearRect, ellipse } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.id === 'board') window.drawnTargets = [];
      return clearRect.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.ellipse = function (x, y, rx, ry, ...rest) {
      if (this.canvas.id === 'board' && rx >= 23 && rx <= 29) {
        window.drawnTargets.push({ x, y, rx, ry, bomb: rx === ry });
      }
      return ellipse.call(this, x, y, rx, ry, ...rest);
    };
  }, bombWave);
  await page.goto(URL);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('#game-guide')).toBeVisible();
  return { page, context, touch, errors };
}

async function pauseClock(page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

async function assertDeck(page, phase, fresh = true) {
  const metrics = await page.evaluate(phase => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const pick = selector => {
      const el = document.querySelector(selector);
      const { x, y, width, height, bottom } = el.getBoundingClientRect();
      const hit = el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      return { x, y, width, height, bottom, hit, whole: y >= header - .25 && bottom <= innerHeight + .25 };
    };
    return {
      scroll: scrollY, viewport: innerWidth, overflow: document.documentElement.scrollWidth > innerWidth,
      phase: document.querySelector('#play-area').dataset.phase,
      board: pick('#board'), hud: ['#score', '#time', '#lives', '#best'].map(id => pick(`.stat-chip:has(${id})`)),
      toolbar: ['.game-toolbar-library', '.game-fullscreen', '[data-game-restart]'].map(pick),
      guide: pick('#game-guide'), status: pick('#round-status'),
      action: phase === 'playing' ? null : pick(phase === 'ready' ? '#start' : '#restart'),
    };
  }, phase);
  expect(metrics.phase).toBe(phase);
  expect(metrics.board.whole).toBe(true);
  expect(metrics.board.x + metrics.board.width / 2).toBeCloseTo(metrics.viewport / 2, 0);
  expect(metrics.board.width / metrics.board.height).toBeCloseTo(480 / 400, 3);
  expect(metrics.board.width).toBeGreaterThanOrEqual(({ 320: 295, 390: 365, 640: 335, 844: 358, 1560: 695 })[metrics.viewport] - 1);
  expect(metrics.overflow).toBe(false);
  if (fresh) expect(metrics.scroll).toBe(0);
  expect(metrics.guide.whole && metrics.status.whole).toBe(true);
  for (const stat of metrics.hud) {
    expect(stat.whole && stat.hit).toBe(true);
    expect(stat.width).toBeCloseTo(metrics.hud[0].width, 0);
    expect(stat.height).toBeCloseTo(metrics.hud[0].height, 0);
  }
  const [library, fullscreen, restart] = metrics.toolbar;
  const stacked = metrics.viewport >= 640;
  const position = box => stacked ? box.y : box.x;
  const start = position(library);
  const step = position(fullscreen) - start;
  expect(step).toBeGreaterThan(stacked ? library.height : library.width);
  expect(position(restart)).toBeCloseTo(start + 2 * step, 0);
  for (const tool of metrics.toolbar) {
    expect(tool.width).toBeCloseTo(library.width, 0);
    expect(tool.height).toBeCloseTo(library.height, 0);
    expect(stacked ? tool.x : tool.y).toBeCloseTo(stacked ? library.x : library.y, 0);
    expect(tool.whole && tool.hit).toBe(true);
    expect(Math.min(tool.height, tool.width)).toBeGreaterThanOrEqual(44);
  }
  if (metrics.action) {
    expect(metrics.action.whole && metrics.action.hit).toBe(true);
    expect(metrics.action.height).toBeGreaterThanOrEqual(44);
  }
}

async function dispatch(page, touch, point) {
  expect(point.hit).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function control(page, touch, selector) {
  const point = await page.locator(selector).evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const cx = x + width / 2;
    const cy = y + height / 2;
    return { x: cx, y: cy, hit: el.contains(document.elementFromPoint(cx, cy)) };
  });
  await dispatch(page, touch, point);
}

async function targetPoint(page, type, rx = 0, ry = 0) {
  return page.evaluate(({ type, rx, ry }) => {
    const target = window.drawnTargets.find(object => object.bomb === (type === 'bomb'));
    const board = document.querySelector('#board');
    const b = board.getBoundingClientRect();
    const x = b.left + (target.x + target.rx * rx) * b.width / board.width;
    const y = b.top + (target.y + target.ry * ry) * b.height / board.height;
    return { x, y, nativeY: target.y, hit: document.elementFromPoint(x, y) === board };
  }, { type, rx, ry });
}

for (const [w, h, scheme] of sizes) {
  test(`Bắn bóng bay: ready, active, deadline and replay fit ${w}×${h} ${scheme}`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await openGame(browser, baseURL, w, h, scheme);
    try {
      await assertDeck(page, 'ready');
      await pauseClock(page);
      await control(page, touch, '#start');
      await assertDeck(page, 'playing');
      await expect(page.locator('#board')).toBeFocused();
      await expect(page.locator('#time')).toHaveText('60 giây');

      // First balloon is nearly off the lower edge; tap a point still inside its real ellipse.
      await page.clock.runFor(320);
      const edge = await targetPoint(page, 'balloon', 0, -.55);
      expect(edge.nativeY).toBeGreaterThan(390);
      expect(edge.nativeY).toBeLessThan(400);
      await dispatch(page, touch, edge);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#round-status')).toHaveText('Trúng bóng · +10 điểm.');
      await dispatch(page, touch, edge);
      await expect(page.locator('#score')).toHaveText('10');

      await page.clock.runFor(580);
      await dispatch(page, touch, await targetPoint(page, 'bomb'));
      await expect(page.locator('#lives')).toHaveText('2');
      await expect(page.locator('#round-status')).toHaveText('Trúng bom · Còn 2 mạng.');
      await page.clock.runFor(100);
      await expect(page.locator('#time')).toHaveText('59 giây');

      await page.clock.runFor(58999);
      await expect(page.locator('#time')).toHaveText('1 giây');
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
      // The next animation frame observes expiry slightly after the exact deadline.
      await page.clock.runFor(17);
      await assertDeck(page, 'finished');
      await expect(page.locator('#time')).toHaveText('0 giây');
      await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
      await expect(page.locator('#game-summary')).toHaveText('Bạn ghi được 10 điểm.');
      await expect(page.locator('#restart')).toBeFocused();
      expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('10');

      await control(page, touch, '#restart');
      await assertDeck(page, 'playing');
      await expect(page.locator('#time')).toHaveText('60 giây');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#lives')).toHaveText('3');
      await expect(page.locator('#best')).toHaveText('10');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Bắn bóng bay: real upper-edge touch is not intercepted by sticky header', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'light');
  try {
    await pauseClock(page);
    // Deliberately reposition document beforehand while keeping Start hittable.
    await page.evaluate(() => scrollTo(0, 110));
    await control(page, touch, '#start');
    await assertDeck(page, 'playing', false);
    await page.clock.runFor(3200);
    const baseline = await targetPoint(page, 'balloon');
    expect(baseline.nativeY).toBeCloseTo(85.04, 0);
    expect(baseline.hit).toBe(true);
    await page.clock.runFor(680);
    const edge = await targetPoint(page, 'balloon', 0, .5);
    expect(edge.nativeY).toBeGreaterThan(0);
    expect(edge.nativeY).toBeLessThan(20);
    await dispatch(page, touch, edge);
    await expect(page.locator('#score')).toHaveText('10');
  } finally {
    await context.close();
  }
});

test('Bắn bóng bay: true keyboard aim remains in intrinsic coordinates, Space shoots and Tab exits', async ({ browser, baseURL }) => {
  const { page, context } = await openGame(browser, baseURL, 1560, 918, 'light');
  try {
    await pauseClock(page);
    // Reach Start with the keyboard, not programmatic focus.
    for (let i = 0; i < 20 && await page.evaluate(() => document.activeElement.id) !== 'start'; i++) {
      await page.keyboard.press('Tab');
    }
    await expect(page.locator('#start')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#board')).toBeFocused();
    await page.clock.runFor(320);
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowDown');
    }
    await page.keyboard.press('Space');
    await expect(page.locator('#score')).toHaveText('10');
    await page.keyboard.press('Tab');
    await expect(page.locator('.game-toolbar-library')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#board')).toBeFocused();
    await assertDeck(page, 'playing');
  } finally {
    await context.close();
  }
});

test('Bắn bóng bay: native fullscreen departure restores the active board without changing focus', async ({ browser, baseURL }) => {
  const { page, context, touch, errors } = await openGame(browser, baseURL, 844, 390, 'dark');
  try {
    await page.evaluate(() => scrollTo(0, 100));
    await control(page, touch, '#start');
    await control(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#board').focus();
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    await assertDeck(page, 'playing', false);
    await expect(page.locator('#board')).toBeFocused();
    await expect(page.locator('#time')).toHaveText(/^[56]\d giây$/);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test('Bắn bóng bay: three real bomb hits finish early without zeroing the clock', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 390, 844, 'dark', true);
  try {
    await pauseClock(page);
    await control(page, touch, '#start');
    await page.clock.runFor(900);
    for (const remaining of [2, 1, 0]) {
      await dispatch(page, touch, await targetPoint(page, 'bomb'));
      await expect(page.locator('#lives')).toHaveText(String(remaining));
      if (remaining > 0) await page.clock.runFor(560);
    }
    await assertDeck(page, 'finished');
    await expect(page.locator('#game-status')).toHaveText('Bạn đã hết mạng!');
    await expect(page.locator('#time')).toHaveText('58 giây');
    await expect(page.locator('#score')).toHaveText('0');
  } finally {
    await context.close();
  }
});
