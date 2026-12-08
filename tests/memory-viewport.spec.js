const { expect, test } = require('@playwright/test');

const modes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];

async function snapshot(page) {
  return page.evaluate(() => {
    const top = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const board = document.querySelector('#memory-board');
    const overlay = document.querySelector('#game-overlay');
    function get(el) {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      return {
        x, y, w: r.width, h: r.height, top: r.top,
        full: r.width > 0 && r.top >= top - .25 && r.bottom <= innerHeight + .25,
        hit: el.contains(document.elementFromPoint(x, y)),
      };
    }
    const one = selector => get(document.querySelector(selector));
    const all = selector => [...document.querySelectorAll(selector)].map(get);
    return {
      viewport: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      board: get(board), cta: one('#overlay-action'), tools: all('.game-toolbar > *'), guide: one('.game-hint'),
      status: one('#game-status'), hud: all('.hud .stat-chip'), tiles: all('.memory-card'),
      overlayScroll: overlay.scrollTop, active: overlay.hidden, matched: board.querySelectorAll('.is-matched').length,
      open: board.querySelectorAll('.is-flipped:not(.is-matched)').length,
      moves: document.querySelector('#moves').textContent, time: document.querySelector('#time').textContent,
      symbols: [...board.querySelectorAll('.memory-card-front')].map(face => face.className),
    };
  });
}

async function tap(page, box, touch) {
  expect(box.full && box.hit).toBe(true);
  if (touch) await page.touchscreen.tap(box.x, box.y);
  else await page.mouse.click(box.x, box.y);
}

for (const [width, height, colorScheme] of modes) {
  test(`Lật thẻ nhớ keeps all 16 cards and real first/last pair in view at ${width}×${height}`, async ({ browser, baseURL }) => {
    const touch = width < 1000;
    const context = await browser.newContext({
      baseURL, viewport: { width, height }, colorScheme, reducedMotion: 'reduce',
      isMobile: touch, hasTouch: touch, serviceWorkers: 'block',
    });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => { Math.random = () => 0; });
      await page.goto('/games/memory.html');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('main')).toHaveClass(/is-visible/);
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      const idle = await snapshot(page);

      function assertDeck(s) {
        expect(s.scroll).toBe(0);
        expect(s.overflow).toBe(false);
        expect(s.board.full).toBe(true);
        expect(s.board.w).toBeCloseTo(s.board.h, 1);
        expect(s.board.x).toBeCloseTo(width / 2, 0);
        expect(s.board.top).toBeCloseTo(idle.board.top, 1);
        expect(s.tiles).toHaveLength(16);
        expect(s.guide.full && s.status.full).toBe(true);
        for (const tile of s.tiles) {
          expect(tile.full).toBe(true);
          expect(Math.min(tile.w, tile.h)).toBeGreaterThanOrEqual(44);
          expect(tile.w).toBeCloseTo(s.tiles[0].w, 1);
          expect(tile.h).toBeCloseTo(tile.w, 1);
          if (s.active && s.matched === 0) expect(tile.hit).toBe(true);
        }
        for (const group of [s.hud, s.tools]) {
          for (const item of group) {
            expect(item.full && item.hit).toBe(true);
            expect(item.w).toBeCloseTo(group[0].w, 1);
            expect(item.h).toBeCloseTo(group[0].h, 1);
          }
        }
      }
      assertDeck(idle);
      await tap(page, idle.cta, touch);
      await page.clock.runFor(1200);
      const playing = await snapshot(page);
      assertDeck(playing);
      expect(playing.time).toBe('0:00');
      expect(playing.symbols[0]).toBe(playing.symbols[15]);
      const different = playing.symbols.findIndex(s => s !== playing.symbols[0]);
      await tap(page, playing.tiles[0], touch);
      await tap(page, playing.tiles[different], touch);
      await page.clock.runFor(699);
      expect((await snapshot(page)).open).toBe(2);
      await page.clock.runFor(1);
      expect((await snapshot(page)).open).toBe(0);

      await tap(page, playing.tiles[0], touch);
      await tap(page, playing.tiles[15], touch);
      await page.clock.runFor(500);
      const scored = await snapshot(page);
      assertDeck(scored);
      expect([scored.matched, scored.moves, scored.time]).toEqual([2, '2', '0:01']);
      for (const symbol of new Set(playing.symbols.slice(1, -1))) {
        for (const [i, face] of playing.symbols.entries()) {
          if (face === symbol) await tap(page, (await snapshot(page)).tiles[i], touch);
        }
      }
      const end = await snapshot(page);
      assertDeck(end);
      expect(end.overlayScroll).toBe(0);
      expect(end.moves).toBe('9');
      expect(end.matched).toBe(16);
      expect(end.active).toBe(false);
      await tap(page, end.cta, touch);
      const again = await snapshot(page);
      assertDeck(again);
      expect([again.active, again.matched, again.moves, again.time]).toEqual([true, 0, '0', '0:00']);
      expect(await page.locator('#best').textContent()).toContain('9 lượt');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Lật thẻ nhớ preserves keyboard focus and the round through native fullscreen', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/games/memory.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  const idle = await snapshot(page);
  const cards = page.locator('.memory-card');
  expect(await cards.first().evaluate(el => el.closest('[inert]') !== null)).toBe(true);
  await page.locator('#overlay-action').focus();
  await page.keyboard.press('Enter');
  await expect(cards.first()).toBeFocused();
  await page.keyboard.press('Enter');
  await cards.last().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.memory-card.is-matched')).toHaveCount(2);
  await expect(cards.nth(1)).toBeFocused();
  const fullscreen = page.locator('.game-fullscreen');
  await tap(page, (await snapshot(page)).tools[2], false);
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
  await fullscreen.focus();
  await page.keyboard.press('Space');
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
  const after = await snapshot(page);
  expect(after).toMatchObject({ scroll: 0, active: true, moves: '1', matched: 2, board: { full: true } });
  expect(after.board.top).toBeCloseTo(idle.board.top, 1);
});

