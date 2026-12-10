const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const route = '/games/sudoku.html';
const pan = '.sudoku-board-pan';
const field = '.sudoku-play-area';
const board = '#board';
const roll = '#board .sudoku-cell[tabindex="0"]';
const cell = index => `#board .sudoku-cell:nth-child(${index + 1})`;
const digit = number => `[data-number="${number}"]`;
const digits = Array.from({ length: 9 }, (_, index) => digit(index + 1));
const keys = [
  ...digits, '#notes', '#hint', '#erase', '#new-game', '.game-fullscreen', '#sound-toggle',
  '.game-toolbar-library', '.game-guide-link', ...['easy', 'medium', 'hard'].map(d => `[data-difficulty="${d}"]`),
];
const visible = [pan, field, '#timer', '#mistakes', '#best-time', '.sudoku-pan-tip'];

async function open(page) {
  await page.addInitScript(() => {
    let seed = 238805;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(route);
  await expect(page.locator('.sudoku-cell')).toHaveCount(81);
  await expect(page.locator(roll)).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
}

async function snapshot(page, more = [], portrait = false) {
  const fields = portrait ? visible.map(selector => selector === '.sudoku-pan-tip' ? '.sudoku-compact-tip' : selector) : visible;
  return page.evaluate(({ keys, visible, more, pan, roll }) => {
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const scroller = document.querySelector(pan);
    const panBox = scroller.getBoundingClientRect();
    const elements = Object.fromEntries([...keys, ...visible, ...more].map(selector => {
      const e = document.querySelector(selector);
      const r = e.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const hits = [[x,y], [r.left+2,y], [r.right-2,y], [x,r.top+2], [x,r.bottom-2]]
        .map(([px,py]) => e.contains(document.elementFromPoint(px,py)));
      return [selector, { ...r.toJSON(), hits }];
    }));
    const fullCells = [];
    const all = [...document.querySelectorAll('#board .sudoku-cell')];
    for (const [index, e] of all.entries()) {
      const r = e.getBoundingClientRect();
      if (r.left >= panBox.left && r.right <= panBox.left + scroller.clientWidth
          && r.top >= panBox.top && r.bottom <= panBox.top + scroller.clientHeight) {
        fullCells.push(index);
      }
    }
    const grid = document.querySelector('#board').getBoundingClientRect();
    return {
      elements, fullCells,
      logical: [grid.width, grid.height, ...[...new Set(all.map(e => e.getBoundingClientRect().width))]],
      scroll: scrollY, width: document.documentElement.clientWidth, height: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth, header: document.fullscreenElement ? 0 : header.bottom,
      offsets: {
        x: scroller.scrollLeft, y: scroller.scrollTop,
        maxX: scroller.scrollWidth - scroller.clientWidth, maxY: scroller.scrollHeight - scroller.clientHeight,
      },
      timer: document.querySelector('#timer').textContent,
      mistakes: document.querySelector('#mistakes').value,
      selection: all.indexOf(document.querySelector(roll)),
      active: document.activeElement.id || document.activeElement.className,
    };
  }, { keys, visible: fields, more, pan, roll });
}

function expectFirstFold(state, resultButtons = []) {
  expect(state.scroll).toBe(0);
  expect(state.width).toBe(state.scrollWidth);
  expect(state.logical).toEqual([400,400,44]);
  for (const [selector, r] of Object.entries(state.elements)) {
    expect(r.top, selector).toBeGreaterThanOrEqual(state.header);
    expect(r.bottom, selector).toBeLessThanOrEqual(state.height);
    expect(r.left, selector).toBeGreaterThanOrEqual(0);
    expect(r.right, selector).toBeLessThanOrEqual(state.width);
    if ([...keys,...resultButtons].includes(selector)) {
      expect(r.width, selector).toBeGreaterThanOrEqual(44);
      expect(r.height, selector).toBeGreaterThanOrEqual(44);
      expect(r.hits, selector).toEqual([true,true,true,true,true]);
    }
  }
}

function frame(state) {
  const { x, y, width, height } = state.elements[pan];
  return { x,y,width,height };
}

async function raw(page, selector, touch, edge = false) {
  const { x, y, hits } = await page.locator(selector).evaluate((el, edge) => {
    const r = el.getBoundingClientRect();
    const mx = r.x + r.width / 2, my = r.y + r.height / 2;
    const hits = [[mx,my], [r.left+2,my], [r.right-2,my], [mx,r.top+2], [mx,r.bottom-2]]
      .map(([px,py]) => el.contains(document.elementFromPoint(px,py)));
    return { x: edge ? r.right - 2 : mx, y: my, hits };
  }, edge);
  expect(hits, selector).toEqual([true,true,true,true,true]);
  if (touch) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
}

async function panByGesture(page, client, axis, sign = 1) {
  const r = await page.locator(pan).boundingBox();
  const startX = axis === 'x' ? (sign > 0 ? r.x + r.width - 20 : r.x + 20) : r.x + r.width / 2;
  const startY = axis === 'y' ? (sign > 0 ? r.y + r.height - 20 : r.y + 20) : r.y + r.height / 2;
  const travel = (axis === 'x' ? r.width : r.height) - 40;
  const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [{ x: startX, y: startY }]);
  for (let step = 1; step <= 7; step++) {
    const delta = -sign * travel * step / 7;
    await send('touchMove', [{ x: startX + (axis === 'x' ? delta : 0), y: startY + (axis === 'y' ? delta : 0) }]);
  }
  await send('touchEnd', []);
  await expect.poll(() => page.locator(pan).evaluate((e, { axis, sign }) => {
    const actual = axis === 'x' ? e.scrollLeft : e.scrollTop;
    const max = axis === 'x' ? e.scrollWidth - e.clientWidth : e.scrollHeight - e.clientHeight;
    return Math.abs(actual - (sign > 0 ? max : 0));
  }, { axis, sign })).toBeLessThanOrEqual(1);
}

// Solve only the rendered clues, independently of the page's private solution.
async function actualSolution(page) {
  const grid = await page.locator('.sudoku-cell').evaluateAll(nodes => nodes.map(node => Number(node.textContent) || 0));
  const board = [...grid];
  const rows = Array.from({ length: 9 }, () => new Set());
  const cols = Array.from({ length: 9 }, () => new Set());
  const boxes = Array.from({ length: 9 }, () => new Set());
  const groups = i => [rows[Math.floor(i / 9)], cols[i % 9], boxes[Math.floor(i / 27) * 3 + Math.floor(i % 9 / 3)]];
  for (const [i, cell] of board.entries()) if (cell) groups(i).forEach(set => set.add(cell));
  function solve() {
    const position = board.indexOf(0);
    if (position === -1) return true;
    const local = groups(position);
    for (let n = 1; n <= 9; n++) {
      if (local.some(set => set.has(n))) continue;
      board[position] = n;
      local.forEach(set => set.add(n));
      if (solve()) return true;
      local.forEach(set => set.delete(n));
    }
    board[position] = 0;
    return false;
  }
  expect(solve()).toBe(true);
  return { grid, solved: board };
}

async function evidence(page, name, data) {
  const out = process.env.TOBI_SUDOKU_EVIDENCE;
  if (!out) return;
  await fs.mkdir(out, { recursive: true });
  await fs.writeFile(path.join(out, `${name}.json`), JSON.stringify(data, null, 2));
  await page.screenshot({ path: path.join(out, `${name}.png`) });
}

for (const [width, height, panWidth, panHeight] of [[640,360,336,270],[844,390,400,300]]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`Sudoku native pan and editable bottom edge keep all nine numbers and HUD in view at ${width}×${height} ${colorScheme}`, async ({ browser }) => {
      const page = await browser.newPage({
        viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', colorScheme,
      });
      try {
        await open(page);
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        const solution = await actualSolution(page);
        const start = await snapshot(page);
        const index = solverIndex(solution.grid);
        expect(index).toBe(79); // seed 238805 yields editable r9c8
        expectFirstFold(start);
        expect(frame(start).width).toBe(panWidth);
        expect(frame(start).height).toBe(panHeight);
        expect(frame(start).x + panWidth / 2).toBe(width / 2);
        expect(start.fullCells).not.toContain(index);
        expect(start.timer).toBe('00:00');
        await evidence(page, `ready-${width}-${colorScheme}`, start);

        const cdp = await page.context().newCDPSession(page);
        if (width === 640) await panByGesture(page, cdp, 'x');
        await panByGesture(page, cdp, 'y');
        const panned = await snapshot(page, [cell(index)]);
        expectFirstFold(panned);
        expect(panned.fullCells).toContain(index);
        expect(panned.elements[cell(index)].hits).toEqual([true,true,true,true,true]);
        expect(panned.offsets.y).toBeGreaterThan(60);
        expect(panned.selection).toBe(start.selection);
        expect(panned.timer).toBe('00:00');
        expect(panned.mistakes).toBe('0/3');
        expect(frame(panned)).toEqual(frame(start));
        await evidence(page, `panned-${width}-${colorScheme}`, panned);

        await raw(page, cell(index), true, true);
        await expect(page.locator(cell(index))).toBeFocused();
        await expect(page.locator(cell(index))).toHaveAttribute('tabindex', '0');
        const value = solution.solved[index];
        const bad = value === 9 ? 1 : 9;
        await raw(page, '#notes', true, true);
        await expect(page.locator('#notes')).toHaveAttribute('aria-pressed', 'true');
        await raw(page, digit(bad), true, true);
        await expect(page.locator(cell(index))).toHaveAccessibleName(new RegExp(`ghi chú ${bad}$`));
        await expect(page.locator('#mistakes')).toHaveText('0/3');
        await page.clock.runFor(1000);
        await expect(page.locator('#timer')).toHaveText('00:01');
        await raw(page, '#erase', true, true);
        await expect(page.locator(cell(index))).toHaveAccessibleName(/ô trống$/);
        await raw(page, '#notes', true, true);
        await raw(page, digit(value), true, true);
        await expect(page.locator(cell(index))).toHaveText(String(value));
        await expect(page.locator(cell(index))).toBeFocused();

        const entered = await snapshot(page, [cell(index)]);
        expectFirstFold(entered);
        expect(entered.offsets).toEqual(panned.offsets);
        expect(entered.mistakes).toBe('0/3');
        expect(entered.selection).toBe(index);
        expect(frame(entered)).toEqual(frame(start));
        await evidence(page, `correct-${width}-${colorScheme}`, entered);

        await raw(page, '#hint', true, true);
        await expect(page.locator('#hint')).toHaveText('Gợi ý (1)');
        await expect(page.locator(roll)).toHaveAccessibleName(/số gợi ý$/);
        const hinted = await snapshot(page);
        expectFirstFold(hinted);
        expect(hinted.fullCells).toContain(hinted.selection);
        expect(hinted.offsets.y).toBeLessThan(entered.offsets.y);
        expect(hinted.mistakes).toBe('0/3');
      } finally {
        await page.close();
      }
    });
  }
}

