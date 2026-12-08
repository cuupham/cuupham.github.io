const { expect, test } = require('@playwright/test');

const sizes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];

async function openGame(browser, baseURL, width, height, colorScheme, roll = .75) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme,
    isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(roll => {
    Math.random = () => roll;
    window.hopDraw = {};
    const { fillRect, fillText, roundRect } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h, ...args) {
      if (this.canvas.id === 'track' && x === 0 && y === 0 && w === 640 && h === 380) window.hopDraw = {};
      return fillRect.call(this, x, y, w, h, ...args);
    };
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, ...args) {
      if (this.canvas.id === 'track' && w === 78 && h === 78) window.hopDraw.tile = { x, y, w, h };
      return roundRect.call(this, x, y, w, h, ...args);
    };
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...args) {
      if (this.canvas.id === 'track') {
        const m = this.measureText(text);
        window.hopDraw.cue = {
          text, fill: this.fillStyle,
          x: x - m.actualBoundingBoxLeft, y: y - m.actualBoundingBoxAscent,
          w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
        };
      }
      return fillText.call(this, text, x, y, ...args);
    };
  }, roll);
  await page.goto('/games/nhay-lo-co.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { page, context, touch, errors };
}

async function snapshot(page) {
  return page.evaluate(() => {
    const board = document.querySelector('#track');
    const r = board.getBoundingClientRect();
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    function bounds(x, y, w, h, el) {
      return {
        x, y, w, h,
        full: x >= -.25 && x + w <= innerWidth + .25 && y >= header - .25 && y + h <= innerHeight + .25 && w > 0 && h > 0,
        hit: el.contains(document.elementFromPoint(x + w / 2, y + h / 2)),
      };
    }
    function get(el) {
      const { x, y, width, height } = el.getBoundingClientRect();
      return bounds(x, y, width, height, el);
    }
    function art(b) {
      if (!b) return null;
      const x = r.x + b.x * r.width / board.width;
      const y = r.y + b.y * r.height / board.height;
      return { ...b, ...bounds(x, y, b.w * r.width / board.width, b.h * r.height / board.height, board) };
    }
    const one = sel => get(document.querySelector(sel));
    const all = sel => Array.from(document.querySelectorAll(sel), get);
    return {
      phase: document.querySelector('#play-area').dataset.phase,
      viewport: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      native: [board.width, board.height], board: get(board), start: one('#start'), restart: one('#restart'),
      stats: all('.nhay-lo-co-hud .stat-chip'), tools: all('.game-toolbar > *'),
      guide: one('#game-guide'), feedback: one('#round-status'), links: all('.game-end-links > a'),
      cue: art(window.hopDraw.cue), tile: art(window.hopDraw.tile),
    };
  });
}

function assertDeck(state, phase, baseline = null, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll, 'fresh start keeps the document at its top').toBe(0);
  const action = phase === 'ready' ? state.start : state.restart;
  if (phase !== 'playing') {
    expect(action.full && action.hit, 'raw primary action is fully inside the viewport').toBe(true);
    expect(Math.min(action.w, action.h)).toBeGreaterThanOrEqual(44);
  }
  expect(state.board.full, 'whole playfield is visible').toBe(true);
  expect(state.native).toEqual([640, 380]);
  expect(state.board.w / state.board.h).toBeCloseTo(640 / 380, 3);
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.viewport / 2, 0);
  expect(state.overflow).toBe(false);
  expect(state.feedback.full && state.guide.full).toBe(true);
  if (baseline) {
    expect(state.board.w).toBeCloseTo(baseline.board.w, 1);
    expect(state.board.h).toBeCloseTo(baseline.board.h, 1);
    expect(state.board.y).toBeCloseTo(baseline.board.y, 1);
  }
  for (const stat of state.stats) {
    expect(stat.full && stat.hit).toBe(true);
    expect(stat.w).toBeCloseTo(state.stats[0].w, 0);
    expect(stat.h).toBeCloseTo(state.stats[0].h, 0);
  }
  for (const tool of state.tools) {
    expect(tool.full && tool.hit).toBe(true);
    expect(tool.w).toBeCloseTo(state.tools[0].w, 0);
    expect(Math.min(tool.w, tool.h)).toBeGreaterThanOrEqual(44);
  }
  if (phase === 'finished') {
    for (const link of state.links) {
      expect(link.full && link.hit).toBe(true);
      expect(link.h).toBeGreaterThanOrEqual(44);
      expect(link.y + link.h).toBeLessThanOrEqual(state.board.y + state.board.h + .25);
    }
  }
}

async function physicalClick(page, touch, x, y) {
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function raw(page, touch, selector) {
  const point = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.matches(':disabled') };
  });
  expect(point.hit).toBe(true);
  await physicalClick(page, touch, point.x, point.y);
}

