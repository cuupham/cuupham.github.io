const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const game = '/games/co-caro.html';
const center = 112;
const cell = index => `[data-index="${index}"]`;
const scroller = '.co-caro-board-scroll';
const roving = '.co-caro-cell[tabindex="0"]';
const statsKey = 'tobirift-co-caro-stats';
const touchControls = [
  '#undo', '#board-center', '[data-difficulty="easy"]', '[data-difficulty="medium"]',
  '#new-game', '.game-toolbar-library', '#sound-toggle', '.game-fullscreen',
];
const visible = [scroller, '#game-title', '#turn', '.hud', '#wins', '#losses', '#draws', '#best-streak', '#co-caro-pan-hint'];

async function clock(page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

async function ready(page) {
  await expect(page.locator('.co-caro-cell')).toHaveCount(225);
  await expect(page.locator(roving)).toHaveCount(1);
  await expect(page.locator(roving)).toHaveAttribute('data-index', String(center));
  await page.evaluate(() => document.fonts.ready);
}

async function open(page) {
  await clock(page);
  await page.goto(game);
  await ready(page);
}

async function evidence(page, slug, data) {
  if (!process.env.TOBI_CARO_EVIDENCE) return;
  const directory = process.env.TOBI_CARO_EVIDENCE;
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, `${slug}.json`), JSON.stringify(data, null, 2));
  await page.screenshot({ path: path.join(directory, `${slug}.png`) });
}

async function snapshot(page, extra = []) {
  return page.evaluate(({ visible, touchControls, extra, scroller, roving }) => {
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const isFullscreen = document.fullscreenElement !== null;
    const board = document.querySelector(scroller);
    const box = board.getBoundingClientRect();
    const rect = element => element.getBoundingClientRect().toJSON();
    const hits = (element, box = rect(element)) => {
      const x = box.left + box.width / 2, y = box.top + box.height / 2;
      return [[x, y], [box.left + 2, y], [box.right - 2, y], [x, box.top + 2], [x, box.bottom - 2]]
        .every(([xx, yy]) => element.contains(document.elementFromPoint(xx, yy)));
    };
    const cells = [...document.querySelectorAll('.co-caro-cell')];
    const whollyVisible = cells.filter(el => {
      const r = rect(el);
      return r.left >= box.left && r.right <= box.left + board.clientWidth
        && r.top >= box.top && r.bottom <= box.top + board.clientHeight
        && r.top >= (isFullscreen ? 0 : header.bottom) && r.bottom <= innerHeight && hits(el, r);
    });
    return {
      width: document.documentElement.clientWidth,
      height: window.innerHeight,
      pageScroll: window.scrollY,
      scrollWidth: document.documentElement.scrollWidth,
      headerBottom: isFullscreen ? 0 : header.bottom,
      scroll: {
        x: board.scrollLeft, y: board.scrollTop, w: board.clientWidth, h: board.clientHeight,
        fullW: board.scrollWidth, fullH: board.scrollHeight,
      },
      square: rect(board),
      minimumCell: Math.min(...cells.map(c => Math.min(rect(c).width, rect(c).height))),
      cells: cells.length,
      cellHits: whollyVisible.map(c => Number(c.dataset.index)),
      stoneMap: Object.fromEntries(cells.filter(c => c.dataset.stone).map(c => [c.dataset.index, c.dataset.stone])),
      roving: Number(document.querySelector(roving).dataset.index),
      active: document.activeElement.id || document.activeElement.dataset.index || document.activeElement.className,
      items: Object.fromEntries([...visible, ...touchControls, ...extra].map(selector => {
        const e = document.querySelector(selector);
        return [selector, { ...rect(e), hits: hits(e) }];
      })),
    };
  }, { visible, touchControls, extra, scroller, roving });
}

function expectFold(result, ignored = []) {
  expect(result.pageScroll).toBe(0);
  expect(result.scrollWidth).toBe(result.width);
  for (const [selector, rect] of Object.entries(result.items)) {
    if (ignored.includes(selector)) continue;
    expect(rect.top, selector).toBeGreaterThanOrEqual(result.headerBottom);
    expect(rect.bottom, selector).toBeLessThanOrEqual(result.height + .05);
    expect(rect.left, selector).toBeGreaterThanOrEqual(0);
    expect(rect.right, selector).toBeLessThanOrEqual(result.width);
    if (touchControls.includes(selector) || /^#restart|^\[data-game-next\]/.test(selector)) {
      expect(rect.width, selector).toBeGreaterThanOrEqual(44);
      expect(rect.height, selector).toBeGreaterThanOrEqual(44);
      expect(rect.hits, selector).toBe(true);
    }
  }
}

