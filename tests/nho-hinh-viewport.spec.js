const { expect, test } = require('@playwright/test');

const sizes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];
const assetUrl = /\/assets\/images\/games\/game-objects\/[a-z-]+\.svg(?:\?.*)?$/;
const bestKey = 'tobirift:nho-hinh:best';

async function openGame(browser, baseURL, width, height, colorScheme, fallback = false) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme,
    isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (fallback) await page.route(assetUrl, route => route.abort());
  await page.addInitScript(() => {
    Math.random = () => 0;
    const decode = HTMLImageElement.prototype.decode;
    window.nhoHinhDecoded = 0;
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this);
      if (new URL(this.src).pathname.includes('/game-objects/')) window.nhoHinhDecoded++;
    };
  });
  await page.goto('/games/nho-hinh.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  if (!fallback) await expect.poll(() => page.evaluate(() => window.nhoHinhDecoded)).toBe(16);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { page, context, touch, errors };
}

async function snapshot(page) {
  return page.evaluate(() => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    function get(el, owner = el) {
      const r = el.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height,
        full: r.y >= header - .25 && r.bottom <= innerHeight + .25 && r.left >= -.25
          && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        hit: owner.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      };
    }
    const one = sel => get(document.querySelector(sel));
    const all = sel => Array.from(document.querySelectorAll(sel), el => get(el));
    return {
      phase: document.querySelector('#board').dataset.phase,
      viewport: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      board: one('#board'), start: one('#start'), restart: one('#restart'),
      stats: all('.hud .stat-chip'), tools: all('.game-toolbar > *'),
      guide: one('#game-guide'), status: one('#round-status'), links: all('.game-end-links > a'),
      tiles: Array.from(document.querySelectorAll('#board button'), el => {
        const face = el.firstElementChild;
        return {
          ...get(el), state: el.dataset.state, label: el.getAttribute('aria-label'),
          disabled: el.getAttribute('aria-disabled') === 'true',
          face: face ? {
            ...get(face, el), tag: face.localName,
            id: face.localName === 'img' ? face.src : face.querySelector('path').getAttribute('d'),
            decoded: face.localName !== 'img' || (face.complete && face.naturalWidth > 0),
          } : null,
        };
      }),
    };
  });
}

function assertDeck(state, phase, baseline = null, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  if (phase === 'ready' || phase === 'finished') {
    const action = phase === 'ready' ? state.start : state.restart;
    expect(action.full && action.hit, 'the game action is wholly visible and hit-testable').toBe(true);
    expect(Math.min(action.w, action.h)).toBeGreaterThanOrEqual(44);
  }
  if (phase === 'preview' || phase === 'playing') {
    expect(state.tiles.filter(tile => tile.full && tile.hit), 'all 16 cards are physically visible and accessible').toHaveLength(16);
  }
  expect(state.board.full).toBe(true);
  expect(state.board.w).toBeCloseTo(state.board.h, 1);
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.viewport / 2, 0);
  expect(state.overflow).toBe(false);
  expect(state.guide.full && state.status.full).toBe(true);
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
  for (const tile of state.tiles) {
    expect(tile.full).toBe(true);
    expect(Math.min(tile.w, tile.h)).toBeGreaterThanOrEqual(44);
    expect(tile.w).toBeCloseTo(state.tiles[0].w, 0);
    expect(tile.h).toBeCloseTo(state.tiles[0].h, 0);
  }
  if (phase === 'finished') {
    for (const link of state.links) {
      expect(link.full && link.hit).toBe(true);
      expect(link.h).toBeGreaterThanOrEqual(44);
    }
  }
}

function assertFaces(state, fallback) {
  expect(state.tiles).toHaveLength(16);
  expect(state.tiles.every(tile => tile.state === 'up' && tile.disabled && tile.face?.full && tile.face.hit)).toBe(true);
  const faces = state.tiles.map(tile => tile.face);
  expect(faces.every(face => face.tag === (fallback ? 'svg' : 'img') && face.decoded)).toBe(true);
  const counts = faces.reduce((seen, face) => seen.set(face.id, (seen.get(face.id) ?? 0) + 1), new Map());
  expect([...counts.values()]).toEqual(Array(8).fill(2));
}

