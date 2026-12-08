const { expect, test } = require('@playwright/test');

const modes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];

async function snapshot(page) {
  return page.evaluate(() => {
    const top = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const board = document.querySelector('#board');
    const canvas = board.getContext('2d');
    function rect(el) {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      return {
        x, y, w: r.width, h: r.height, top: r.top,
        full: r.width > 0 && r.top >= top - .25 && r.bottom <= innerHeight + .25,
        hit: el.contains(document.elementFromPoint(x, y)), text: el.textContent.trim(),
      };
    }
    const pixels = canvas.getImageData(93, 100, 24, 157).data;
    let runner = -1;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 86 && pixels[i + 1] === 210 && pixels[i + 2] === 197) {
        runner = 100 + Math.floor(i / (4 * 24));
        break;
      }
    }
    const get = selector => rect(document.querySelector(selector));
    const all = selector => [...document.querySelectorAll(selector)].map(rect);
    const overlay = document.querySelector('#game-overlay');
    return {
      board: rect(board), runner, size: [board.width, board.height], width: innerWidth, scroll: scrollY,
      overflow: document.documentElement.scrollWidth > innerWidth, active: overlay.hidden, overlayScroll: overlay.scrollTop,
      start: get('#start'), status: get('#game-status'), guide: get('.game-hint'), hud: all('.hud .stat-chip'), tools: all('.game-toolbar > *'),
      score: get('#score').text, best: get('#best-score').text, next: get('[data-game-next]'),
    };
  });
}

async function hit(page, box, touch) {
  expect(box.full && box.hit).toBe(true);
  if (touch) await page.touchscreen.tap(box.x, box.y);
  else await page.mouse.click(box.x, box.y);
}

for (const [width, height, colorScheme] of modes) {
  test(`Nhảy vượt: actual jump and reachable replay at ${width}×${height}`, async ({ browser, baseURL }) => {
    const touch = width < 1000;
    const context = await browser.newContext({
      baseURL, viewport: { width, height }, colorScheme, isMobile: touch, hasTouch: touch,
      reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => { Math.random = () => 0; });
      await page.goto('/games/nhay-vuot.html');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('main')).toHaveClass(/is-visible/);
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      const idle = await snapshot(page);
      function assertDeck(s) {
        expect(s.scroll).toBe(0);
        expect(s.overflow).toBe(false);
        expect(s.size).toEqual([640, 320]);
        expect(s.board.w / s.board.h).toBeCloseTo(2, 2);
        expect(s.board.w).toBeGreaterThanOrEqual(width >= 1000 ? 800 : width <= 390 ? width - 25 : 410);
        expect(s.board.x).toBeCloseTo(width / 2, 0);
        expect(s.board.top).toBeCloseTo(idle.board.top, 1);
        expect(s.board.full).toBe(true);
        expect(s.guide.full).toBe(true);
        for (const chip of s.hud) {
          expect(chip.full && chip.hit).toBe(true);
          expect(chip.w).toBeCloseTo(s.hud[0].w, 0);
          expect(chip.h).toBeCloseTo(s.hud[0].h, 0);
        }
        for (const tool of s.tools) {
          expect(tool.full && tool.hit).toBe(true);
          expect(Math.min(tool.h, tool.w)).toBeGreaterThanOrEqual(44);
          expect(tool.w).toBeCloseTo(s.tools[0].w, 0);
        }
      }
      assertDeck(idle);
      expect(idle.start.h).toBeGreaterThanOrEqual(44);
      await hit(page, idle.start, touch);
      await page.clock.runFor(1500);
      const approach = await snapshot(page);
      expect(approach.active).toBe(true);
      assertDeck(approach);
      if (touch) await hit(page, approach.board, touch);
      else await page.keyboard.press('Space');
      await page.clock.runFor(330);
      expect((await snapshot(page)).runner).toBeLessThan(approach.runner - 20);
      await page.clock.runFor(350);
      expect((await snapshot(page)).active).toBe(true);
      await page.clock.runFor(2050);
      const result = await snapshot(page);
      assertDeck(result);
      expect(result.active).toBe(false);
      expect(result.status.text).toContain('Va chạm');
      expect(result.score).toBe('46 m');
      expect(result.best).toBe(result.score);
      expect(result.overlayScroll).toBe(0);
      expect(result.next.full && result.next.hit).toBe(true);
      await hit(page, result.start, touch);
      const replay = await snapshot(page);
      assertDeck(replay);
      expect(replay.active).toBe(true);
      expect(replay.score).toBe('0 m');
      expect(replay.best).toBe('46 m');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Nhảy vượt keyboard can exit fullscreen without losing the ongoing round', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/games/nhay-vuot.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  const idle = await snapshot(page);
  await hit(page, idle.start, false);
  await page.clock.runFor(480);
  const fullscreen = page.locator('.game-fullscreen');
  const before = await snapshot(page);
  expect(parseInt(before.score, 10)).toBeGreaterThan(0);
  await hit(page, before.tools[2], false);
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
  await fullscreen.focus();
  await page.keyboard.press('Space');
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
  const after = await snapshot(page);
  expect(after).toMatchObject({ scroll: 0, active: true, board: { full: true }, score: before.score });
  expect(after.board.top).toBeCloseTo(idle.board.top, 1);
});

for (const [width, height] of [[320, 700], [640, 360], [844, 390]]) {
  test(`Nhảy vượt refits the active field from a partially exposed Start at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/games/nhay-vuot.html');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('main')).toHaveClass(/is-visible/);
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.evaluate(() => {
      const button = document.querySelector('#start').getBoundingClientRect();
      const stick = document.querySelector('.site-header').getBoundingClientRect().bottom;
      window.scrollTo(0, Math.floor(button.top - stick - 8));
    });
    const before = await snapshot(page);
    expect(before.scroll).toBeGreaterThan(0);
    expect(before.board.full && before.hud.every(chip => chip.full)).toBe(false);
    await hit(page, before.start, false);
    const after = await snapshot(page);
    expect(after.active && after.board.full && after.board.hit && after.guide.full).toBe(true);
    expect(after.hud.every(chip => chip.full && chip.hit)).toBe(true);
    expect(after.score).toBe('0 m');
  });
}
