const { expect, test } = require('@playwright/test');

const sizes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];
const bestKey = 'tobirift:nho-so:best';

async function openGame(browser, baseURL, width, height, colorScheme, { wallClock = false } = {}) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme,
    isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(useDistinctDigits => {
    let i = 0;
    const values = [.35, .76, .46];
    Math.random = () => useDistinctDigits ? values[i++ % values.length] : 0;
  }, wallClock);
  await page.goto('/games/nho-so.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  if (!wallClock) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
  return { page, context, touch, errors };
}

async function snapshot(page) {
  return page.evaluate(() => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    function get(el) {
      const r = el.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height,
        full: r.y >= header - .25 && r.bottom <= innerHeight + .25 && r.left >= -.25 && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
        text: el.textContent.trim(),
      };
    }
    const one = sel => get(document.querySelector(sel));
    const all = sel => Array.from(document.querySelectorAll(sel), get);
    const keypad = document.querySelector('.nho-so-keypad');
    const overlay = document.querySelector('#game-overlay');
    const digits = one('#digits');
    return {
      phase: !overlay.hidden ? (document.querySelector('#start').textContent.trim() === 'Chơi lại' ? 'finished' : 'ready')
        : (!keypad.disabled ? 'input' : (digits.text ? 'watch' : 'between')),
      viewport: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      board: one('.nho-so-area'), start: one('#start'), stats: all('.hud .stat-chip'), tools: all('.game-toolbar > *'),
      guide: one('#game-guide'), status: one('#turn-status'), progress: one('#progress'), digits, links: all('.game-end-links > a'),
      keys: Array.from(keypad.querySelectorAll('button'), el => ({ ...get(el), enabled: !el.matches(':disabled') })),
    };
  });
}

function assertDeck(state, phase, baseline = null, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  if (phase === 'ready' || phase === 'finished') {
    expect(state.start.full && state.start.hit, 'Start or Replay is physically tappable without browser scrolling').toBe(true);
    expect(Math.min(state.start.w, state.start.h)).toBeGreaterThanOrEqual(44);
  }
  expect(state.keys.filter(key => key.full), 'all ten keys physically fit').toHaveLength(10);
  expect(state.board.full).toBe(true);
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.viewport / 2, 0);
  expect(state.overflow).toBe(false);
  expect(state.guide.full && state.status.full && state.progress.full && state.digits.full).toBe(true);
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
  expect(state.keys.map(key => key.text)).toEqual(['1','2','3','4','5','6','7','8','9','0']);
  for (const [index, key] of state.keys.entries()) {
    expect(key.w).toBeCloseTo(state.keys[0].w, 0);
    expect(key.h).toBeCloseTo(state.keys[0].h, 0);
    expect(Math.min(key.w, key.h)).toBeGreaterThanOrEqual(44);
    expect(key.y).toBeCloseTo(state.keys[index < 5 ? 0 : 5].y, 0);
    expect(key.x).toBeCloseTo(state.keys[index % 5].x, 0);
    expect(key.enabled).toBe(phase === 'input');
    if (phase === 'watch' || phase === 'input' || phase === 'between') expect(key.hit).toBe(true);
  }
  expect(state.keys[5].y - state.keys[0].y - state.keys[0].h).toBeGreaterThan(0);
  expect(state.keys[1].x - state.keys[0].x - state.keys[0].w).toBeGreaterThan(0);
  if (phase === 'finished') {
    for (const link of state.links) {
      expect(link.full && link.hit).toBe(true);
      expect(link.h).toBeGreaterThanOrEqual(44);
    }
  }
}

async function raw(page, touch, selector, expectEnabled = true) {
  const point = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)), enabled: !el.closest('[inert], :disabled') };
  });
  expect(point.hit).toBe(true);
  expect(point.enabled).toBe(expectEnabled);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