async function tap(page, selector, touch = true, edge = false) {
  const { x, y, hit } = await page.locator(selector).evaluate((el, edge) => {
    const rect = el.getBoundingClientRect();
    const x = edge ? rect.right - 2 : rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
  }, edge);
  expect(hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

const dimensions = [
  [320, 700, 304, 288], [390, 844, 352, 352], [608, 336, 256, 256],
  [640, 360, 280, 280], [844, 390, 300, 300], [1560, 918, 660, 660],
];

for (const colorScheme of ['light', 'dark']) {
  for (const [width, height, boardW, boardH] of dimensions) {
    test(`Cờ caro still exposes real 44px cells, turn and live controls at ${width}×${height} ${colorScheme}`, async ({ browser }) => {
      const touch = width < 1000;
      const page = await browser.newPage({
        viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme, reducedMotion: 'reduce',
      });
      try {
        await open(page);
        expect(await page.locator('html').getAttribute('data-theme')).toBe(colorScheme);
        const first = await snapshot(page);
        expectFold(first);
        expect(first.cells).toBe(225);
        expect(first.minimumCell).toBeGreaterThanOrEqual(44);
        expect(first.square.width).toBeCloseTo(boardW, 1);
        expect(first.square.height).toBeCloseTo(boardH, 1);
        expect(first.square.left + first.square.width / 2).toBeCloseTo(width / 2, 1);
        expect(first.cellHits).toContain(center);
        expect(first.cellHits.length).toBeGreaterThanOrEqual(touch ? 25 : 225);
        expect(first.scroll.fullW).toBe(660);
        expect(first.scroll.fullH).toBe(660);
        expect(first.items['#new-game'].top).toBeLessThan(first.items['.game-toolbar-library'].top);
        await expect(page.locator('#undo')).toBeDisabled();
        await expect(page.locator('#turn')).toHaveText('Lượt bạn (X).');
        await evidence(page, `ready-${width}-${colorScheme}`, first);

        await tap(page, cell(center), touch, true);
        await expect(page.locator('#turn')).toHaveText('Lượt máy (O).');
        await expect(page.locator('#undo')).toBeEnabled();
        const pending = await snapshot(page);
        expectFold(pending);
        expect(pending.stoneMap).toEqual({ 112: 'X' });
        await page.clock.runFor(119);
        await expect(page.locator('.co-caro-cell[data-stone="O"]')).toHaveCount(0);
        await page.clock.runFor(1);
        await expect(page.locator('#turn')).toHaveText('Lượt bạn (X).');
        const active = await snapshot(page);
        expectFold(active);
        expect(active.square).toEqual(first.square);
        expect(active.scroll).toEqual(pending.scroll);
        expect(active.stoneMap).toEqual({ 112: 'X', 97: 'O' });
        expect(active.cellHits).toContain(97);
        await evidence(page, `moved-${width}-${colorScheme}`, active);

        await tap(page, '#undo', touch, true);
        await expect(page.locator('#undo')).toBeDisabled();
        await expect(page.locator(cell(center))).toBeFocused();
        expect((await snapshot(page)).stoneMap).toEqual({});
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      } finally {
        await page.close();
      }
    });
  }
}

async function nativePan(page, session, axis, direction) {
  const board = await page.locator(scroller).boundingBox();
  const startX = axis === 'x' ? (direction > 0 ? board.x + board.width - 22 : board.x + 22) : board.x + board.width / 2;
  const startY = axis === 'y' ? (direction > 0 ? board.y + board.height - 22 : board.y + 22) : board.y + board.height / 2;
  const travel = (axis === 'x' ? board.width : board.height) - 44;
  const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [{ x: startX, y: startY }]);
  for (let step = 1; step <= 8; step++) {
    const delta = -direction * travel * step / 8;
    await send('touchMove', [{ x: startX + (axis === 'x' ? delta : 0), y: startY + (axis === 'y' ? delta : 0) }]);
  }
  await send('touchEnd', []);
}

async function moveToCorner(page, session, x, y) {
  const state = () => page.locator(scroller).evaluate(e => ({
    x: e.scrollLeft, y: e.scrollTop, maxX: e.scrollWidth - e.clientWidth, maxY: e.scrollHeight - e.clientHeight,
  }));
  for (const [axis, max, end] of [['x', 'maxX', x], ['y', 'maxY', y]]) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const pos = await state();
      if (Math.abs(pos[axis] - (end ? pos[max] : 0)) <= 1) break;
      await nativePan(page, session, axis, end ? 1 : -1);
    }
    await expect.poll(async () => {
      const pos = await state();
      return Math.abs(pos[axis] - (end ? pos[max] : 0));
    }).toBeLessThanOrEqual(1);
  }
}

