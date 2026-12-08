const { expect, test } = require('@playwright/test');

const sizes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];
const bestKey = 'tobirift:simon:best-round';

async function openGame(browser, baseURL, width, height, colorScheme, draws = [.9, .3]) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme,
    isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(draws => {
    let i = 0;
    Math.random = () => draws[i++] ?? .6;
  }, draws);
  await page.goto('/games/simon.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { page, context, touch, errors };
}

async function snapshot(page) {
  return page.evaluate(() => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    function get(el) {
      const r = el.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height,
        full: r.y >= header - .25 && r.bottom <= innerHeight + .25 && r.left >= -.25
          && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      };
    }
    const one = sel => get(document.querySelector(sel));
    const all = sel => Array.from(document.querySelectorAll(sel), get);
    const board = document.querySelector('.simon-board');
    const text = document.querySelector('#turn-status').textContent.trim();
    return {
      phase: board.inert ? (document.querySelector('#start').textContent.trim() === 'Chơi lại' ? 'finished' : 'ready')
        : (board.querySelector('[aria-disabled="false"]') ? 'input' : 'observe'),
      viewport: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      board: get(board), start: one('#start'),
      stats: all('.hud .stat-chip'), tools: all('.game-toolbar > *'),
      guide: one('#game-guide'), status: { ...one('#turn-status'), text }, links: all('.game-end-links > a'),
      pads: Array.from(board.querySelectorAll('button'), el => {
        const cue = getComputedStyle(el, '::after');
        const padStyle = getComputedStyle(el);
        return {
          ...get(el), label: el.getAttribute('aria-label'), color: el.dataset.color, lit: el.classList.contains('is-lit'),
          disabled: el.getAttribute('aria-disabled') === 'true', bg: padStyle.backgroundColor,
          focus: padStyle.outlineStyle,
          cue: {
            content: cue.content, border: cue.borderTopStyle, width: parseFloat(cue.borderTopWidth),
            color: cue.borderTopColor, inset: parseFloat(cue.top),
            animation: cue.animationName, pointer: cue.pointerEvents,
          },
        };
      }),
    };
  });
}

function assertDeck(state, phase, baseline = null, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  if (phase === 'ready' || phase === 'finished') {
    expect(state.start.full && state.start.hit, 'Start or Replay is fully visible and physically tappable').toBe(true);
    expect(Math.min(state.start.w, state.start.h)).toBeGreaterThanOrEqual(44);
  } else {
    expect(state.pads.filter(pad => pad.full && pad.hit), 'all four signals and inputs fit at once').toHaveLength(4);
  }
  expect(state.board.full).toBe(true);
  expect(state.board.w).toBeCloseTo(state.board.h, 1);
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.viewport / 2, 0);
  expect(state.overflow).toBe(false);
  expect(state.guide.full && state.status.full).toBe(true);
  expect(state.status.text.length).toBeGreaterThan(0);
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
    expect(tool.h).toBeCloseTo(state.tools[0].h, 0);
    expect(Math.min(tool.w, tool.h)).toBeGreaterThanOrEqual(44);
  }
  for (const pad of state.pads) {
    expect(pad.full).toBe(true);
    expect(Math.min(pad.w, pad.h)).toBeGreaterThanOrEqual(44);
    expect(pad.w).toBeCloseTo(pad.h, 1);
    expect(pad.w).toBeCloseTo(state.pads[0].w, 1);
  }
  if (phase === 'finished') {
    for (const link of state.links) {
      expect(link.full && link.hit).toBe(true);
      expect(link.h).toBeGreaterThanOrEqual(44);
    }
  }
}