async function raw(page, touch, selector, index = 0) {
  const point = await page.locator(selector).nth(index).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert], :disabled') };
  });
  expect(point.hit).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

test('Nhớ hình: 640×360 displays all 16 stimuli for the entire preview, even after pre-scroll', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'dark', true);
  try {
    // Enter via a raw, physically hittable Start after scrolling the document.
    await page.locator('#start').evaluate(el => {
      const r = el.getBoundingClientRect();
      scrollBy({ top: r.y + r.height / 2 - 192, behavior: 'instant' });
    });
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await raw(page, touch, '#start');
    assertDeck(await snapshot(page), 'preview', null, false);
    await page.clock.runFor(4999);
    assertDeck(await snapshot(page), 'preview', null, false);
    await page.clock.runFor(1);
    assertDeck(await snapshot(page), 'playing', null, false);
  } finally {
    await context.close();
  }
});

for (const [w, h, scheme] of sizes) {
  test(`Nhớ hình: raw Start, all 16 preview cards, pairs and timeout/replay fit ${w}×${h}`, async ({ browser, baseURL }) => {
    const fallback = w === 640;
    const { page, context, touch, errors } = await openGame(browser, baseURL, w, h, scheme, fallback);
    const tiles = page.locator('#board button');
    try {
      const ready = await snapshot(page);
      assertDeck(ready, 'ready');
      await raw(page, touch, '#start');
      const preview = await snapshot(page);
      assertDeck(preview, 'preview', ready);
      assertFaces(preview, fallback);
      await expect(tiles.first()).toBeFocused();
      await expect(page.locator('#round-status')).toContainText('5 giây');

      await page.clock.runFor(4999);
      const finalPreview = await snapshot(page);
      assertDeck(finalPreview, 'preview', ready);
      assertFaces(finalPreview, fallback);
      expect(finalPreview.tiles.map(tile => tile.face.id)).toEqual(preview.tiles.map(tile => tile.face.id));
      await page.clock.runFor(1);
      const playing = await snapshot(page);
      assertDeck(playing, 'playing', ready);
      expect(playing.tiles.every((tile, i) => !tile.face && tile.label === `Ô ${i + 1}: đang úp`)).toBe(true);
      await expect(page.locator('#time')).toHaveText('90 giây');
      await expect(tiles.first()).toBeFocused();

      const pair = preview.tiles.findIndex((tile, i) => i > 0 && tile.face.id === preview.tiles[0].face.id);
      const different = preview.tiles.findLastIndex(tile => tile.face.id !== preview.tiles[0].face.id);
      expect(pair).toBeGreaterThan(0);
      await raw(page, touch, '#board button', 0);
      await raw(page, touch, '#board button', different);
      await expect(page.locator('#round-status')).toContainText('Hai hình khác nhau');
      await expect(page.locator('#score')).toHaveText('0');
      await page.clock.runFor(999);
      await expect(page.locator('#board button[data-state="up"]')).toHaveCount(2);
      await page.clock.runFor(1);
      await expect(page.locator('#board button[data-state="down"]')).toHaveCount(16);
      await expect(page.locator('#time')).toHaveText('89 giây');

      await raw(page, touch, '#board button', 0);
      await raw(page, touch, '#board button', pair);
      const matched = await snapshot(page);
      assertDeck(matched, 'playing', ready);
      expect(matched.tiles[0].face.id).toBe(preview.tiles[0].face.id);
      expect(matched.tiles[pair].face.id).toBe(preview.tiles[pair].face.id);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#pairs')).toHaveText('1/8');
      await expect(page.locator('#best')).toHaveText('10');
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
      await expect(tiles.nth(12 + pair % 4)).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(0);

      await page.clock.fastForward(88_000);
      await expect(page.locator('#time')).toHaveText('1 giây');
      await page.clock.runFor(999);
      await expect(page.locator('#board')).toHaveAttribute('data-phase', 'playing');
      await page.clock.runFor(1);
      assertDeck(await snapshot(page), 'finished', ready);
      await expect(page.locator('#time')).toHaveText('0 giây');
      await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
      await expect(page.locator('#restart')).toBeFocused();
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('10');

      await raw(page, touch, '#restart');
      const replay = await snapshot(page);
      assertDeck(replay, 'preview', ready);
      assertFaces(replay, fallback);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('10');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Nhớ hình: native fullscreen entry and exit during preview keep the same sixteen faces and 5 s schedule', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 844, 390, 'dark');
  const tiles = page.locator('#board button');
  try {
    const ready = await snapshot(page);
    await raw(page, touch, '#start');
    const preview = await snapshot(page);
    await page.clock.runFor(2000);
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(17);
    const fullscreen = await snapshot(page);
    assertDeck(fullscreen, 'preview', null, false);
    assertFaces(fullscreen, false);
    await tiles.first().focus();
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
    });
    await page.clock.runFor(2982);
    const returned = await snapshot(page);
    assertDeck(returned, 'preview', ready);
    assertFaces(returned, false);
    expect(returned.tiles.map(tile => tile.face.id)).toEqual(preview.tiles.map(tile => tile.face.id));
    await expect(tiles.first()).toBeFocused();
    await page.clock.runFor(1);
    assertDeck(await snapshot(page), 'playing', ready);
    await expect(page.locator('#time')).toHaveText('90 giây');
  } finally {
    await context.close();
  }
});