function solverIndex(grid) {
  return grid[79] === 0 ? 79 : grid.findLastIndex(x => x === 0);
}

test('Sudoku native keyboard follows selection inside its inner scroll window and fullscreen preserves an entry', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const solved = await actualSolution(page);
  const first = await snapshot(page);
  await page.locator('[data-difficulty="hard"]').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator(roll)).toBeFocused();
  for (let y = Math.floor(first.selection / 9); y < 8; y++) await page.keyboard.press('ArrowDown');
  for (let x = first.selection % 9; x < 7; x++) await page.keyboard.press('ArrowRight');
  await expect(page.locator(cell(79))).toBeFocused();
  const selected = await snapshot(page, [cell(79)]);
  expectFirstFold(selected);
  expect(selected.fullCells).toContain(79);
  expect(selected.elements[cell(79)].hits.every(Boolean)).toBe(true);
  expect(selected.offsets.y).toBeGreaterThan(0);
  expect(selected.offsets.x).toBeGreaterThan(0);
  await page.keyboard.press(String(solved.solved[79]));
  await expect(page.locator(cell(79))).toHaveText(String(solved.solved[79]));
  await page.clock.runFor(1000);
  await raw(page, '.game-fullscreen', false);
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.fullscreenElement?.matches('.sudoku'))).toBe(true);
  await expect(page.locator(cell(79))).toHaveText(String(solved.solved[79]));
  const full = await snapshot(page);
  expectFirstFold(full);
  expect(full.selection).toBe(79);
  expect(full.timer).toBe('00:01');
  await evidence(page, 'fullscreen-640', full);
  await raw(page, '.game-fullscreen', false);
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
  const after = await snapshot(page);
  expectFirstFold(after);
  expect(frame(after)).toEqual(frame(first));
  expect(after.selection).toBe(79);
  expect(after.timer).toBe('00:01');
  await page.locator(roll).focus();
  await page.keyboard.press('Delete');
  await expect(page.locator(cell(79))).toHaveAccessibleName(/ô trống$/);
});