function contrast(a, b) {
  const luminance = color => {
    const channels = color.match(/\d+/g).slice(0, 3).map(v => {
      const s = Number(v) / 255;
      return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
    });
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  };
  const l1 = luminance(a), l2 = luminance(b);
  return (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
}

function assertLit(state, index) {
  expect(state.pads.map(pad => pad.lit)).toEqual([0, 1, 2, 3].map(i => i === index));
  for (const [i, pad] of state.pads.entries()) {
    if (i !== index) expect(pad.cue.content).toBe('none');
    else {
      expect(pad.cue).toMatchObject({ content: '""', border: 'double', animation: 'none', pointer: 'none' });
      expect(pad.cue.width).toBeGreaterThanOrEqual(3);
      expect(pad.cue.inset).toBeGreaterThanOrEqual(4);
      expect(contrast(pad.bg, pad.cue.color)).toBeGreaterThan(4.5);
    }
  }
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

for (const [w, h, scheme] of sizes) {
  test(`Simon: whole board, gated observation, real response and replay at ${w}×${h}`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await openGame(browser, baseURL, w, h, scheme);
    try {
      const ready = await snapshot(page);
      assertDeck(ready, 'ready');
      await raw(page, touch, '#start');
      assertDeck(await snapshot(page), 'observe', ready);
      await expect(page.locator('[data-game-id="simon"]')).toBeFocused();
      await raw(page, touch, '.simon-pad', 3);
      await page.clock.runFor(549);
      expect((await snapshot(page)).pads.every(pad => !pad.lit && pad.disabled)).toBe(true);
      await page.clock.runFor(21);
      const first = await snapshot(page);
      assertDeck(first, 'observe', ready);
      expect(first.status.text).toContain('Quan sát');
      assertLit(first, 3);
      await page.keyboard.press('4'); // The visually correct response is still too early.
      await expect(page.locator('#best-round')).toHaveText('0');
      await page.clock.runFor(419);
      assertLit(await snapshot(page), 3);
      await page.clock.runFor(1);
      expect((await snapshot(page)).pads.every(pad => !pad.lit && pad.disabled)).toBe(true);
      await page.clock.runFor(149);
      assertDeck(await snapshot(page), 'observe', ready);
      await page.clock.runFor(1);
      const input = await snapshot(page);
      assertDeck(input, 'input', ready);
      expect(input.status.text).toBe('Đến lượt bạn.');
      expect(input.pads.every(pad => !pad.disabled && !pad.lit)).toBe(true);
      await raw(page, touch, '.simon-pad', 3);
      await expect(page.locator('#best-round')).toHaveText('1');
      await page.clock.runFor(399);
      await expect(page.locator('#round')).toHaveText('1');
      await page.clock.runFor(1);
      await expect(page.locator('#round')).toHaveText('2');
      await page.clock.runFor(550);
      assertLit(await snapshot(page), 3);
      await page.clock.runFor(575);
      assertLit(await snapshot(page), 1);
      await page.clock.runFor(575);
      assertDeck(await snapshot(page), 'input', ready);

      await page.keyboard.press('4'); // First item in round 2, this time by digit.
      await page.keyboard.press('ArrowLeft'); // Deliberately wrong (next pad is red).
      await page.clock.runFor(180);
      assertDeck(await snapshot(page), 'finished', ready);
      await expect(page.locator('#game-status')).toContainText('1 vòng');
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.locator('#best-round')).toHaveText('1');
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('1');
      await raw(page, touch, '#start');
      assertDeck(await snapshot(page), 'observe', ready);
      await expect(page.locator('#round')).toHaveText('1');
      await expect(page.locator('#best-round')).toHaveText('1');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Simon: all four colors get the same high-contrast shape, never a pulse or the outer focus outline', async ({ browser, baseURL }) => {
  const colors = ['green', 'red', 'yellow', 'blue'];
  for (const [index, value] of [.1, .3, .6, .9].entries()) {
    const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'dark', [value]);
    try {
      const ready = await snapshot(page);
      expect(ready.pads.map(pad => pad.color)).toEqual(colors);
      expect(ready.pads.every(pad => pad.cue.content === 'none')).toBe(true);
      await raw(page, touch, '#start');
      await page.clock.runFor(570);
      const showing = await snapshot(page);
      assertLit(showing, index);
      expect(showing.pads[index].focus).toBe('none');
      await page.clock.runFor(570);
      await page.keyboard.press('Tab');
      const focused = await snapshot(page);
      expect(focused.pads[0].focus).toBe('solid');
      expect(focused.pads[0].cue.content).toBe('none');
    } finally {
      await context.close();
    }
  }
});

test('Simon: native fullscreen restores observation and wrong-turn Replay after starting from a scrolled page', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'light');
  async function exit() {
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
    });
    await page.clock.runFor(17);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
  }
  try {
    await page.evaluate(() => scrollTo({ top: 100, behavior: 'instant' }));
    const clipped = await snapshot(page);
    expect(clipped.scroll).toBe(100);
    expect(clipped.board.full).toBe(false);
    await raw(page, touch, '#start');
    assertDeck(await snapshot(page), 'observe', null, false);
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(570);
    const showing = await snapshot(page);
    assertDeck(showing, 'observe', null, false);
    assertLit(showing, 3);
    await exit();
    const restored = await snapshot(page);
    assertDeck(restored, 'observe', null, false);
    assertLit(restored, 3);
    await page.clock.runFor(553);
    assertDeck(await snapshot(page), 'input', null, false);
    await raw(page, touch, '.simon-pad', 3);
    await expect(page.locator('#best-round')).toHaveText('1');

    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(2100);
    assertDeck(await snapshot(page), 'input', null, false);
    await raw(page, touch, '.simon-pad', 0);
    await page.clock.runFor(180);
    assertDeck(await snapshot(page), 'finished', null, false);
    await expect(page.locator('#start')).toBeFocused();
    await exit();
    assertDeck(await snapshot(page), 'finished', null, false);
    await expect(page.locator('#start')).toBeFocused();

    await page.evaluate(() => scrollTo({ top: 100, behavior: 'instant' }));
    await raw(page, touch, '#start');
    assertDeck(await snapshot(page), 'observe', null, false);
    await expect(page.locator('#round')).toHaveText('1');
    await expect(page.locator('#best-round')).toHaveText('1');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('1');
  } finally {
    await context.close();
  }
});