for (const [width, height] of [[320, 700], [640, 360]]) {
  test(`Cờ caro native touch pans to all four corners without playing or shifting the page at ${width}`, async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme: 'dark', reducedMotion: 'reduce',
    });
    try {
      await page.goto(game);
      await ready(page);
      const first = await snapshot(page);
      const client = await page.context().newCDPSession(page);
      for (const [x, y, index] of [[0, 0, 0], [1, 0, 14], [1, 1, 224], [0, 1, 210]]) {
        await moveToCorner(page, client, x, y);
        const corner = await snapshot(page);
        expectFold(corner);
        expect(corner.square).toEqual(first.square);
        expect(corner.cellHits).toContain(index);
        expect(corner.stoneMap).toEqual({});
        expect(corner.roving).toBe(center);
        await expect(page.locator('#turn')).toHaveText('Lượt bạn (X).');
        await evidence(page, `pan-${width}-${index}`, corner);
      }

      await tap(page, '#board-center', true, true);
      const restored = await snapshot(page);
      expectFold(restored);
      expect(restored.scroll).toEqual(first.scroll);
      expect(restored.roving).toBe(center);
      await expect(page.locator('#board-center')).toBeFocused();
      await tap(page, cell(center));
      await expect(page.locator('.co-caro-cell[data-stone="O"]')).toHaveCount(1);
      await expect(page.locator(cell(center))).toHaveAttribute('data-stone', 'X');
      expect((await snapshot(page)).scroll).toEqual(first.scroll);
    } finally {
      await page.close();
    }
  });
}

async function goByArrows(page, index) {
  const current = Number(await page.locator(roving).getAttribute('data-index'));
  const dy = Math.floor(index / 15) - Math.floor(current / 15);
  const dx = index % 15 - current % 15;
  for (let step = 0; step < Math.abs(dy); step++) await page.keyboard.press(dy > 0 ? 'ArrowDown' : 'ArrowUp');
  for (let step = 0; step < Math.abs(dx); step++) await page.keyboard.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
  await expect(page.locator(roving)).toHaveCount(1);
  await expect(page.locator(cell(index))).toBeFocused();
}

async function place(page, indexes, key = 'Enter') {
  for (const index of indexes) {
    await goByArrows(page, index);
    await page.keyboard.press(key);
    await expect(page.locator(cell(index))).toHaveAttribute('data-stone', 'X');
    await page.clock.runFor(120);
  }
}

async function expectWinningLineLegible(page, stone) {
  const winning = page.locator(`.co-caro-cell.is-winning[data-stone="${stone}"]`);
  await expect(winning).toHaveCount(5);
  const { colors, panel } = await winning.evaluateAll(nodes => {
    const channels = color => {
      const components = color.match(/[\d.]+/g).map(Number);
      const multiplier = color.startsWith('color(srgb ') ? 255 : 1;
      return [...components.slice(0, 3).map(c => c * multiplier), components[3] ?? 1];
    };
    const veil = channels(getComputedStyle(document.querySelector('#game-overlay')).backgroundColor);
    const tint = base => base.map((c, i) => c * (1 - veil[3]) + veil[i] * veil[3]);
    const luminance = rgb => {
      const linear = rgb.map(n => {
        const c = n / 255;
        return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
      });
      return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
    };
    const ratio = (foreground, background) => {
      const a = luminance(foreground);
      const b = luminance(background);
      return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    };
    const surface = getComputedStyle(document.querySelector('#game-overlay .overlay-panel'));
    const foreground = getComputedStyle(document.querySelector('#game-status'));
    const replay = document.querySelector('#restart');
    const action = getComputedStyle(replay);
    return {
      colors: nodes.map(el => {
        const { color, backgroundColor } = getComputedStyle(el);
        return {
          backgroundColor,
          last: el.classList.contains('is-latest'),
          // Only the unobstructed board under the veil, not stones under the result panel.
          contrast: ratio(tint(channels(color).slice(0, 3)), tint(channels(backgroundColor).slice(0, 3))),
        };
      }),
      panel: {
        statusContrast: ratio(channels(foreground.color), channels(surface.backgroundColor)),
        actionContrast: ratio(channels(action.color), channels(action.backgroundColor)),
        focusContrast: ratio(channels(action.outlineColor), channels(surface.backgroundColor)),
        focusVisible: replay.matches(':focus-visible'),
        outlineStyle: action.outlineStyle,
      },
    };
  });
  expect(colors.filter(c => c.last)).toHaveLength(1);
  expect(new Set(colors.map(c => c.backgroundColor)).size).toBe(1);
  for (const result of colors) expect(result.contrast).toBeGreaterThanOrEqual(4.5);
  expect(panel.statusContrast).toBeGreaterThanOrEqual(4.5);
  expect(panel.actionContrast).toBeGreaterThanOrEqual(4.5);
  expect(panel.focusContrast).toBeGreaterThanOrEqual(3);
  expect(panel.focusVisible).toBe(true);
  expect(panel.outlineStyle).toBe('solid');
}