test('Sudoku bottom pan does not displace a real 3-error result or its touch Replay', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', colorScheme: 'dark',
  });
  try {
    await open(page);
    const solved = await actualSolution(page);
    const cdp = await page.context().newCDPSession(page);
    await panByGesture(page, cdp, 'x');
    await panByGesture(page, cdp, 'y');
    await raw(page, cell(79), true, true);
    const wrong = Array.from({ length: 9 }, (_, i) => i + 1).filter(n => n !== solved.solved[79]).slice(0,3);
    await raw(page, digit(wrong[0]), true, true);
    await page.clock.runFor(1000);
    await raw(page, digit(wrong[1]), true, true);
    const before = await snapshot(page);
    await expect(page.locator('#mistakes')).toHaveText('2/3');
    await raw(page, digit(wrong[2]), true, true);
    await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-end', '');
    await expect(page.locator('#game-status')).toHaveText('Bạn đã mắc 3 lỗi.');
    await expect(page.locator('#restart')).toBeFocused();
    await expect(page.locator('#timer')).toHaveText('00:01');
    await expect(page.locator('#mistakes')).toHaveText('3/3');
    const after = await snapshot(page, ['#restart','[data-game-next]']);
    expectFirstFold(after, ['#restart','[data-game-next]']);
    expect(frame(after)).toEqual(frame(before));
    expect(after.offsets).toEqual(before.offsets);
    await evidence(page, 'three-errors-640', after);
    await raw(page, '#restart', true, true);
    await expect(page.locator('#game-overlay')).toBeHidden();
    await expect(page.locator(roll)).toBeFocused();
    const reset = await snapshot(page);
    expectFirstFold(reset);
    expect(reset.fullCells).toContain(reset.selection);
    expect(reset.timer).toBe('00:00');
    expect(reset.mistakes).toBe('0/3');
    await expect(page.locator('#hint')).toHaveText('Gợi ý (2)');
  } finally {
    await page.close();
  }
});