for (const [w, h, scheme] of sizes) {
  test(`Nhớ số: actual Start, first preview, raw zero, wrong result and Replay fit ${w}×${h}`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await openGame(browser, baseURL, w, h, scheme);
    try {
      const ready = await snapshot(page);
      assertDeck(ready, 'ready');
      await raw(page, touch, '#start');
      const preview = await snapshot(page);
      assertDeck(preview, 'watch', ready);
      expect(preview.status.text).toBe('Ghi nhớ dãy số');
      expect(preview.digits.text).toBe('0 0 0');
      expect(preview.progress.text).toBe('Còn 3 giây');
      await expect(page.locator('[data-game-id="nho-so"]')).toBeFocused();
      await raw(page, touch, '[data-digit="0"]', false);
      await page.keyboard.press('0');
      await page.clock.runFor(2999);
      const finalPreview = await snapshot(page);
      assertDeck(finalPreview, 'watch', ready);
      expect(finalPreview.digits.text).toBe('0 0 0');
      expect(finalPreview.progress.text).toBe('Còn 1 giây');
      await expect(page.locator('#score')).toHaveText('0');
      await page.clock.runFor(1);
      const firstInput = await snapshot(page);
      assertDeck(firstInput, 'input', ready);
      expect(firstInput.digits.text).toBe('');
      expect(firstInput.progress.text).toBe('Đã nhập 0 / 3 chữ số');

      await raw(page, touch, '[data-digit="0"]');
      await expect(page.locator('#progress')).toHaveText('Đã nhập 1 / 3 chữ số');
      await expect(page.locator('#digits')).toBeEmpty();
      await page.keyboard.down('0');
      await page.keyboard.down('0');
      await expect(page.locator('#progress')).toHaveText('Đã nhập 2 / 3 chữ số');
      await page.keyboard.up('0');
      await tabTo(page, '[data-digit="0"]');
      // Let Chromium release the preceding tap's :active state before native Space activation.
      await expect(page.locator('[data-digit="0"]:active')).toHaveCount(0);
      await page.keyboard.down('Space');
      await page.keyboard.down('Space');
      await expect(page.locator('#progress')).toHaveText('Đã nhập 2 / 3 chữ số');
      // Space still uses the native single keyup click and earns the record.
      await page.keyboard.up('Space');
      assertDeck(await snapshot(page), 'between', ready);
      await expect(page.locator('#score')).toHaveText('1');
      await expect(page.locator('#best')).toHaveText('1');
      await page.clock.runFor(499);
      await expect(page.locator('#digits')).toBeEmpty();
      await page.clock.runFor(1);
      await expect(page.locator('#digits')).toHaveText('0 0 0 0');
      await expect(page.locator('#progress')).toHaveText('Còn 4 giây');
      await page.clock.runFor(3999);
      await expect(page.locator('#digits')).toHaveText('0 0 0 0');
      await page.clock.runFor(1);
      await expect(page.locator('#digits')).toBeEmpty();
      await page.clock.fastForward(20_000);
      assertDeck(await snapshot(page), 'input', ready);
      await expect(page.locator('#progress')).toHaveText('Đã nhập 0 / 4 chữ số');

      await raw(page, touch, '[data-digit="9"]');
      assertDeck(await snapshot(page), 'finished', ready);
      await expect(page.locator('#game-status')).toHaveText('Sai chữ số rồi!');
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.locator('#best')).toHaveText('1');
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('1');
      await raw(page, touch, '#start');
      assertDeck(await snapshot(page), 'watch', ready);
      await expect(page.locator('#round')).toHaveText('1');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('1');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Nhớ số: first preview and a real wrong result both recover after native fullscreen at 640×360', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'light');
  async function exitFullscreen() {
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
    assertDeck(await snapshot(page), 'watch', null, false);
    await page.clock.runFor(1000);
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    assertDeck(await snapshot(page), 'watch', null, false);
    await exitFullscreen();
    assertDeck(await snapshot(page), 'watch', null, false);
    await page.clock.runFor(1982);
    await expect(page.locator('#digits')).toHaveText('0 0 0');
    await page.clock.runFor(1);
    await expect(page.locator('#digits')).toBeEmpty();
    assertDeck(await snapshot(page), 'input', null, false);
    for (let i = 0; i < 3; i++) await raw(page, touch, '[data-digit="0"]');
    await expect(page.locator('#best')).toHaveText('1');

    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(4500);
    await raw(page, touch, '[data-digit="9"]');
    assertDeck(await snapshot(page), 'finished', null, false);
    await expect(page.locator('#start')).toBeFocused();
    await exitFullscreen();
    assertDeck(await snapshot(page), 'finished', null, false);
    await expect(page.locator('#start')).toBeFocused();
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('1');
    await page.evaluate(() => scrollTo({ top: 100, behavior: 'instant' }));
    await raw(page, touch, '#start');
    assertDeck(await snapshot(page), 'watch', null, false);
    await expect(page.locator('#round')).toHaveText('1');
    await expect(page.locator('#best')).toHaveText('1');
  } finally {
    await context.close();
  }
});