test('Cờ caro win, result Undo, replay action uniqueness and native filtered catalog return', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
  });
  try {
    await clock(page);
    await page.goto('/games/?sort=score&cat=Tr%C3%AD+tu%E1%BB%87&q=caro');
    await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
    await expect(page).toHaveURL(url => url.searchParams.get('page') === '1');
    const catalog = page.url();
    await page.locator('.game-list a[href="/games/co-caro.html"]').tap();
    await ready(page);
    expect(await page.evaluate(() => document.referrer)).toBe(catalog);

    // Real easy AI: this legal sequence creates two intersecting threats, winning on 50.
    const winningX = [112, 98, 113, 83, 68, 127, 96, 171, 114, 184, 82, 66, 50];
    await tap(page, cell(center));
    await page.clock.runFor(120);
    await place(page, winningX.slice(1));
    await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-end', '');
    await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
    await expect(page.locator('#restart')).toBeFocused();
    await expect(page.locator('#turn')).toHaveText('Ván cờ đã kết thúc.');
    await expect(page.locator('#board')).toHaveAttribute('inert', '');
    expect(await page.locator('.co-caro-cell.is-winning').evaluateAll(cells =>
      cells.map(c => Number(c.dataset.index)))).toEqual([50, 66, 82, 98, 114]);
    await expectWinningLineLegible(page, 'X');

    const gameScope = page.locator('.co-caro-deck');
    await expect(gameScope.getByRole('button', { name: /Ván mới/ })).toHaveCount(1);
    await expect(gameScope.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
    await expect(page.locator('.game-toolbar-library')).toHaveAttribute('href', catalog);
    await expect(page.locator('[data-game-next]')).toHaveAttribute('href', /^\/games\/[^/]+\.html$/);
    const winner = await snapshot(page, ['#game-status', '#restart', '[data-game-next]']);
    expectFold(winner, ['#new-game']);
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), statsKey))
      .toEqual({ wins: 1, losses: 0, draws: 0, streak: 1, bestStreak: 1 });
    await evidence(page, 'won-640-filtered', { ...winner, catalog });

    await tap(page, '#undo', true, true);
    await expect(page.locator('#game-overlay')).toBeHidden();
    await expect(page.locator('#new-game')).toBeVisible();
    await expect(page.locator(cell(50))).toBeFocused();
    await expect(page.locator('.co-caro-cell.is-winning')).toHaveCount(0);
    expect(Object.keys((await snapshot(page)).stoneMap).length).toBe(24);
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), statsKey))
      .toEqual({ wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 });
    await page.keyboard.press('Space');
    await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
    await expect(page.locator('#restart')).toBeFocused();
    await tap(page, '.game-toolbar-library', true, true);

    await expect(page).toHaveURL(catalog);
    await expect(page.locator('#game-sort')).toHaveValue('score');
    await expect(page.locator('#game-search')).toHaveValue('caro');
    await expect(page.getByRole('button', { name: /^Trí tuệ \(/ })).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await page.close();
  }
});

