const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const record = 'tobirift:noi-ong:best';
const now = Date.parse('2026-01-01T00:00:00Z');
const tile = index => `#board button:nth-child(${index + 1})`;
const phase = '.noi-ong-deck';
const route = [0, 0, 0, 1, 2, 3, 4, 9, 14, 19, 24];
const directions = ['trên', 'phải', 'dưới', 'trái'];

async function open(browser, baseURL, [width, height], theme) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce',
    isMobile: touch, hasTouch: touch, serviceWorkers: 'block',
  });
  await context.addInitScript(key => {
    // A monotonic route (right × 4, down × 4), with no branches and fixed quarter-turns.
    Math.random = () => .99999;
    if (!localStorage.getItem(key)) localStorage.setItem(key, '780');
  }, record);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.url().startsWith(baseURL) && response.status() >= 400) errors.push(response.url()); });
  page.on('requestfailed', request => { if (request.url().startsWith(baseURL)) errors.push(request.url()); });
  await page.goto('/games/noi-ong.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  return { page, context, touch, errors };
}

async function measure(page) {
  return page.evaluate(() => {
    const sticky = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const box = el => {
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const range = document.createRange();
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      return {
        x, y, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, text: el.textContent.trim(),
        fit: r.width > 0 && r.height > 0 && r.left >= -.25 && r.right <= innerWidth + .25 && r.top >= sticky - .25 && r.bottom <= innerHeight + .25,
        textFit: !t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit: [[x, y], [x, r.top + 2], [x, r.bottom - 2], [r.left + 2, y], [r.right - 2, y]]
          .every(([hitX, hitY]) => el.contains(document.elementFromPoint(hitX, hitY))),
      };
    };
    const one = s => box(document.querySelector(s));
    const all = s => [...document.querySelectorAll(s)].map(box);
    return {
      phase: document.querySelector('.noi-ong-deck').dataset.phase, vw: innerWidth, scroll: scrollY,
      gameScroll: document.querySelector('.noi-ong-game').scrollTop, overflow: document.documentElement.scrollWidth > innerWidth,
      deck: one('.noi-ong-deck'), board: one('#board'), frame: one('.noi-ong-grid-frame'), timer: one('#time'),
      tiles: all('.noi-ong-tile'), markers: all('.noi-ong-marker'), hud: all('.stat-chip'), tools: all('.game-toolbar > *').filter(x => x.w),
      guide: one('summary'), legend: one('.noi-ong-legend'), panel: one('.noi-ong-panel'), status: one('#round-status'),
      start: one('#start'), replay: one('#restart'), result: one('#game-status'), summary: one('#game-summary'), links: all('.game-end-links > a'),
    };
  });
}

function fits(item, text = true) {
  expect(item.fit && (!text || item.textFit), JSON.stringify(item)).toBe(true);
}
function target(item, text = true) {
  fits(item, text);
  expect(item.hit, JSON.stringify(item)).toBe(true);
  expect(Math.min(item.w, item.h)).toBeGreaterThanOrEqual(44);
}
function fit(s, state) {
  expect(s.phase).toBe(state);
  expect(s.scroll).toBe(0);
  expect(s.gameScroll).toBe(0);
  expect(s.overflow).toBe(false);
  expect(s.board.w).toBeCloseTo(s.board.h, 1);
  expect(s.board.x).toBeCloseTo(s.vw / 2, 1);
  if (s.vw === 640 || s.vw === 844) {
    expect(s.board.w).toBeGreaterThanOrEqual(234);
    expect(s.board.w).toBeLessThanOrEqual(266);
  }
  if (s.vw >= 896) expect(s.board.w).toBeGreaterThanOrEqual(500);
  [s.deck, s.board, s.frame, s.panel].forEach(x => fits(x, false));
  [...s.hud, s.timer, s.legend, ...s.markers].forEach(x => fits(x));
  [s.guide, ...s.tools].forEach(x => target(x));
  expect(s.panel.l >= s.frame.r || s.panel.t >= s.frame.b).toBe(true);
  expect(s.tiles).toHaveLength(25);
  for (const t of s.tiles) {
    fits(t, false);
    expect(t.w).toBeCloseTo(t.h, 1);
    expect(t.w).toBeCloseTo(s.tiles[0].w, 1);
    expect(Math.min(t.w, t.h)).toBeGreaterThanOrEqual(44);
    if (state === 'playing') target(t, false);
  }
  expect(s.markers.map(m => m.text)).toEqual(['↓ Nguồn', '◎ Đích']);
  expect(s.markers[0].x).toBeCloseTo(s.tiles[0].x, 1);
  expect(s.markers[1].x).toBeCloseTo(s.tiles[24].x, 1);
  expect(s.markers[0].b).toBeLessThan(s.tiles[0].t);
  expect(s.markers[1].t).toBeGreaterThan(s.tiles[24].b);
  if (state === 'ready') target(s.start);
  if (state === 'playing') fits(s.status);
  if (state === 'finished') {
    target(s.replay);
    [s.result, s.summary].forEach(x => fits(x));
    s.links.forEach(x => target(x));
  }
}