test('Sudoku completes the generated board with native keyboard and records only its own difficulty', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('tobirift:sudoku:best:easy', '75');
    localStorage.setItem('tobirift:sudoku:best:medium', '92');
  });
  await open(page);
  await expect(page.locator('#best-time')).toHaveText('01:15');
  const { grid, solved } = await actualSolution(page);
  let selected = (await snapshot(page)).selection;
  await page.locator('[data-difficulty="hard"]').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator(cell(selected))).toBeFocused();
  const playable = grid.flatMap((value, index) => value ? [] : [index]);
  expect(playable).toHaveLength(36);

  for (const [order, index] of playable.entries()) {
    const dy = Math.floor(index / 9) - Math.floor(selected / 9);
    const dx = index % 9 - selected % 9;
    for (let step = 0; step < Math.abs(dy); step++) await page.keyboard.press(dy > 0 ? 'ArrowDown' : 'ArrowUp');
    for (let step = 0; step < Math.abs(dx); step++) await page.keyboard.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    await expect(page.locator(cell(index))).toBeFocused();
    await page.keyboard.press(String(solved[index]));
    if (order === 0) await page.clock.runFor(4500);
    selected = index;
  }
  await expect(page.locator('#game-status')).toHaveText('Bạn đã giải xong Sudoku!');
  await expect(page.locator('#result-time')).toHaveText('Thời gian: 00:04 · Kỷ lục mới!');
  await expect(page.locator('#restart')).toBeFocused();
  await expect(page.locator('#best-time')).toHaveText('00:04');
  expect(await page.evaluate(() => ['easy','medium','hard'].map(level => localStorage.getItem(`tobirift:sudoku:best:${level}`))))
    .toEqual(['4','92',null]);
  expectFirstFold(await snapshot(page, ['#restart','[data-game-next]']), ['#restart','[data-game-next]']);
  await evidence(page, 'finished-844-record', await snapshot(page));
});

