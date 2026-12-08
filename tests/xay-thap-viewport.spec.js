const { expect, test } = require('@playwright/test');

const sizes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];

async function openGame(browser, baseURL, width, height, colorScheme, dpr = 1) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme, deviceScaleFactor: dpr,
    isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.towerDrawing = { blocks: [], guide: null };
    const { clearRect, fillRect, strokeRect } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.id === 'board') window.towerDrawing = { blocks: [], guide: null };
      return clearRect.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, width, height) {
      if (this.canvas.id === 'board' && height === 21) window.towerDrawing.blocks.push({ x, y, width, height });
      return fillRect.call(this, x, y, width, height);
    };
    CanvasRenderingContext2D.prototype.strokeRect = function (x, y, width, height) {
      if (this.canvas.id === 'board' && height === 21) {
        window.towerDrawing.guide = { x, y, width, height, weight: this.lineWidth, dash: this.getLineDash() };
      }
      return strokeRect.call(this, x, y, width, height);
    };
  });
  await page.goto('/games/xay-thap.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { page, context, touch, errors };
}

async function snapshot(page) {
  return page.evaluate(() => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const b = document.querySelector('#board');
    const rect = b.getBoundingClientRect();
    function get(el) {
      const r = el.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height,
        full: r.y >= header - .25 && r.bottom <= innerHeight + .25 && r.width > 0 && r.height > 0,
        hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      };
    }
    const one = selector => get(document.querySelector(selector));
    const all = selector => Array.from(document.querySelectorAll(selector), get);
    function art(block) {
      if (!block) return null;
      const x = rect.x + (block.x + block.width / 2) * rect.width / 360;
      const y = rect.y + (block.y + block.height / 2) * rect.height / 400;
      return { ...block, screenX: x, screenY: y, hit: document.elementFromPoint(x, y) === b };
    }
    const { blocks, guide } = window.towerDrawing;
    return {
      phase: document.querySelector('#game-overlay').hidden ? 'playing'
        : (document.querySelector('#start').textContent.trim() === 'Chơi lại' ? 'finished' : 'ready'),
      viewport: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      canvas: [b.width, b.height], board: get(b), start: one('#start'),
      hud: all('.tower-hud .stat-chip'), tools: all('.game-toolbar > *'),
      guideText: one('#game-guide'), feedback: one('#tower-feedback'), links: all('.game-end-links > a'),
      blocks: blocks.map(art), guide: art(guide),
    };
  });
}

function assertDeck(state, phase, baseline = null, fresh = true) {
  expect(state.phase).toBe(phase);
  expect(state.board.full).toBe(true);
  expect(state.board.w / state.board.h).toBeCloseTo(360 / 400, 3);
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.viewport / 2, 0);
  expect(state.overflow).toBe(false);
  if (fresh) expect(state.scroll).toBe(0);
  if (baseline) {
    expect(state.board.w).toBeCloseTo(baseline.board.w, 1);
    expect(state.board.h).toBeCloseTo(baseline.board.h, 1);
    expect(state.board.y).toBeCloseTo(baseline.board.y, 1);
  }
  for (const stat of state.hud) {
    expect(stat.full && stat.hit).toBe(true);
    expect(stat.w).toBeCloseTo(state.hud[0].w, 0);
    expect(stat.h).toBeCloseTo(state.hud[0].h, 0);
  }
  const stacked = state.viewport >= 640;
  const [first, second, third] = state.tools;
  const position = box => stacked ? box.y : box.x;
  expect(position(second)).toBeGreaterThan(position(first) + (stacked ? first.h : first.w));
  expect(position(third)).toBeCloseTo(position(second) + (position(second) - position(first)), 0);
  for (const tool of state.tools) {
    expect(tool.full && tool.hit).toBe(true);
    expect(tool.w).toBeCloseTo(state.tools[0].w, 0);
    expect(Math.min(tool.w, tool.h)).toBeGreaterThanOrEqual(44);
  }
  expect(state.guideText.full && state.feedback.full).toBe(true);
  if (phase !== 'playing') {
    const actions = phase === 'finished' ? [state.start, ...state.links] : [state.start];
    for (const action of actions) {
      expect(action.full && action.hit).toBe(true);
      expect(Math.min(action.w, action.h)).toBeGreaterThanOrEqual(44);
    }
  }
}

async function raw(page, touch, selector, block = null) {
  const point = await page.locator(selector).evaluate((el, block) => {
    const r = el.getBoundingClientRect();
    const x = r.x + (block ? (block.x + block.width / 2) / 360 : .5) * r.width;
    const y = r.y + (block ? (block.y + block.height / 2) / 400 : .5) * r.height;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.matches(':disabled') };
  }, block);
  expect(point.hit).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