async function raw(page, touch, selector) {
  const result = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert],:disabled,[aria-disabled="true"]') };
  });
  expect(result.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(result.x, result.y);
  else await page.mouse.click(result.x, result.y);
}

function ports(label) {
  return label.split(', mở ')[1].split(', có nước')[0].split(', ');
}
async function expectRotate(page, index, action) {
  const button = page.locator(tile(index));
  const before = ports(await button.getAttribute('aria-label'));
  await action();
  const after = ports(await button.getAttribute('aria-label'));
  expect(after).toEqual(directions.filter((_, side) => before.includes(directions[(side + 3) % 4])));
}

async function solve(page, touch) {
  for (const index of route) await raw(page, touch, tile(index));
  await expect(page.locator('#game-status')).toHaveText('Bạn đã nối ống thành công!');
  await expect(page.locator(tile(24))).toHaveAccessibleName(/Đích, hàng 5, cột 5.*có nước/);
  await expect(page.locator('#board .is-wet')).toHaveCount(9);
}

for (const size of sizes) for (const theme of ['light', 'dark']) {
  test(`Nối ống 25 physical targets, exact 90° turns and full replay at ${size.join('×')} (${theme})`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await open(browser, baseURL, size, theme);
    try {
      fit(await measure(page), 'ready');
      await raw(page, touch, '#start');
      const first = await measure(page);
      fit(first, 'playing');
      await expect(page.locator(tile(0))).toBeFocused();
      await expect(page.locator('#time')).toHaveText('60 giây');
      await expect(page.locator('#time')).toHaveAttribute('aria-live', 'off');
      await expect(page.locator('#best')).toHaveText('780');
      await expect(page.locator('#board button[tabindex="0"]')).toHaveCount(1);
      for (const marker of await page.locator('.noi-ong-marker').all()) await expect(marker).toHaveCSS('pointer-events', 'none');
      const initial = await page.locator('#board button').evaluateAll(buttons => buttons.map(b => b.getAttribute('aria-label')));
      if (!touch) {
        const color = await page.locator(tile(10)).evaluate(el => getComputedStyle(el).backgroundColor);
        await page.mouse.move(first.tiles[10].x, first.tiles[10].y);
        expect(await page.locator(tile(10)).evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(color);
      }
      await expectRotate(page, 10, () => raw(page, touch, tile(10)));
      await expect(page.locator(tile(10))).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowRight');
      await expect(page.locator(tile(16))).toBeFocused();
      await expect(page.locator(tile(16))).toHaveCSS('outline-style', 'solid');
      await expect(page.locator(tile(16))).toHaveCSS('outline-width', '3px');
      await expectRotate(page, 16, () => page.keyboard.press('Space'));
      await expectRotate(page, 16, () => page.keyboard.press('Enter'));
      await page.clock.runFor(999);
      await expect(page.locator('#time')).toHaveText('60 giây');
      await page.clock.runFor(1);
      await expect(page.locator('#time')).toHaveText('59 giây');
      await page.clock.runFor(3500);
      await solve(page, touch);
      const result = await measure(page);
      fit(result, 'finished');
      for (const prop of ['x', 'y', 'w', 'h']) expect(result.board[prop]).toBeCloseTo(first.board[prop], 1);
      expect(await page.locator(tile(0)).evaluate(el => getComputedStyle(el, '::after').content)).not.toBe('none');
      await expect(page.locator('#score')).toHaveText('960');
      await expect(page.locator('#best')).toHaveText('960');
      await expect(page.locator('#game-summary')).toHaveText('Bạn ghi được 960 điểm.');
      await expect(page.locator('#restart')).toBeFocused();
      await expect(page.locator('.noi-ong-deck').getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
      await raw(page, touch, '#restart');
      fit(await measure(page), 'playing');
      await expect(page.locator(tile(0))).toBeFocused();
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#time')).toHaveText('60 giây');
      await expect(page.locator('#best')).toHaveText('960');
      expect(await page.evaluate(key => localStorage.getItem(key), record)).toBe('960');
      const newBoard = await page.locator('#board button').evaluateAll(buttons => buttons.map(b => b.getAttribute('aria-label')));
      expect(newBoard).not.toEqual(initial);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('true 59999/60000ms timeout preserves a related link reached with Tab', async ({ browser, baseURL }) => {
  const { page, context, touch } = await open(browser, baseURL, [640, 360], 'dark');
  try {
    await raw(page, touch, '#start');
    const related = page.locator('.game-related a').first();
    for (let i = 0; i < 12 && !(await related.evaluate(el => document.activeElement === el)); i++) await page.keyboard.press('Tab');
    await expect(related).toBeFocused();
    const scroll = await page.evaluate(() => scrollY);
    expect(scroll).toBeGreaterThan(0);
    await page.clock.runFor(59999);
    await expect(page.locator('#time')).toHaveText('1 giây');
    await expect(page.locator(phase)).toHaveAttribute('data-phase', 'playing');
    await page.clock.runFor(1);
    await expect(page.locator('#time')).toHaveText('0 giây');
    await expect(page.locator(phase)).toHaveAttribute('data-phase', 'finished');
    await expect(page.locator('#round-status')).toHaveText('Hết giờ! Nước chưa đến đích.');
    await expect(page.locator('#best')).toHaveText('780');
    await expect(related).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
    await page.evaluate(() => window.scrollTo(0, 0));
    fit(await measure(page), 'finished');
    await raw(page, touch, '#restart');
    fit(await measure(page), 'playing');
  } finally { await context.close(); }
});

test('a move at 59999ms can still finish and retains original scoring', async ({ browser, baseURL }) => {
  const { page, context, touch } = await open(browser, baseURL, [320, 700], 'light');
  try {
    await raw(page, touch, '#start');
    await raw(page, touch, '.noi-ong-guide summary');
    await expect(page.locator('#game-hint')).toBeVisible();
    await raw(page, touch, '.noi-ong-guide summary');
    await expect(page.locator('#game-hint')).toBeHidden();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    for (const index of route.slice(0, -1)) await raw(page, touch, tile(index));
    await page.clock.runFor(59999);
    await raw(page, touch, tile(24));
    await expect(page.locator('#score')).toHaveText('410');
    await expect(page.locator('#best')).toHaveText('780');
    await expect(page.locator('#restart')).toBeFocused();
    await page.clock.runFor(1);
    await expect(page.locator('#game-status')).toHaveText('Bạn đã nối ống thành công!');
    fit(await measure(page), 'finished');
  } finally { await context.close(); }
});

test('native fullscreen preserves selection on exit/resize and keeps an in-board timeout replay available', async ({ browser, baseURL }) => {
  const { page, context, touch } = await open(browser, baseURL, [640, 360], 'light');
  try {
    await raw(page, touch, '#start');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator(tile(6))).toBeFocused();
    const state = await page.locator(tile(6)).getAttribute('aria-label');
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    fit(await measure(page), 'playing');
    await expect(page.locator(tile(6))).toHaveAttribute('tabindex', '0');
    await page.evaluate(async () => { await document.exitFullscreen(); });
    await page.clock.runFor(32);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
    fit(await measure(page), 'playing');
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(tile(6))).toHaveAttribute('aria-label', state);
    await expect(page.locator(tile(6))).toHaveAttribute('tabindex', '0');
    await raw(page, touch, tile(6));
    await page.clock.runFor(60000);
    await expect(page.locator('#restart')).toBeFocused();
    fit(await measure(page), 'finished');
    await page.evaluate(async () => { await document.exitFullscreen(); });
    await page.clock.runFor(32);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
    fit(await measure(page), 'finished');
    await raw(page, touch, '#restart');
    fit(await measure(page), 'playing');
  } finally { await context.close(); }
});