test('Cờ caro machine win preserves exterior focus; native Replay resets only the board', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await open(page);
  await tap(page, cell(112), false);
  await page.clock.runFor(120);
  await place(page, [0, 224, 14]);
  await goByArrows(page, 210);
  await page.keyboard.press('Enter');
  await page.clock.runFor(119);
  await expect(page.locator('#turn')).toHaveText('Lượt máy (O).');
  await tap(page, '.theme-toggle', false);
  await expect(page.locator('.theme-toggle')).toBeFocused();
  await page.clock.runFor(1);
  await expect(page.locator('.theme-toggle')).toBeFocused();
  await expect(page.locator('#game-status')).toHaveText('Máy thắng!');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect((await snapshot(page)).pageScroll).toBe(0);
  await page.keyboard.press('Tab');
  // Chromium can tab to a scroll container itself when its children become inert.
  if (await page.locator(scroller).evaluate(el => el === document.activeElement)) {
    await page.keyboard.press('Tab');
  }
  await expect(page.locator('#restart')).toBeFocused();
  await expectWinningLineLegible(page, 'O');

  await tap(page, '#restart', false, true);
  await expect(page.locator('#game-overlay')).toBeHidden();
  await expect(page.locator('#new-game')).toBeVisible();
  await expect(page.locator(cell(center))).toBeFocused();
  await expect(page.locator('#undo')).toBeDisabled();
  const replay = await snapshot(page);
  expectFold(replay);
  expect(replay.roving).toBe(center);
  expect(replay.stoneMap).toEqual({});
  await expect(page.locator('#losses')).toHaveText('1');
});

test('Cờ caro actual medium AI choice, pending Undo cancellation and session-only difficulty are unchanged', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const settings = page.getByRole('group', { name: 'Độ khó' });
  await expect(settings.getByRole('button')).toHaveCount(2);
  await tap(page, '[data-difficulty="medium"]', false, true);
  await expect(settings.getByRole('button', { name: 'Vừa' })).toHaveAttribute('aria-pressed', 'true');
  await tap(page, cell(center), false);
  await page.clock.runFor(119);
  await tap(page, '#undo', false);
  await page.clock.runFor(1);
  expect((await snapshot(page)).stoneMap).toEqual({});
  await expect(page.locator(cell(center))).toBeFocused();
  await place(page, [112, 99, 100], 'Space');
  await expect(page.locator(cell(101))).toHaveAttribute('data-stone', 'O');
  await expect(page.locator(cell(81))).not.toHaveAttribute('data-stone', 'O');
  await tap(page, '#new-game', false);
  await expect(settings.getByRole('button', { name: 'Vừa' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(cell(center))).toBeFocused();
  await page.reload();
  await ready(page);
  await expect(settings.getByRole('button', { name: 'Dễ' })).toHaveAttribute('aria-pressed', 'true');
  await expect(settings.getByRole('button', { name: 'Vừa' })).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => Object.keys(localStorage).some(key => /co-caro.*(difficult|level)/i.test(key)))).toBe(false);
});

test('Cờ caro native fullscreen preserves one roving cell and pending/settled stones', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await tap(page, cell(center), false);
  await page.clock.runFor(119);
  await tap(page, '.game-fullscreen', false);
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.fullscreenElement?.matches('.co-caro'))).toBe(true);
  const before = await snapshot(page);
  expectFold(before);
  expect(before.roving).toBe(center);
  expect(before.stoneMap).toEqual({ 112: 'X' });
  await page.clock.runFor(1);
  const full = await snapshot(page);
  expect(full.stoneMap).toEqual({ 112: 'X', 97: 'O' });
  expect(full.scroll).toEqual(before.scroll);
  expectFold(full);
  await evidence(page, 'fullscreen-640', full);
  await tap(page, '.game-fullscreen', false);
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
  const after = await snapshot(page);
  expect(after.stoneMap).toEqual(full.stoneMap);
  expect(after.roving).toBe(center);
  expectFold(after);
  await tap(page, '#undo', false);
  await expect(page.locator(cell(center))).toBeFocused();
});

test('Cờ caro reflows safely at 200% default font without shrinking native cells or tools', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
  });
  try {
    const client = await page.context().newCDPSession(page);
    await client.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await open(page);
    const initial = await snapshot(page);
    expect(initial.width).toBe(320);
    expect(initial.scrollWidth).toBe(320);
    expect(initial.minimumCell).toBe(88);
    expect(initial.scroll.fullW).toBe(1320);
    const selected = page.locator(cell(center));
    await selected.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await tap(page, cell(center));
    await page.clock.runFor(120);
    const undo = page.locator('#undo');
    await undo.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await tap(page, '#undo');
    await expect(selected).toBeFocused();
    const restored = await snapshot(page);
    expect(restored.scrollWidth).toBe(320);
    expect(restored.stoneMap).toEqual({});
    await evidence(page, 'reflow-320-font32', restored);
  } finally {
    await page.close();
  }
});