for (const [w, h, scheme] of sizes) {
  test(`Xếp tháp: full moving block, guide, score and replay fit ${w}×${h} ${scheme}`, async ({ browser, baseURL }) => {
    const dpr = w === 390 ? 2 : 1;
    const { page, context, touch, errors } = await openGame(browser, baseURL, w, h, scheme, dpr);
    try {
      const ready = await snapshot(page);
      assertDeck(ready, 'ready');
      expect(ready.canvas).toEqual([360 * dpr, 400 * dpr]);
      expect(ready.board.w).toBeGreaterThanOrEqual(({ 320: 295, 390: 365, 640: 251, 844: 271, 1560: 550 })[w]);
      await raw(page, touch, '#start');
      await expect(page.locator('.xay-thap-game')).toBeFocused();
      await page.clock.runFor(780);
      const aligned = await snapshot(page);
      assertDeck(aligned, 'playing', ready);
      const block = aligned.blocks.at(-1);
      expect(block.x).toBeCloseTo(130.52, 1);
      expect(block.hit && aligned.guide.hit).toBe(true);
      expect(aligned.guide).toMatchObject({ x: 130, y: 332, width: 100, height: 21, weight: 2, dash: [5, 4] });

      await raw(page, touch, '#board', block);
      await page.clock.runFor(130);
      await expect(page.locator('#score')).toHaveText('0');
      await page.clock.runFor(30);
      const landed = await snapshot(page);
      expect(landed.guide.width).toBe(100);
      await expect(page.locator('#score')).toHaveText('1');
      await expect(page.locator('#tower-feedback')).toHaveText('Khớp chuẩn · +1 tầng.');

      expect(landed.blocks.at(-1).x).toBeGreaterThanOrEqual(landed.guide.x + landed.guide.width);
      await page.keyboard.press('Space');
      await page.clock.runFor(820);
      assertDeck(await snapshot(page), 'finished', ready);
      await expect(page.locator('#game-status')).toHaveText('Tháp đổ! Bạn đã xếp được 1 khối.');
      await expect(page.locator('#start')).toBeFocused();
      expect(await page.evaluate(() => localStorage.getItem('tobirift-xay-thap-best'))).toBe('1');

      await raw(page, touch, '#start');
      assertDeck(await snapshot(page), 'playing', ready);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best-score')).toHaveText('1');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Xếp tháp: pre-scrolled Start lifts the entire play deck into view and actual near overlap trims only the overhang', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'light');
  try {
    await page.evaluate(() => scrollTo({ top: 100, behavior: 'instant' }));
    const scrolled = await snapshot(page);
    expect(scrolled.scroll).toBe(100);
    expect(scrolled.board.full).toBe(false);
    await raw(page, touch, '#start');
    await page.clock.runFor(660);
    const shot = await snapshot(page);
    assertDeck(shot, 'playing', null, false);
    const block = shot.blocks.at(-1);
    const overhang = shot.guide.x - block.x;
    expect(overhang).toBeGreaterThan(3);
    expect(overhang).toBeLessThan(30);
    await raw(page, touch, '#board', block);
    await page.clock.runFor(160);
    const trimmed = await snapshot(page);
    expect(trimmed.guide.x).toBe(shot.guide.x);
    expect(trimmed.guide.width).toBeCloseTo(100 - overhang, 5);
    expect(trimmed.blocks.some(piece => Math.abs(piece.width - overhang) < .01)).toBe(true);
    await expect(page.locator('#score')).toHaveText('1');
    await expect(page.locator('#tower-feedback')).toHaveText('Phần nhô đã cắt · +1 tầng.');
  } finally {
    await context.close();
  }
});

test('Xếp tháp: native fullscreen exit restores the current board without resetting the block', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 844, 390, 'dark');
  try {
    const before = await snapshot(page);
    await page.evaluate(() => scrollTo({ top: 100, behavior: 'instant' }));
    await raw(page, touch, '#start');
    await page.clock.resume();
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    const fullscreen = await snapshot(page);
    assertDeck(fullscreen, 'playing', null, false);
    expect(fullscreen.board.h).toBeGreaterThan(before.board.h);
    await page.locator('.xay-thap-game').focus();
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const returned = await snapshot(page);
    assertDeck(returned, 'playing', null, false);
    expect(returned.board.h).toBeCloseTo(before.board.h, 1);
    expect(returned.guide).toMatchObject({ x: 130, y: 332, width: 100, height: 21 });
    expect(returned.blocks.at(-1).x).toBeGreaterThan(fullscreen.blocks.at(-1).x);
    await expect(page.locator('.xay-thap-game')).toBeFocused();
  } finally {
    await context.close();
  }
});