test('Nhớ số: a real 20-digit round wraps at spaces without moving the keypad, then clears at its real deadline', async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const { page, context, touch } = await openGame(browser, baseURL, 320, 700, 'light');
  try {
    await raw(page, touch, '#start');
    const initial = await snapshot(page);
    for (let length = 3; length < 20; length++) {
      await page.clock.runFor(length * 1000);
      for (let i = 0; i < length; i++) await page.keyboard.press('0');
      await expect(page.locator('#score')).toHaveText(String(length - 2));
      await page.clock.runFor(500);
    }
    const long = await snapshot(page);
    assertDeck(long, 'watch', initial);
    expect(long.digits.text).toBe(Array(20).fill('0').join(' '));
    expect(long.progress.text).toBe('Còn 20 giây');
    const geometry = await page.locator('#digits').evaluate(el => {
      const box = el.getBoundingClientRect();
      const glyphs = Array.from(el.textContent).flatMap((c, i) => {
        if (c === ' ') return [];
        const range = document.createRange();
        range.setStart(el.firstChild, i);
        range.setEnd(el.firstChild, i + 1);
        const { left, top, right, bottom } = range.getBoundingClientRect();
        return [{ top, full: left >= box.left - .5 && top >= box.top - .5 && right <= box.right + .5 && bottom <= box.bottom + .5 }];
      });
      return { fullyVisible: glyphs.filter(glyph => glyph.full).length, lines: new Set(glyphs.map(glyph => glyph.top)).size };
    });
    expect(geometry).toEqual({ fullyVisible: 20, lines: 2 });
    await page.clock.runFor(19_999);
    await expect(page.locator('#digits')).toHaveText(Array(20).fill('0').join(' '));
    await page.clock.runFor(1);
    assertDeck(await snapshot(page), 'input', initial);
    await expect(page.locator('#digits')).toBeEmpty();
    await expect(page.locator('#progress')).toHaveText('Đã nhập 0 / 20 chữ số');
  } finally {
    await context.close();
  }
});


async function tabTo(page, selector, reverse = false) {
  const target = page.locator(selector);
  for (let i = 0; i < 20 && !await target.evaluate(el => el === document.activeElement); i++) {
    await page.keyboard.press(reverse ? 'Shift+Tab' : 'Tab');
  }
  await expect(target).toBeFocused();
}

