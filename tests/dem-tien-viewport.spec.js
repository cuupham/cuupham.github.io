const { expect, test } = require('@playwright/test');

const sizes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];

async function view(page) {
  return page.evaluate(() => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    function get(el) {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      return { x, y, top: r.top, w: r.width, h: r.height,
        full: r.width > 0 && r.top >= header - .25 && r.bottom <= innerHeight + .25,
        hit: el.contains(document.elementFromPoint(x, y)), text: el.textContent.trim(),
        value: Number(el.dataset.value),
      };
    }
    const one = selector => { const el = document.querySelector(selector); return el ? get(el) : null; };
    const all = selector => [...document.querySelectorAll(selector)].map(get);
    const money = [...document.querySelectorAll('#money li')].map(el => {
      const r = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const ink = range.getBoundingClientRect();
      return { ...get(el), inkInset: [ink.left - r.left, r.right - ink.right], labelInside: ink.left >= r.left + 3 && ink.right <= r.right - 3 };
    });
    return {
      phase: document.querySelector('#play-area').dataset.phase, scroll: scrollY,
      width: innerWidth, overflow: document.documentElement.scrollWidth > innerWidth,
      area: one('#play-area'), cta: one('#start'), timer: one('#time'), feedback: one('#round-feedback') ?? one('#game-status'),
      guide: one('.game-hint'), hud: all('.hud .stat-chip'), tools: all('.game-toolbar > *'),
      items: money, choices: all('#answers button'), labels: all('#answers button span:last-child'),
      score: one('#score').text, best: one('#best').text, round: one('#round').text,
      overlayScroll: document.querySelector('[data-game-overlay]').scrollTop,
    };
  });
}

async function tap(page, box, touch) {
  expect(box.full && box.hit).toBe(true);
  if (touch) await page.touchscreen.tap(box.x, box.y);
  else await page.mouse.click(box.x, box.y);
}
function rightAnswer(s) {
  const amount = s.items.reduce((total, item) => total + item.value, 0);
  return s.labels.findIndex(item => Number(item.text.replace(/[^0-9]/g, '')) === amount);
}

for (const [width, height, colorScheme] of sizes) {
  test(`Đếm tiền: actual cards, true clock and all four answers at ${width}×${height}`, async ({ browser, baseURL }) => {
    const touch = width < 1000;
    const ctx = await browser.newContext({ baseURL, viewport: { width, height }, colorScheme,
      reducedMotion: 'reduce', isMobile: touch, hasTouch: touch, serviceWorkers: 'block' });
    try {
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { Math.random = () => 0; });
      await page.goto('/games/dem-tien.html');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('main')).toHaveClass(/is-visible/);
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      const idle = await view(page);
      function assertDeck(s) {
        expect(s.scroll).toBe(0);
        expect(s.overflow).toBe(false);
        expect(s.area.full).toBe(true);
        expect(s.area.x).toBeCloseTo(width / 2, 0);
        expect(s.area.top).toBeCloseTo(idle.area.top, 1);
        expect(s.guide.full).toBe(true);
        for (const group of [s.hud, s.tools]) {
          for (const el of group) {
            expect(el.full && el.hit).toBe(true);
            expect(el.w).toBeCloseTo(group[0].w, 1);
            expect(el.h).toBeCloseTo(group[0].h, 1);
          }
        }
        if (s.phase === 'playing') {
          expect(s.timer.full && s.feedback.full).toBe(true);
          expect(s.choices).toHaveLength(4);
          for (const b of s.choices) {
            expect(b.full && b.hit).toBe(true);
            expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(44);
            expect(b.w).toBeCloseTo(s.choices[0].w, 1);
            expect(b.h).toBeCloseTo(s.choices[0].h, 1);
          }
          expect(s.choices[0].x).toBeCloseTo(s.choices[2].x, 1);
          expect(s.choices[1].x).toBeCloseTo(s.choices[3].x, 1);
          expect(s.choices[0].y).toBeCloseTo(s.choices[1].y, 1);
          expect(s.choices[2].y).toBeCloseTo(s.choices[3].y, 1);
          expect(s.items.every(item => item.full && item.hit && item.labelInside && !!item.text)).toBe(true);
        }
      }
      assertDeck(idle);
      await tap(page, idle.cta, touch);
      const q1 = await view(page);
      assertDeck(q1);
      expect(q1.items).toHaveLength(3);
      expect(q1.items.reduce((total, item) => total + item.value, 0)).toBe(12000);
      expect(q1.timer.text).toBe('20 giây');
      await tap(page, q1.choices[rightAnswer(q1)], touch);
      const yes = await view(page);
      assertDeck(yes);
      expect(yes.score).toBe('10');
      expect(yes.feedback.text).toContain('+10 điểm');
      await page.clock.runFor(1299);
      expect((await view(page)).round).toBe('1/10');
      await page.clock.runFor(1);
      expect((await view(page)).round).toBe('2/10');
      await page.clock.runFor(19999);
      const almost = await view(page);
      expect(almost.timer.text).toBe('1 giây');
      expect(almost.feedback.text).not.toContain('Hết giờ');
      await page.clock.runFor(33);
      const missed = await view(page);
      assertDeck(missed);
      expect(missed.timer.text).toBe('0 giây');
      expect(missed.feedback.text).toContain('12.000 đ');
      await page.clock.runFor(1300);

      for (let n = 3; n <= 10; n++) {
        const round = await view(page);
        assertDeck(round);
        expect(round.round).toBe(`${n}/10`);
        expect(round.items).toHaveLength(3 + Math.floor((n - 1) / 3));
        if (!touch) await page.keyboard.press(String(rightAnswer(round) + 1));
        else await tap(page, round.choices[rightAnswer(round)], touch);
        await page.clock.runFor(1300);
      }
      const won = await view(page);
      assertDeck(won);
      expect(won.phase).toBe('finished');
      expect([won.score, won.best]).toEqual(['90', '90']);
      expect(won.overlayScroll).toBe(0);
      await tap(page, won.cta, touch);
      const reset = await view(page);
      assertDeck(reset);
      expect([reset.round, reset.score, reset.best, reset.timer.text]).toEqual(['1/10', '0', '90', '20 giây']);
      expect(errors).toEqual([]);
    } finally {
      await ctx.close();
    }
  });
}