test('Sudoku 200% font and ultra-short heights retain native scrolling outside the rail breakpoint', async ({ browser }) => {
  for (const [height, size] of [[360,32],[300,16]]) {
    const page = await browser.newPage({
      viewport: { width: 640, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    try {
      if (size === 32) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Page.setFontSizes', { fontSizes: { standard: size } });
      }
      await open(page);
      await expect(page.locator(pan)).toHaveCSS('display','contents');
      expect(await page.locator('html').evaluate(root => getComputedStyle(root).fontSize)).toBe(`${size}px`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(640);
      const selected = page.locator(roll);
      const original = await selected.boundingBox();
      expect(original.width).toBeGreaterThanOrEqual(44);
      await page.locator('#notes').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await raw(page, '#notes', true);
      await page.locator(digit(5)).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await raw(page, digit(5), true);
      await expect(selected).toHaveAccessibleName(/ghi chú 5$/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(640);
      await evidence(page, `fallback-640-${height}-font${size}`, await snapshot(page));
    } finally {
      await page.close();
    }
  }
});

test('Sudoku mixed-cache old markup or stylesheet never traps the lower grid or keypad', async ({ browser }) => {
  const currentHTML = await fs.readFile(path.join(__dirname, '../games/sudoku.html'), 'utf8');
  const currentCSS = await fs.readFile(path.join(__dirname, '../assets/styles/sudoku.css'), 'utf8');
  // Recreate the previous markup and rules using only the narrowly changed structure.
  const previousHTML = currentHTML.replace(' data-sudoku-landscape', '')
    .replace(/^ +<p class="sudoku-pan-tip">.+?<\/p>\n/m, '')
    .replace(/^ {10}<div class="sudoku-board-pan">\n {12}(.+)\n {10}<\/div>/m, '          $1')
    .replace(/sudoku\.css\?v=[a-f0-9]+/, 'sudoku.css?v=6ceeaff36892')
    .replace(/sudoku\.js\?v=[a-f0-9]+/, 'sudoku.js');
  const previousCSS = currentCSS.split('/* Short landscape:')[0].trimEnd() + '\n';
  const fallback = previousCSS
    .replace('.sudoku-rail, .sudoku-board-pan { display: contents; }', '.sudoku-rail { display: contents; }')
    .replace('.sudoku-pan-tip { display: none; }\n', '');

  for (const stale of ['html', 'css']) {
    const page = await browser.newPage({
      viewport: { width: 640, height: 360 }, reducedMotion: 'reduce', isMobile: true, hasTouch: true,
    });
    try {
      if (stale === 'html') {
        expect(previousHTML).not.toContain('sudoku-board-pan');
        await page.route(url => url.pathname === route, interception =>
          interception.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: previousHTML }));
      } else {
        await page.route(url => url.pathname === '/assets/styles/sudoku.css', interception =>
          interception.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: fallback }));
      }
      await open(page);
      await expect(page.locator('.sudoku .game-breadcrumb')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(640);
      const { solved } = await actualSolution(page);
      await page.locator(cell(79)).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await raw(page, cell(79), true, true);
      await expect(page.locator(cell(79))).toBeFocused();
      await page.locator(digit(solved[79])).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await raw(page, digit(solved[79]), true, true);
      await expect(page.locator(cell(79))).toHaveText(String(solved[79]));
      await expect(page.locator('#mistakes')).toHaveText('0/3');
      await expect(page.locator(cell(79))).toBeFocused();
      const focused = await page.locator(cell(79)).evaluate(el => {
        const r = el.getBoundingClientRect();
        const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { width: r.width, height: r.height, hit: e === el };
      });
      expect(focused).toEqual({ width: 44, height: 44, hit: true });
      await evidence(page, `mixed-stale-${stale}`, focused);
    } finally {
      await page.close();
    }
  }
});

for (const [width, height, colorScheme, reducedMotion] of [
  [320, 700, 'dark', 'no-preference'],
  [320, 700, 'light', 'reduce'],
  [351, 700, 'light', 'reduce'],
  [352, 700, 'dark', 'reduce'],
  [375, 667, 'light', 'reduce'],
]) {
  test(`Sudoku ${width}×${height} ${colorScheme} first touch reaches the full keypad and pans only its board`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width,height }, hasTouch: true, isMobile: true, colorScheme });
    try {
      await page.emulateMedia({ reducedMotion });
      await open(page);
      await expect(page.locator('main')).toHaveClass(/is-visible/);
      await expect(page.locator('main')).toHaveCSS('transform', 'none');
      const state = async (extra = []) => snapshot(page, extra, true);
      const ready = await state();
      expectFirstFold(ready);
      expect(frame(ready).height).toBeGreaterThanOrEqual(width === 375 ? 245 : 264);
      expect(ready.fullCells.length).toBeGreaterThanOrEqual(width === 375 ? 40 : 42);
      for (const number of digits) {
        expect(ready.elements[number].width).toEqual(ready.elements[digits[0]].width);
        expect(ready.elements[number].height).toEqual(ready.elements[digits[0]].height);
      }
      expect(ready.offsets.maxX).toBeGreaterThan(0);
      expect(ready.offsets.maxY).toBeGreaterThan(0);
      await expect(page.locator('#game-overlay')).toBeHidden();
      await expect(page.locator('.sudoku-compact-tip')).toHaveText('Vuốt ngang và dọc để xem thêm ô.');
      await evidence(page, `portrait-ready-${width}-${colorScheme}`, ready);

      const solution = await actualSolution(page);
      const entries = ready.fullCells.filter(index => solution.grid[index] === 0).slice(0, 2);
      expect(entries).toHaveLength(2);
      for (const index of entries) {
        await raw(page, cell(index), true);
        const selected = await state([cell(index)]);
        expectFirstFold(selected);
        expect(selected.fullCells).toContain(index);
        expect(selected.selection).toBe(index);
        expect(selected.timer).toBe(index === entries[0] ? '00:00' : '00:01');
        if (colorScheme === 'dark' && width === 320 && index === entries[0]) {
          const sequence = ['.game-toolbar-library', '#new-game', '#sound-toggle', '.game-fullscreen', digit(1)];
          for (const stop of sequence) {
            await page.keyboard.press('Tab');
            await expect(page.locator(stop)).toBeFocused();
          }
          for (let i = sequence.length; i > 0; i--) await page.keyboard.press('Shift+Tab');
          await expect(page.locator(cell(index))).toBeFocused();
          expect(await page.evaluate(() => scrollY)).toBe(0);
        }
        await raw(page, digit(solution.solved[index]), true);
        await expect(page.locator(cell(index))).toHaveText(String(solution.solved[index]));
        await expect(page.locator(cell(index))).toBeFocused();
        await expect(page.locator('#mistakes')).toHaveText('0/3');
        const scored = await state([cell(index)]);
        expectFirstFold(scored);
        expect(frame(scored)).toEqual(frame(ready));
        if (index === entries[0]) {
          await page.clock.runFor(1000);
          await expect(page.locator('#timer')).toHaveText('00:01');
        }
      }
      await evidence(page, `portrait-two-entries-${width}-${colorScheme}`, await state());
      const cdp = await page.context().newCDPSession(page);
      await panByGesture(page, cdp, 'x');
      await panByGesture(page, cdp, 'y');
      const panned = await state([cell(79), cell(80)]);
      expectFirstFold(panned);
      expect(panned.fullCells).toEqual(expect.arrayContaining([79,80]));
      expect(panned.selection).toBe(entries[1]);
      expect(panned.timer).toBe('00:01');
      expect(frame(panned)).toEqual(frame(ready));
      expect(solution.grid[79]).toBe(0);
      await raw(page, cell(79), true, true);
      await raw(page, '#notes', true);
      await raw(page, digit(solution.solved[79]), true);
      await expect(page.locator(cell(79))).toHaveAccessibleName(/ghi chú/);
      await raw(page, '#erase', true);
      await expect(page.locator(cell(79))).toHaveAccessibleName(/ô trống$/);
      await raw(page, '#notes', true);
      await raw(page, '#hint', true);
      await expect(page.locator(cell(79))).toHaveAccessibleName(/số gợi ý$/);
      await expect(page.locator('#hint')).toHaveText('Gợi ý (1)');
      await expect(page.locator('#mistakes')).toHaveText('0/3');
      await page.keyboard.press('ArrowRight');
      await expect(page.locator(cell(80))).toBeFocused();
      for (let step = 0; step < 8; step++) {
        await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('ArrowUp');
      }
      await expect(page.locator(cell(0))).toBeFocused();
      const corner = await state([cell(0)]);
      expectFirstFold(corner);
      expect(corner.fullCells).toContain(0);
      expect(corner.elements[cell(0)].hits.every(Boolean)).toBe(true);
      for (let step = 0; step < 8; step++) {
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowDown');
      }
      await expect(page.locator(cell(80))).toBeFocused();
      const far = await state([cell(80)]);
      expectFirstFold(far);
      expect(far.fullCells).toContain(80);
      expect(far.elements[cell(80)].hits.every(Boolean)).toBe(true);
      await evidence(page, `portrait-arrow-corner-${width}-${colorScheme}`, far);
    } finally {
      await page.close();
    }
  });
}