for (const [w, h, scheme] of sizes) {
  test(`Nhảy lò cò: raw Start, true timing cue, early/late feedback and replay fit ${w}×${h}`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await openGame(browser, baseURL, w, h, scheme);
    try {
      const opening = await snapshot(page);
      assertDeck(opening, 'ready');
      await raw(page, touch, '#start');
      assertDeck(await snapshot(page), 'playing', opening);
      await expect(page.locator('#track')).toBeFocused();
      await page.clock.runFor(690);
      const before = await snapshot(page);
      expect(before.cue).toMatchObject({ text: 'Canh nhịp', full: true, hit: true });
      expect(before.tile).toBeNull();
      await page.clock.runFor(40);
      const cue = await snapshot(page);
      expect(cue.cue).toMatchObject({ text: 'Nhảy!', fill: '#ffe08d', full: true, hit: true });
      expect(cue.tile).toMatchObject({ full: true, hit: true });
      await physicalClick(page, touch, cue.tile.x + cue.tile.w / 2, cue.tile.y + cue.tile.h / 2);
      await page.clock.runFor(300);
      assertDeck(await snapshot(page), 'playing', opening);
      await expect(page.locator('#score')).toHaveText('11');
      await expect(page.locator('#distance')).toHaveText('1');
      await expect(page.locator('#lives')).toHaveText('3');
      await expect(page.locator('#round-status')).toContainText('Vượt 1 ô, +11 điểm.');

      await page.keyboard.press('Space');
      await expect(page.locator('#lives')).toHaveText('2');
      await expect(page.locator('#round-status')).toContainText('Nhảy sớm');
      await page.clock.runFor(570);
      await page.clock.runFor(1250);
      await expect(page.locator('#lives')).toHaveText('1');
      await expect(page.locator('#round-status')).toContainText('Lỡ nhịp');
      await page.clock.runFor(2350);
      assertDeck(await snapshot(page), 'finished', opening);
      await expect(page.locator('#game-status')).toHaveText('Hết ván!');
      await expect(page.locator('#game-summary')).toContainText('11 điểm');
      await expect(page.locator('#restart')).toBeFocused();
      expect(await page.evaluate(() => localStorage.getItem('tobirift:nhay-lo-co:best'))).toBe('1');

      await raw(page, touch, '#restart');
      assertDeck(await snapshot(page), 'playing', opening);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#distance')).toHaveText('0');
      await expect(page.locator('#lives')).toHaveText('3');
      await expect(page.locator('#best')).toHaveText('1');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Nhảy lò cò: pre-scrolled Start restores the deck before the first cue', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'dark');
  try {
    await page.evaluate(() => scrollTo({ top: 105, behavior: 'instant' }));
    const clipped = await snapshot(page);
    expect(clipped.scroll).toBe(105);
    expect(clipped.board.full).toBe(false);
    await raw(page, touch, '#start');
    await page.clock.runFor(690);
    const restored = await snapshot(page);
    assertDeck(restored, 'playing', null, false);
    expect(restored.cue).toMatchObject({ text: 'Canh nhịp', full: true });
    await page.clock.runFor(40);
    const jump = await snapshot(page);
    expect(jump.cue).toMatchObject({ text: 'Nhảy!', fill: '#ffe08d', full: true, hit: true });
    await physicalClick(page, touch, jump.tile.x + jump.tile.w / 2, jump.tile.y + jump.tile.h / 2);
    await page.clock.runFor(300);
    await expect(page.locator('#score')).toHaveText('11');
  } finally {
    await context.close();
  }
});

test('Nhảy lò cò: native fullscreen exit retains a hittable timing cue and keyboard focus without life loss', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 844, 390, 'dark');
  try {
    const ready = await snapshot(page);
    await raw(page, touch, '#start');
    await page.clock.runFor(730);
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(17);
    assertDeck(await snapshot(page), 'playing', null, false);
    await page.locator('#track').focus();
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
    });
    await page.clock.runFor(17);
    const restored = await snapshot(page);
    assertDeck(restored, 'playing', ready);
    expect(restored.cue).toMatchObject({ text: 'Nhảy!', fill: '#ffe08d', full: true, hit: true });
    await expect(page.locator('#track')).toBeFocused();
    await expect(page.locator('#lives')).toHaveText('3');
    await page.keyboard.press('Space');
    await page.clock.runFor(300);
    await expect(page.locator('#score')).toHaveText('11');
    await expect(page.locator('#lives')).toHaveText('3');
  } finally {
    await context.close();
  }
});

test('Nhảy lò cò: the genuine yellow cue still lets a player clear a generated gap for two cells', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 390, 844, 'dark', .1);
  try {
    await raw(page, touch, '#start');
    for (let i = 0; i < 3; i++) {
      await page.clock.runFor(730);
      const cue = await snapshot(page);
      expect(cue.cue).toMatchObject({ text: 'Nhảy!', fill: '#ffe08d', full: true, hit: true });
      expect(cue.tile).toMatchObject({ full: true, hit: true });
      await physicalClick(page, touch, cue.tile.x + cue.tile.w / 2, cue.tile.y + cue.tile.h / 2);
      await page.clock.runFor(i === 2 ? 360 : 280);
    }
    await expect(page.locator('#distance')).toHaveText('4');
    await expect(page.locator('#score')).toHaveText('34');
    await expect(page.locator('#lives')).toHaveText('3');
    await expect(page.locator('#round-status')).toHaveText('Vượt 2 ô, +12 điểm.');
  } finally {
    await context.close();
  }
});