for (const [width, height, theme] of [[390, 844, 'light'], [640, 360, 'dark'], [1067, 815, 'light']]) {
  for (const shift of [false, true]) {
    test(`Nhớ số: held ${shift ? 'Shift+' : ''}Enter never repeats a digit or jumps past a result at ${width}×${height}`, async ({ browser, baseURL }) => {
      const { page, context, errors } = await openGame(browser, baseURL, width, height, theme, { wallClock: true });
      try {
        await page.evaluate(() => {
          window.enterEvents = [];
          for (const type of ['keydown', 'click']) window.addEventListener(type, event => {
            if (!event.isTrusted || (type === 'keydown' && event.key !== 'Enter')) return;
            const { target } = event;
            window.enterEvents.push({
              type, target: target.id || target.dataset.digit || (target.dataset.gameRestart ? 'toolbar-replay' : 'board'),
              repeat: !!event.repeat, shift: event.shiftKey, canceled: event.defaultPrevented,
              at: performance.now(),
            });
          });
        });
        const events = () => page.evaluate(() => window.enterEvents);
        const key = digit => `[data-digit="${digit}"]`;
        const root = page.locator('[data-game-id="nho-so"]');
        const start = page.locator('#start');
        const progress = page.locator('#progress');

        await tabTo(page, '#start');
        if (shift) await page.keyboard.down('Shift');
        await page.keyboard.down('Enter');
        await expect(root).toBeFocused();
        await expect(progress).toHaveText('Còn 3 giây');
        const [first, second, third] = (await page.locator('#digits').textContent()).trim().split(/\s+/);
        expect(new Set([first, second, third]).size).toBe(3);
        // Keep the key physically down through the original real-clock preview.
        await page.keyboard.down('Enter');
        await expect(progress).toHaveText('Đã nhập 0 / 3 chữ số', { timeout: 5000 });
        const previewedAt = await page.evaluate(() => performance.now());
        const openedAt = (await events()).find(event => event.type === 'click' && event.target === 'start').at;
        expect(previewedAt - openedAt).toBeGreaterThanOrEqual(2900);

        // Shift is released for forward Tab; Enter is still physically held.
        if (shift) await page.keyboard.up('Shift');
        await tabTo(page, key(first));
        if (shift) await page.keyboard.down('Shift');
        await page.keyboard.down('Enter');
        await page.keyboard.up('Enter');
        await expect(progress).toHaveText('Đã nhập 0 / 3 chữ số');

        // One fresh activation enters one digit; even several native repeats
        // must not submit the now-wrong digit or fire the result button.
        await page.keyboard.down('Enter');
        await expect(progress).toHaveText('Đã nhập 1 / 3 chữ số');
        await page.keyboard.down('Enter');
        await page.keyboard.down('Enter');
        await expect(progress).toHaveText('Đã nhập 1 / 3 chữ số');
        await expect(page.locator(key(first))).toBeFocused();
        await page.keyboard.up('Enter');

        // A deliberate new key press on that same digit still loses normally.
        await page.keyboard.down('Enter');
        await expect(page.locator('#game-status')).toHaveText('Sai chữ số rồi!');
        await expect(start).toBeFocused();
        await page.keyboard.down('Enter');
        await page.keyboard.down('Enter');
        await expect(start).toBeVisible();
        await expect(start).toHaveText('Chơi lại');
        await expect(page.locator('#score')).toHaveText('0');
        expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBeNull();
        if (shift) await page.keyboard.up('Shift');
        const toolbarReplay = '[data-game-restart="start"]';
        await tabTo(page, toolbarReplay);
        if (shift) await page.keyboard.down('Shift');
        await page.keyboard.down('Enter');
        await expect(start).toBeVisible();
        await page.keyboard.up('Enter');

        if (shift) await page.keyboard.up('Shift');
        await tabTo(page, '#start', true);
        await page.keyboard.press(shift ? 'Shift+Enter' : 'Enter');
        await expect(progress).toHaveText('Còn 3 giây');
        await expect(root).toBeFocused();
        const observed = await events();
        expect(observed.filter(event => event.type === 'click').map(event => event.target)).toEqual(['start', first, first, 'start']);
        const repeated = observed.filter(event => event.repeat);
        expect(repeated.map(event => [event.target, event.shift, event.canceled])).toEqual([
          ['board', shift, false], [first, shift, true], [first, shift, true], [first, shift, true],
          ['start', shift, true], ['start', shift, true], ['toolbar-replay', shift, true],
        ]);
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    });
  }
}