test('Nhớ hình: eight real raw matches reach the win screen and retain the 80-point record on replay', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 320, 700, 'light');
  try {
    await raw(page, touch, '#start');
    const preview = await snapshot(page);
    const pairs = new Map();
    for (const [i, tile] of preview.tiles.entries()) {
      if (!pairs.has(tile.face.id)) pairs.set(tile.face.id, []);
      pairs.get(tile.face.id).push(i);
    }
    expect(pairs.size).toBe(8);
    await page.clock.runFor(5000);
    for (const [first, second] of pairs.values()) {
      await raw(page, touch, '#board button', first);
      await raw(page, touch, '#board button', second);
    }
    assertDeck(await snapshot(page), 'finished', preview);
    await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
    await expect(page.locator('#score')).toHaveText('80');
    await expect(page.locator('#pairs')).toHaveText('8/8');
    await expect(page.locator('#best')).toHaveText('80');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('80');
    await raw(page, touch, '#restart');
    assertDeck(await snapshot(page), 'preview', preview);
    await expect(page.locator('#best')).toHaveText('80');
  } finally {
    await context.close();
  }
});

test('Nhớ hình: native fullscreen exit after a real 8-pair win restores its replay and record at 640×360', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'dark');
  try {
    await page.evaluate(() => scrollTo({ top: 100, behavior: 'instant' }));
    expect(await page.evaluate(() => scrollY)).toBe(100);
    await raw(page, touch, '#start');
    const preview = await snapshot(page);
    assertDeck(preview, 'preview', null, false);
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(4999);
    const expanded = await snapshot(page);
    assertDeck(expanded, 'preview', null, false);
    expect(expanded.tiles.map(tile => tile.face.id)).toEqual(preview.tiles.map(tile => tile.face.id));
    const pairs = new Map();
    for (const [i, tile] of expanded.tiles.entries()) {
      if (!pairs.has(tile.face.id)) pairs.set(tile.face.id, []);
      pairs.get(tile.face.id).push(i);
    }
    await page.clock.runFor(1);
    await expect(page.locator('#time')).toHaveText('90 giây');
    for (const [first, second] of pairs.values()) {
      await raw(page, touch, '#board button', first);
      await raw(page, touch, '#board button', second);
    }
    assertDeck(await snapshot(page), 'finished', null, false);
    await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
    await expect(page.locator('#restart')).toBeFocused();
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
    });
    await page.clock.runFor(17);
    assertDeck(await snapshot(page), 'finished', null, false);
    await expect(page.locator('#restart')).toBeFocused();
    await expect(page.locator('#time')).toHaveText('90 giây');
    await expect(page.locator('#score')).toHaveText('80');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('80');
    await raw(page, touch, '#restart');
    assertDeck(await snapshot(page), 'preview', null, false);
    await expect(page.locator('#best')).toHaveText('80');
    await expect(page.locator('#score')).toHaveText('0');
  } finally {
    await context.close();
  }
});