test('Sudoku narrow fallback reaches real entries at shorter height or 200% text', async ({ browser }) => {
  for (const [height, font] of [[568,16],[700,32]]) {
    const page = await browser.newPage({ viewport: { width: 320,height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    try {
      if (font === 32) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Page.setFontSizes', { fontSizes: { standard: font } });
      }
      await open(page);
      expect(await page.locator('html').evaluate(el => getComputedStyle(el).fontSize)).toBe(`${font}px`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      const solution = await actualSolution(page);
      const index = solution.grid.findIndex(value => value === 0);
      // At higher zoom and ultra-short heights the user may scroll, but the
      // whole interactive area retains its real sized targets and never traps them.
      await page.locator(cell(index)).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await raw(page, cell(index), true);
      await expect(page.locator(cell(index))).toBeFocused();
      await expect(page.locator('#timer')).toHaveText('00:00');
      const selected = await page.locator(cell(index)).boundingBox();
      expect(Math.min(selected.width, selected.height)).toBeGreaterThanOrEqual(44);
      const number = digit(solution.solved[index]);
      await page.locator(number).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const scroll = await page.evaluate(() => scrollY);
      const bounds = await page.locator(number).boundingBox();
      expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(44);
      await raw(page, number, true);
      await expect(page.locator(cell(index))).toHaveText(String(solution.solved[index]));
      expect(await page.evaluate(() => scrollY)).toBe(scroll);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await expect(page.locator('#mistakes')).toHaveText('0/3');
      await evidence(page, `portrait-fallback-${height}-font${font}`, await snapshot(page, [], true));
    } finally {
      await page.close();
    }
  }
});

test('Sudoku narrow result stays outside its pan and real fullscreen preserves entries', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320,height: 700 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  try {
    await open(page);
    const solution = await actualSolution(page);
    const first = await snapshot(page, [], true);
    const [index, second] = first.fullCells.filter(index => solution.grid[index] === 0);
    await raw(page, cell(index), true);
    await raw(page, digit(solution.solved[index]), true);
    await page.clock.runFor(1000);
    await raw(page, '.game-fullscreen', true);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.fullscreenElement?.matches('.sudoku'))).toBe(true);
    expectFirstFold(await snapshot(page, [], true));
    await expect(page.locator('#timer')).toHaveText('00:01');
    await expect(page.locator(cell(index))).toHaveText(String(solution.solved[index]));
    await raw(page, '.game-fullscreen', true);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator(cell(index))).toHaveText(String(solution.solved[index]));
    expect(frame(await snapshot(page, [], true))).toEqual(frame(first));

    await raw(page, cell(second), true);
    for (const bad of [1,2,3,4].filter(n => n !== solution.solved[second]).slice(0,3)) {
      await raw(page, digit(bad), true);
    }
    const reset = page.locator('#restart');
    await expect(reset).toBeFocused();
    await expect(page.locator('#game-status')).toHaveText('Bạn đã mắc 3 lỗi.');
    await expect(page.locator('#mistakes')).toHaveText('3/3');
    const result = await snapshot(page, ['#restart','[data-game-next]'], true);
    expectFirstFold(result, ['#restart','[data-game-next]']);
    expect(frame(result)).toEqual(frame(first));
    await evidence(page, 'portrait-320-result', result);
    await raw(page, '#restart', true);
    await expect(page.locator('#game-overlay')).toBeHidden();
    await expect(page.locator(roll)).toBeFocused();
    const replay = await snapshot(page, [], true);
    expectFirstFold(replay);
    expect(replay.timer).toBe('00:00');
    expect(replay.mistakes).toBe('0/3');
    expect(replay.fullCells).toContain(replay.selection);
  } finally {
    await page.close();
  }
});

