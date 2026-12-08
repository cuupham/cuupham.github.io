const { expect, test } = require('@playwright/test');

const modes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];

async function snapshot(page) {
  return page.evaluate(() => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const overlay = document.querySelector('#game-overlay');
    function get(el) {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      return { x, y, top: r.top, w: r.width, h: r.height,
        full: r.width > 0 && r.top >= header - .25 && r.bottom <= innerHeight + .25,
        hit: el.contains(document.elementFromPoint(x, y)), text: el.textContent.trim(),
      };
    }
    const one = s => get(document.querySelector(s));
    const all = s => [...document.querySelectorAll(s)].map(get);
    return {
      scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth, viewport: innerWidth,
      board: one('#board'), cta: one('#restart'), question: one('#question'), feedback: one('#feedback'),
      clock: one('#timer'), bar: one('#timer-bar'), guide: one('.game-hint'), answer: one('#answer'),
      tools: all('.game-toolbar > *'), hud: all('.hud .stat-chip'), keys: all('#number-pad button'),
      active: overlay.hidden, overlayScroll: overlay.scrollTop, score: one('#score').text, best: one('#best').text,
      lives: one('#lives').text, correct: one('#correct').text, input: document.querySelector('#answer').value,
    };
  });
}

async function hit(page, box, touch) {
  expect(box.full && box.hit).toBe(true);
  if (touch) await page.touchscreen.tap(box.x, box.y);
  else await page.mouse.click(box.x, box.y);
}

for (const [width, height, colorScheme] of modes) {
  test(`Tính nhanh: actual question, ten-second clock and keypad at ${width}×${height}`, async ({ browser, baseURL }) => {
    const touch = width < 1000;
    const context = await browser.newContext({ baseURL, viewport: { width, height }, colorScheme,
      reducedMotion: 'reduce', isMobile: touch, hasTouch: touch, serviceWorkers: 'block' });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => { Math.random = () => 0; });
      await page.goto('/games/tinh-nhanh.html');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('main')).toHaveClass(/is-visible/);
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      const ready = await snapshot(page);

      function assertDeck(s) {
        expect(s.scroll).toBe(0);
        expect(s.overflow).toBe(false);
        expect(s.board.full).toBe(true);
        expect(s.board.x).toBeCloseTo(width / 2, 0);
        expect(s.board.top).toBeCloseTo(ready.board.top, 1);
        expect(s.guide.full).toBe(true);
        if (s.active) {
          for (const item of [s.question, s.clock, s.bar, s.feedback, s.answer]) expect(item.full).toBe(true);
          expect(s.keys).toHaveLength(12);
          for (const k of s.keys) {
            expect(k.full && k.hit).toBe(true);
            expect(Math.min(k.w, k.h)).toBeGreaterThanOrEqual(44);
            expect(k.w).toBeCloseTo(s.keys[0].w, 1);
            expect(k.h).toBeCloseTo(s.keys[0].h, 1);
          }
        }
        for (const group of [s.hud, s.tools]) {
          for (const item of group) {
            expect(item.full && item.hit).toBe(true);
            expect(item.w).toBeCloseTo(group[0].w, 1);
            expect(item.h).toBeCloseTo(group[0].h, 1);
          }
        }
      }

      assertDeck(ready);
      await hit(page, ready.cta, touch);
      const active = await snapshot(page);
      assertDeck(active);
      expect(active.question.text).toBe('1 + 1');
      expect(active.clock.text).toBe('10 giây');
      await expect(page.locator('#answer')).toHaveAttribute('inputmode', 'none');
      if (!touch) {
        await page.keyboard.press('1');
        await page.keyboard.press('Backspace');
        await page.keyboard.press('2');
        await page.keyboard.press('Enter');
      } else {
        await hit(page, active.keys[0], touch);
        await hit(page, active.keys[9], touch);
        await hit(page, active.keys[1], touch);
        expect((await snapshot(page)).input).toBe('2');
        await hit(page, active.keys[11], touch);
      }
      const scored = await snapshot(page);
      assertDeck(scored);
      expect([scored.score, scored.best, scored.correct, scored.lives]).toEqual(['15', '15', '1', '3']);
      expect(scored.feedback.text).toContain('+15');
      await page.clock.runFor(9999);
      const lastTick = await snapshot(page);
      expect(lastTick.clock.text).toBe('1 giây');
      expect(lastTick.lives).toBe('3');
      await page.clock.runFor(1);
      const timeout = await snapshot(page);
      assertDeck(timeout);
      expect([timeout.lives, timeout.clock.text]).toEqual(['2', '10 giây']);
      expect(timeout.feedback.text).toContain('Hết giờ');
      await page.clock.runFor(20000);
      const end = await snapshot(page);
      assertDeck(end);
      expect(end.active).toBe(false);
      expect(end.lives).toBe('0');
      expect(end.overlayScroll).toBe(0);
      await hit(page, end.cta, touch);
      const again = await snapshot(page);
      assertDeck(again);
      expect([again.active, again.score, again.best, again.lives, again.clock.text]).toEqual([true, '0', '15', '3', '10 giây']);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

for (const [width, height] of [[320, 700], [640, 360]]) {
  test(`Tính nhanh brings the question into view before timing at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/games/tinh-nhanh.html');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('main')).toHaveClass(/is-visible/);
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.evaluate(() => {
      const cta = document.querySelector('#restart').getBoundingClientRect();
      const top = document.querySelector('.site-header').getBoundingClientRect().bottom;
      window.scrollTo({ top: Math.floor(cta.top - top - 8), behavior: 'instant' });
    });
    const before = await snapshot(page);
    expect(before.scroll).toBeGreaterThan(0);
    expect(before.board.full).toBe(false);
    await hit(page, before.cta, false);
    const after = await snapshot(page);
    expect(after.active && after.board.full && after.question.full && after.answer.full && after.clock.full).toBe(true);
    expect(after.hud.every(item => item.full && item.hit)).toBe(true);
    expect(after.keys.every(key => key.full && key.hit)).toBe(true);
    expect(after.clock.text).toBe('10 giây');
    await expect(page.locator('#answer')).toBeFocused();
  });
}

for (const [width, height] of [[640, 360], [844, 390]]) {
  test(`Tính nhanh keeps Replay reachable after exiting a fullscreen loss at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.goto('/games/tinh-nhanh.html');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('main')).toHaveClass(/is-visible/);
    await page.evaluate(() => window.scrollTo({ top: 80, behavior: 'instant' }));
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await hit(page, (await snapshot(page)).cta, false);
    const active = await snapshot(page);
    await hit(page, active.tools[2], false);
    const fullscreen = page.locator('.game-fullscreen');
    await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
    for (let i = 0; i < 3; i++) {
      const s = await snapshot(page);
      await hit(page, s.keys[8], false);
      await hit(page, s.keys[11], false);
    }
    const end = await snapshot(page);
    expect(end.lives).toBe('0');
    expect(end.active).toBe(false);
    expect(end.cta.hit && end.cta.full).toBe(true);
    await expect(page.locator('#restart')).toBeFocused();
    await page.evaluate(() => document.exitFullscreen());
    await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
    await page.clock.runFor(32);
    await expect.poll(async () => {
      const s = await snapshot(page);
      return s.cta.full && s.cta.hit && s.board.full && s.overlayScroll === 0;
    }).toBe(true);
    await hit(page, (await snapshot(page)).cta, false);
    const restart = await snapshot(page);
    expect(restart.active && restart.clock.full).toBe(true);
    expect([restart.lives, restart.clock.text]).toEqual(['3', '10 giây']);
  });
}
