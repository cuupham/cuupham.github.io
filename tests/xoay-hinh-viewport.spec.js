const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const tile = i => `#board button:nth-child(${i + 1})`;
const bestKey = 'tobirift:xoay-hinh:best';

async function open(browser, baseURL, w, h, colorScheme) {
  const touch = w < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width: w, height: h }, colorScheme, isMobile: touch, hasTouch: touch,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.addInitScript(() => { Math.random = () => 0; });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/games/xoay-hinh.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({time: 0});
  await page.clock.pauseAt(1000);
  return { context, page, touch, errors };
}

async function measure(page) {
  return page.evaluate(() => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const rect = el => {
      const r = el.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height,
        fit: r.top >= header - .25 && r.left >= -.25 && r.bottom <= innerHeight + .25 && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
        text: el.textContent.trim(),
      };
    };
    const one = selector => rect(document.querySelector(selector));
    const all = selector => [...document.querySelectorAll(selector)].map(rect);
    const drawn = [...document.querySelectorAll('#board canvas')].map(canvas => {
      const data = canvas.getContext('2d').getImageData(0, 0, 120, 120).data;
      let hash = 2166136261;
      for (const byte of data) hash = Math.imul(hash ^ byte, 16777619);
      return { width: canvas.width, height: canvas.height, hash, matrix: getComputedStyle(canvas).transform };
    });
    return {
      phase: document.querySelector('#play-area').dataset.phase,
      scroll: scrollY, center: innerWidth / 2, overflow: document.documentElement.scrollWidth > innerWidth,
      board: one('#board'), start: one('#start'), overlay: one('#game-overlay'), guide: one('#game-hint'),
      tiles: all('#board button'), stats: all('.xoay-hinh-hud > *'), tools: all('.game-toolbar > :not([hidden])'),
      links: all('.game-end-links > a').filter(box => box.w > 0),
      time: one('#time'), moves: one('#moves'), best: one('#best'),
      drawn, gap: parseFloat(getComputedStyle(document.querySelector('#board')).gap),
    };
  });
}

function assertDeck(state, phase, base, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  expect(state.overflow).toBe(false);
  if (phase !== 'playing') {
    expect(state.start.fit && state.start.hit, 'raw Start / Replay in viewport').toBe(true);
    expect(Math.min(state.start.h, state.start.w)).toBeGreaterThanOrEqual(44);
  }
  expect(state.board.fit, 'entire nine-canvas scene in view').toBe(true);
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.center, 1);
  expect(state.board.w).toBeCloseTo(state.board.h, 1);
  if (phase !== 'won') expect(state.guide.fit).toBe(true);
  expect(state.tiles, '9 canvases remain').toHaveLength(9);
  expect(new Set(state.drawn.map(art => art.hash)).size).toBe(9);
  expect(state.drawn.every(art => art.width === 120 && art.height === 120)).toBe(true);
  if (base) {
    for (const a of ['x', 'y', 'w', 'h']) expect(state.board[a]).toBeCloseTo(base.board[a], 1);
    expect(state.drawn.map(art => art.hash)).toEqual(base.drawn.map(art => art.hash));
  }
  for (const [i, piece] of state.tiles.entries()) {
    expect(piece.fit && (phase === 'ready' || piece.hit), `tile ${i + 1} is not cropped or covered`).toBe(true);
    expect(piece.w).toBeCloseTo(piece.h, 1);
    expect(piece.w).toBeCloseTo(state.tiles[0].w, 1);
    expect(Math.min(piece.w, piece.h)).toBeGreaterThanOrEqual(44);
    expect(piece.x).toBeCloseTo(state.tiles[i % 3].x, 1);
    expect(piece.y).toBeCloseTo(state.tiles[i - (i % 3)].y, 1);
  }
  expect(state.tools).toHaveLength(phase === 'playing' ? 3 : 2);
  for (const group of [state.stats, state.tools]) {
    for (const element of group) {
      expect(element.fit && element.hit).toBe(true);
      expect(element.w).toBeCloseTo(group[0].w, 1);
      expect(element.h).toBeCloseTo(group[0].h, 1);
    }
  }
  for (const tool of state.tools) expect(Math.min(tool.w, tool.h)).toBeGreaterThanOrEqual(44);
  if (phase === 'won') {
    expect(state.gap).toBe(0);
    expect(state.drawn.every(art => art.matrix === 'none')).toBe(true);
    expect(state.overlay.x >= state.board.x + state.board.w - .25 || state.overlay.y >= state.board.y + state.board.h - .25).toBe(true);
    expect(state.links.length).toBeGreaterThan(0);
    for (const link of state.links) {
      expect(link.fit && link.hit && link.h >= 44).toBe(true);
      expect(link.w).toBeCloseTo(state.start.w, 1);
      expect(link.h).toBeCloseTo(state.start.h, 1);
    }
  }
}

async function raw(page, touch, selector) {
  const p = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert], :disabled') };
  });
  expect(p.hit, `raw input ${selector}`).toBe(true);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