test('Sudoku skips the compact window exactly where standard mobile controls already fit', async ({ browser }) => {
  for (const [width, height, compact] of [
    [360,640,true], [390,799,true], [390,800,true], [390,831,true],
    [390,832,false], [390,844,false], [391,844,false], [393,844,false],
  ]) {
    const page = await browser.newPage({ viewport: { width,height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    try {
      await open(page);
      const boardFrame = page.locator(pan);
      await expect(boardFrame).toHaveCSS('display', compact ? 'block' : 'contents');
      const state = await snapshot(page, [], compact);
      expect(state.scroll).toBe(0);
      expect(state.width).toBe(state.scrollWidth);
      expect(state.logical).toEqual([400,400,44]);
      for (const selector of [...digits,'#notes','#hint','#erase','#timer','#mistakes','#best-time']) {
        const rect = state.elements[selector];
        expect(rect.top, `${width}×${height} ${selector}`).toBeGreaterThanOrEqual(state.header);
        expect(rect.bottom, `${width}×${height} ${selector}`).toBeLessThanOrEqual(height);
        expect(rect.hits.every(Boolean), `${width}×${height} ${selector}`).toBe(true);
      }
      if (compact) {
        const tip = page.locator('.sudoku-compact-tip');
        await expect(tip).toBeVisible();
        await expect(tip.locator('span')).toHaveCSS('display', height >= 812 ? 'none' : 'inline');
      }
    } finally {
      await page.close();
    }
  }
});