for (const [width, height] of [[640, 360], [844, 390]]) {
  test(`Đếm tiền: actual pre-scrolled Start and fullscreen result at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      let seed = 93817;
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    });
    await page.goto('/games/dem-tien.html');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('main')).toHaveClass(/is-visible/);
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.evaluate(() => {
      const start = document.querySelector('#start').getBoundingClientRect();
      const header = document.querySelector('.site-header').getBoundingClientRect();
      window.scrollTo({ top: Math.floor(start.top - header.bottom - 8), behavior: 'instant' });
    });
    const before = await view(page);
    expect(before.scroll).toBeGreaterThan(0);
    expect(before.area.full).toBe(false);
    await tap(page, before.cta, false);
    const first = await view(page);
    expect(first.area.full && first.timer.full && first.items.every(item => item.full)).toBe(true);
    expect(first.timer.text).toBe('20 giây');
    await tap(page, first.tools[2], false);
    const fullscreen = page.locator('.game-fullscreen');
    await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
    for (let k = 0; k < 10; k++) {
      const stage = await view(page);
      if (k === 9) {
        expect(stage.items).toHaveLength(6);
        expect(new Set(stage.items.map(item => item.text)).size).toBeGreaterThan(1);
        expect(stage.items.filter(item => !item.full || !item.hit || !item.labelInside)).toEqual([]);
      }
      await tap(page, stage.choices[rightAnswer(stage)], false);
      await page.clock.runFor(1300);
    }
    const end = await view(page);
    expect(end.phase).toBe('finished');
    expect(end.best).toBe('100');
    expect(end.cta.full && end.cta.hit).toBe(true);
    await expect(page.locator('#start')).toBeFocused();
    await page.evaluate(() => document.exitFullscreen());
    await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
    await page.clock.runFor(32);
    await expect.poll(async () => {
      const s = await view(page);
      return s.cta.full && s.cta.hit && s.area.full && s.overlayScroll === 0;
    }).toBe(true);
    await tap(page, (await view(page)).cta, false);
    const reset = await view(page);
    expect([reset.round, reset.score, reset.best, reset.timer.text]).toEqual(['1/10', '0', '100', '20 giây']);
  });
}