for (const [w, h] of sizes) {
  for (const theme of ['dark', 'light']) {
    test(`all nine artwork tiles, tools and true completed picture fit at ${w}×${h} (${theme})`, async ({ browser, baseURL }) => {
      const { page, context, touch, errors } = await open(browser, baseURL, w, h, theme);
      try {
        const ready = await measure(page);
        assertDeck(ready, 'ready');
        await raw(page, touch, '#start');
        const first = await measure(page);
        assertDeck(first, 'playing', ready);
        expect(first.drawn[0].matrix).toBe('matrix(0, 1, -1, 0, 0, 0)');
        await page.clock.runFor(1250);
        await expect(page.locator('#time')).toHaveText('0:01');
        for (const angle of [180, 270, 0]) {
          await raw(page, touch, tile(0));
          await expect(page.locator(tile(0))).toHaveAttribute('aria-label', new RegExp(`góc xoay ${angle} độ$`));
        }
        const won = await measure(page);
        assertDeck(won, 'won', ready);
        await expect(page.locator('#moves')).toHaveText('3');
        await expect(page.locator('#best')).toHaveText('3');
        await expect(page.locator('#game-summary')).toContainText('3');
        await expect(page.locator('#start')).toBeFocused();
        expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('3');
        await page.clock.runFor(3500);
        await expect(page.locator('#time')).toHaveText('0:01');
        await raw(page, touch, '#start');
        assertDeck(await measure(page), 'playing', ready);
        await expect(page.locator('#time')).toHaveText('0:00');
        await expect(page.locator('#moves')).toHaveText('0');
        await expect(page.locator('#best')).toHaveText('3');
        await page.clock.runFor(2250);
        await raw(page, touch, tile(8));
        await expect(page.locator(tile(8))).toHaveAttribute('aria-label', /góc xoay 90 độ$/);
        await expect(page.locator('#moves')).toHaveText('1');
        await expect(page.locator('#time')).toHaveText('0:02');
        await raw(page, touch, '#shuffle');
        await expect(page.locator('#moves')).toHaveText('0');
        await expect(page.locator('#time')).toHaveText('0:00');
        await expect(page.locator('#best')).toHaveText('3');
        await expect(page.locator(tile(0))).toBeFocused();
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    });
  }
}

for (const [w, h] of [[640, 360], [844, 390], [1560, 918]]) {
  test(`keyboard and true native fullscreen result exit restore the entire picture at ${w}×${h}`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await open(browser, baseURL, w, h, 'dark');
    try {
      const preScroll = async (selector, amount) => {
        await page.evaluate(({ selector, amount }) => {
          const r = document.querySelector(selector).getBoundingClientRect();
          const sticky = document.querySelector('.site-header').getBoundingClientRect().bottom;
          window.scrollBy({top: Math.min(amount, r.top - sticky - 4), behavior: 'instant'});
        }, { selector, amount });
        expect((await measure(page)).scroll).toBeGreaterThan(0);
      };
      const enterFullscreen = async () => {
        await raw(page, touch, '.game-fullscreen');
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
        await page.clock.runFor(17);
      };
      const exitFullscreen = async () => {
        await page.evaluate(async () => {
          const nativeChange = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, {once: true}));
          await document.exitFullscreen();
          await nativeChange;
        });
        await page.clock.runFor(17);
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
      };
      await preScroll('#start', 100);
      await raw(page, touch, '#start');
      assertDeck(await measure(page), 'playing', null, false);
      await expect(page.locator(tile(0))).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowRight');
      await expect(page.locator(tile(4))).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator('.game-toolbar-library')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator(tile(4))).toBeFocused();
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Space');
      await expect(page.locator(tile(0))).toHaveAttribute('aria-label', /góc xoay 180 độ$/);
      await preScroll('.game-fullscreen', 75);
      await enterFullscreen();
      await raw(page, touch, tile(0));
      await expect(page.locator(tile(0))).toHaveAttribute('aria-label', /góc xoay 270 độ$/);
      await exitFullscreen();
      assertDeck(await measure(page), 'playing', null, false);
      await expect(page.locator(tile(0))).toBeFocused();

      await preScroll('.game-fullscreen', 75);
      await enterFullscreen();
      for (const previous of ['#shuffle', '.game-toolbar-library', tile(0)]) {
        await page.keyboard.press('Shift+Tab');
        await expect(page.locator(previous)).toBeFocused();
      }
      await page.keyboard.press('Enter');
      assertDeck(await measure(page), 'won', null, false);
      await exitFullscreen();
      assertDeck(await measure(page), 'won', null, false);
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.locator('#best')).toHaveText('3');
      await raw(page, touch, '#start');
      assertDeck(await measure(page), 'playing', null, false);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('a physically reachable last turn restores the scrolled desktop result and a lower record replaces the old one', async ({ browser, baseURL }) => {
  const { page, context, touch } = await open(browser, baseURL, 1560, 918, 'light');
  try {
    await raw(page, touch, '#start');
    await raw(page, touch, tile(0));
    await raw(page, touch, tile(0));
    await page.evaluate(() => window.scrollBy({ top: 100, behavior: 'instant' }));
    const partlyHidden = await measure(page);
    expect(partlyHidden.scroll).toBe(100);
    expect(partlyHidden.board.fit).toBe(false);
    await raw(page, touch, tile(0));
    assertDeck(await measure(page), 'won', null, false);
    await expect(page.locator('#best')).toHaveText('3');
    await raw(page, touch, '#start');
    await expect(page.locator(tile(0))).toHaveAttribute('aria-label', /góc xoay 180 độ$/);
    await raw(page, touch, tile(0));
    await raw(page, touch, tile(0));
    assertDeck(await measure(page), 'won', null, false);
    await expect(page.locator('#best')).toHaveText('2');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('2');
  } finally {
    await context.close();
  }
});