for (const [width, height] of [[320, 700], [640, 360]]) {
  test(`Lật thẻ nhớ refits a scrolled Start at ${width}×${height} without starting the clock`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/games/memory.html');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('main')).toHaveClass(/is-visible/);
    await page.evaluate(() => {
      const start = document.querySelector('#overlay-action').getBoundingClientRect();
      const header = document.querySelector('.site-header').getBoundingClientRect();
      window.scrollTo({ top: Math.floor(start.top - header.bottom - 8), behavior: 'instant' });
    });
    const before = await snapshot(page);
    expect(before.scroll).toBeGreaterThan(0);
    expect(before.board.full).toBe(false);
    await tap(page, before.cta, false);
    const after = await snapshot(page);
    expect(after.active).toBe(true);
    expect(after.tiles.every(tile => tile.full && tile.hit)).toBe(true);
    expect(after.guide.full).toBe(true);
    expect(after.time).toBe('0:00');
    await expect(page.locator('.memory-card').first()).toBeFocused();
  });
}

test('Lật thẻ nhớ restores a playable result after completing the board in fullscreen', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/games/memory.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.evaluate(() => window.scrollTo({ top: 90, behavior: 'instant' }));
  await tap(page, (await snapshot(page)).cta, false);
  const fullscreen = page.locator('.game-fullscreen');
  await tap(page, (await snapshot(page)).tools[2], false);
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
  const playing = await snapshot(page);
  for (const symbol of new Set(playing.symbols)) {
    for (const [i, face] of playing.symbols.entries()) {
      if (face === symbol) await tap(page, (await snapshot(page)).tiles[i], false);
    }
  }
  await expect(page.locator('#overlay-action')).toBeFocused();
  await page.evaluate(() => document.exitFullscreen());
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => {
    const result = await snapshot(page);
    return result.cta.full && result.cta.hit && result.board.full && result.overlayScroll === 0;
  }).toBe(true);
  await tap(page, (await snapshot(page)).cta, false);
  expect(await snapshot(page)).toMatchObject({ active: true, matched: 0, moves: '0', time: '0:00' });
});
