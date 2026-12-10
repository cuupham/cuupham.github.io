const { test, expect } = require('@playwright/test');

const path = '/games/do-min.html';
const cell = n => `.mine-cell[data-cell="${n}"]`;
const stats = ['.mine-hud', '.mine-hud .stat-chip', '#mine-count', '#timer', '#best-time'];
const approach = ['#game-title', '.game-guide-link', '.mine-difficulty button', '.mine-input-mode button', '#sound-toggle', '.game-fullscreen', ...stats];
const tools = ['.game-toolbar-library', '[data-game-restart]'];
const seededMines = new Set([7, 16, 19, 21, 25, 33, 55, 68, 74, 78]); // Seed 41, first reveal in the last cell.

async function open(page, { stoppedClock = true } = {}) {
  await page.addInitScript(() => {
    let n = 41;
    Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    for (const [level, time] of [['de', 187], ['vua', 31], ['kho', 72]]) {
      localStorage.setItem(`tobirift-do-min-best-${level}`, String(time));
    }
  });
  if (stoppedClock) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#start')).toBeEnabled();
}

async function fits(page, selectors) {
  const offscreen = await page.evaluate(list => {
    const stick = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    return list.flatMap(selector => {
      const found = [...document.querySelectorAll(selector)];
      if (!found.length) return [selector];
      return found.flatMap(el => {
        const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
        return width > 0 && height > 0 && left >= -.5 && right <= innerWidth + .5 && top >= stick - .5 && bottom <= innerHeight + .5
          ? []
          : [`${selector}: ${[left, top, right, bottom].map(Math.round).join(', ')}; sticky ${stick}`];
      });
    });
  }, selectors);
  expect(offscreen, 'field, mode, difficulty and all live stats and controls fit the first view').toEqual([]);
}

async function pointAt(page, selector) {
  const point = await page.locator(selector).evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const cx = x + width / 2;
    const cy = y + height / 2;
    return { x: cx, y: cy, hit: el.contains(document.elementFromPoint(cx, cy)) };
  });
  expect(point.hit, selector).toBe(true);
  return { x: point.x, y: point.y };
}

async function tap(page, selector, touch = true) {
  const { x, y } = await pointAt(page, selector);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function targets(page, selector, { equal = false, floor = 44 } = {}) {
  const sizes = await page.locator(selector).evaluateAll(list =>
    list.map(el => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]));
  expect(sizes.length).toBeGreaterThan(0);
  expect(sizes.every(([w, h]) => w >= floor - .0001 && h >= floor - .0001)).toBe(true);
  if (equal) for (const axis of [0, 1]) {
    expect(Math.max(...sizes.map(a => a[axis])) - Math.min(...sizes.map(a => a[axis]))).toBeLessThan(.25);
  }
}

async function easyBoard(page, width, active) {
  await fits(page, ['#board', '.mine-cell']);
  const board = await page.locator('#board').boundingBox();
  expect(Math.abs(board.x + board.width / 2 - width / 2)).toBeLessThan(1);
  expect(Math.abs(board.width - board.height)).toBeLessThan(.3);
  expect(board.width).toBeGreaterThanOrEqual(width === 568 ? 240 : width === 640 ? 280 : 288);
  await targets(page, '.mine-cell', { equal: true, floor: 24 });
  const tc = await page.locator('.mine-cell').evaluateAll(list => list.map(el => {
    const r = el.getBoundingClientRect();
    return el === document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  }));
  expect(tc).toEqual(Array(81).fill(active));
  await expect(page.locator('.mine-board-nav')).toBeHidden();
  expect(await page.locator('.mine-board-scroll').evaluate(el => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0]);
  return board;
}

async function noPageScroll(page, width) {
  expect(await page.evaluate(() => [scrollX, scrollY, document.documentElement.scrollWidth])).toEqual([0, 0, width]);
}

async function checkControls(page) {
  await targets(page, '.mine-difficulty button', { equal: true });
  await targets(page, '.mine-input-mode button', { equal: true });
  await targets(page, '.game-toolbar a, .game-toolbar button');
}

for (const [width, height, colorScheme] of [
  [320, 700, 'dark'], [390, 844, 'light'], [568, 320, 'dark'], [640, 360, 'light'],
  [600, 700, 'dark'], [640, 497, 'light'], [844, 390, 'dark'], [896, 512, 'light'], [1560, 918, 'dark'],
]) {
  const touch = width < 1000;
  test.describe(`Dò mìn Dễ ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });

    test('fits 81 actual targets at start, keeps the timer fair, loses and replays', async ({ page, context }) => {
      await open(page);
      await fits(page, ['#start', ...approach, ...tools]);
      await checkControls(page);
      await expect(page.locator('.do-min').getByRole('link', { name: 'Trí tuệ', exact: true })).toHaveAttribute('href', '/games/?cat=Tr%C3%AD+tu%E1%BB%87#game-library-title');
      const overlay = page.locator('#game-overlay');
      const ready = await easyBoard(page, width, false);
      await noPageScroll(page, width);
      await tap(page, '#sound-toggle', touch);
      await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
      await tap(page, '#start', touch);
      await expect(page.locator(cell(0))).toBeFocused();
      expect(await easyBoard(page, width, true)).toEqual(ready);
      await fits(page, [...approach, ...tools]);

      await page.keyboard.press('ArrowRight');
      await expect(page.locator(cell(1))).toBeFocused();
      await page.keyboard.press('f');
      await expect(page.locator(cell(1))).toHaveAttribute('data-state', 'flag');
      await page.keyboard.press('f');
      await expect(page.locator(cell(1))).toHaveAttribute('data-state', 'hidden');

      await tap(page, '[data-mine-action="flag"]', touch);
      await tap(page, cell(80), touch);
      await expect(page.locator(cell(80))).toHaveAttribute('data-state', 'flag');
      await expect(page.locator('#mine-count')).toHaveText('1/10');
      await tap(page, cell(80), touch);
      await expect(page.locator('#mine-count')).toHaveText('0/10');
      await tap(page, '[data-mine-action="reveal"]', touch);

      if (touch) {
        const point = await pointAt(page, cell(80));
        const cdp = await context.newCDPSession(page);
        try {
          for (const state of ['flag', 'hidden']) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
            await page.clock.runFor(550);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await expect(page.locator(cell(80))).toHaveAttribute('data-state', state);
          }
        } finally { await cdp.detach(); }
      }
      await page.clock.runFor(1250);
      await expect(page.locator('#timer')).toHaveText('0 giây');
      await tap(page, cell(80), touch);
      await expect(page.locator(cell(80))).toHaveAttribute('data-state', 'open');
      await page.clock.runFor(1250);
      await expect(page.locator('#timer')).toHaveText('1 giây');

      await tap(page, cell(19), touch);
      await expect(page.locator('#game-status')).toHaveText('Bạn đã mở trúng mìn!');
      await expect(page.locator(cell(19))).toHaveAttribute('data-state', 'mine');
      await expect(overlay.getByRole('button', { name: 'Chơi lại', exact: true })).toBeFocused();
      await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
      await fits(page, ['#start', '#game-status', '.game-end-links a', ...approach]);
      await targets(page, '.game-end-links a');
      await pointAt(page, '.game-end-links a:last-child');
      await pointAt(page, '.game-end-links a:first-child');
      await tap(page, '#start', touch);
      await expect(page.locator(cell(0))).toBeFocused();
      await expect(page.locator('.mine-cell[data-state="hidden"]')).toHaveCount(81);
      await expect(page.locator('#timer')).toHaveText('0 giây');
      await expect(page.locator('#best-time')).toHaveText('187 giây');
      expect(await page.evaluate(() => localStorage.getItem('tobirift-do-min-best-de'))).toBe('187');
      await fits(page, [...approach, ...tools]);
      await easyBoard(page, width, true);
      await noPageScroll(page, width);
    });
  });
}

for (const [width, height] of [[568, 320], [640, 360], [640, 365], [640, 370], [640, 375], [640, 380], [844, 390], [896, 546]]) {
  test.describe(`Dò mìn dense boards at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

    for (const [level, columns, total, mines, saved] of [['vua', 16, 256, '40', '31'], ['kho', 30, 480, '99', '72']]) {
      test(`${level}: actual nav and keyboard reach last row/column with 44px cells and no page scrolling`, async ({ page }) => {
        await open(page);
        await tap(page, `[data-level="${level}"]`);
        await expect(page.locator(`[data-level="${level}"]`)).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('#mine-count')).toHaveText('0/' + mines);
        await expect(page.locator('#best-time')).toHaveText(`${saved} giây`);
        await expect(page.locator('.mine-cell')).toHaveCount(total);
        await fits(page, ['#start', '.mine-board-nav', '.mine-board-scroll', ...approach, ...tools]);
        await targets(page, '.mine-cell');
        await targets(page, '.mine-board-nav button');
        await tap(page, '#start');
        await expect(page.locator(cell(0))).toBeFocused();
        const right = '.mine-board-nav button:last-child';
        await expect(page.locator(right)).toHaveAttribute('aria-disabled', 'false');
        for (let i = 0; i < columns && await page.locator(right).getAttribute('aria-disabled') !== 'true'; i++) {
          await tap(page, right);
        }
        await expect(page.locator(right)).toHaveAttribute('aria-disabled', 'true');
        await expect(page.locator('.mine-board-nav span')).toContainText(`–${columns} / ${columns}`);
        const panel = page.locator('.mine-board-scroll');
        await expect.poll(() => panel.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
        await noPageScroll(page, width);

        await tap(page, '[data-game-restart]');
        await expect(page.locator(cell(0))).toBeFocused();
        await expect.poll(() => panel.evaluate(el => [el.scrollLeft, el.scrollTop])).toEqual([0, 0]);
        for (let row = 1; row < 16; row++) await page.keyboard.press('ArrowDown');
        for (let col = 1; col < columns; col++) await page.keyboard.press('ArrowRight');
        await expect(page.locator(cell(total - 1))).toBeFocused();
        await pointAt(page, cell(total - 1));
        const wholeLastCell = await panel.evaluate((el, selector) => {
          const frame = el.getBoundingClientRect();
          const tile = el.querySelector(selector);
          const b = tile.getBoundingClientRect();
          const x = frame.left + el.clientLeft;
          const y = frame.top + el.clientTop;
          const hits = [[b.left + 3, b.top + 3], [b.left + 3, b.bottom - 3], [b.right - 3, b.top + 3],
            [b.right - 3, b.bottom - 3], [b.left + b.width / 2, b.top + b.height / 2]];
          return el.scrollTop > 0 && el.scrollLeft > 0 && b.top >= y && b.bottom <= Math.min(frame.bottom, y + el.clientHeight) &&
            b.left >= x && b.right <= Math.min(frame.right, x + el.clientWidth) &&
            hits.every(([hitX, hitY]) => document.elementFromPoint(hitX, hitY) === tile);
        }, cell(total - 1));
        expect(wholeLastCell).toBe(true);
        const atEnd = await panel.evaluate(el => [el.scrollLeft, el.scrollTop]);
        await page.keyboard.press('ArrowLeft');
        await expect(page.locator(cell(total - 2))).toBeFocused();
        await page.keyboard.press('ArrowUp');
        await expect(page.locator(cell(total - 2 - columns))).toBeFocused();
        expect(await panel.evaluate(el => [el.scrollLeft, el.scrollTop])).toEqual(atEnd);
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowRight');
        await expect(page.locator(cell(total - 1))).toBeFocused();
        await fits(page, [...approach, '.mine-board-nav', '.mine-board-scroll', ...tools]);
        await page.keyboard.press('f');
        await expect(page.locator(cell(total - 1))).toHaveAttribute('data-state', 'flag');
        await page.keyboard.press('f');
        await expect(page.locator(cell(total - 1))).toHaveAttribute('data-state', 'hidden');
        await page.clock.runFor(1250);
        await expect(page.locator('#timer')).toHaveText('0 giây');
        await tap(page, cell(total - 1));
        await expect(page.locator(cell(total - 1))).toHaveAttribute('data-state', 'open');
        await page.clock.runFor(1250);
        await expect(page.locator('#timer')).toHaveText('1 giây');
        await expect(page.locator('#best-time')).toHaveText(`${saved} giây`);
        await noPageScroll(page, width);
        await tap(page, '[data-level="de"]');
        await expect(page.locator('#best-time')).toHaveText('187 giây');
        await easyBoard(page, width, false);
        await noPageScroll(page, width);
      });
    }
  });
}

for (const [width, height, colorScheme] of [
  [896, 546, 'light'], [1067, 815, 'dark'], [1082, 815, 'dark'], [1560, 918, 'light'],
]) {
  const touch = width === 896;
  test.describe('Dò mìn stable desktop at ' + width + '×' + height, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch });

    test('switching levels holds frame, rails and controls still; dense pan remains usable', async ({ page }) => {
      await open(page);
      // Ignore the unrelated, one-time page reveal before measuring click geometry.
      await expect(page.locator('main.mine-page')).toHaveCSS('transform', 'none');
      const activate = selector => tap(page, selector, touch);
      const fixed = ['.mine-layout', '.mine-nav', '.mine-stats', '.mine-field', '.mine-play-area',
        '.mine-board-scroll', '.mine-difficulty button', '.mine-hud .stat-chip',
        '.mine-input-mode button', '.game-toolbar a', '.game-toolbar button'];
      const layout = () => page.evaluate(list => list.flatMap(selector =>
        [...document.querySelectorAll(selector)].map(el => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return { selector, x, y, width, height };
        })), fixed);
      const ready = await layout();
      const start = await page.locator('#start').boundingBox();
      const easy = await easyBoard(page, width, false);
      if (height >= 815) expect(easy.width).toBeGreaterThanOrEqual(576);
      await activate('#start');
      await easyBoard(page, width, true);
      const active = await layout();

      const pane = page.locator('.mine-board-scroll');
      const pan = page.locator('.mine-board-nav');
      const right = pan.getByRole('button', { name: 'Xem các cột bên phải' });
      for (const [level, columns, seconds] of [['vua', 16, 31], ['kho', 30, 72]]) {
        const difficulty = '[data-level="' + level + '"]';
        await activate(difficulty);
        await expect(page.locator(difficulty)).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('#best-time')).toHaveText(seconds + ' giây');
        await expect(page.locator('.mine-cell')).toHaveCount(16 * columns);
        await expect(right).toHaveAttribute('aria-disabled', 'false');
        expect(await layout()).toEqual(ready);
        expect(await page.locator('#start').boundingBox()).toEqual(start);
        const nav = await pan.boundingBox();
        expect(nav.y).toBeGreaterThanOrEqual(easy.y + easy.height);
        await fits(page, ['.mine-play-area', '.mine-board-nav', '.mine-board-nav button', '#start', ...approach, ...tools]);
        await targets(page, '.mine-cell');
        await targets(page, '.mine-board-nav button');

        await activate('#start');
        await expect(page.locator(cell(0))).toBeFocused();
        expect(await layout()).toEqual(active);
        await page.keyboard.press('Shift+Tab');
        await expect(right).toBeFocused();
        expect(await right.evaluate(el => el.matches(':focus-visible'))).toBe(true);
        await page.keyboard.press('Enter');
        expect(await pane.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
        await page.keyboard.press('Tab');
        await expect(page.locator(cell(0))).toBeFocused();
        // Native focus exposes the first cell; let the existing scroll listener
        // publish the new pan-button state before clicking it with a pointer.
        await expect(right).toHaveAttribute('aria-disabled', 'false');
        for (let i = 0; i < columns && await right.getAttribute('aria-disabled') !== 'true'; i++) {
          await activate('.mine-board-nav button:last-child');
        }
        await expect(right).toHaveAttribute('aria-disabled', 'true');
        await expect(pan.locator('span')).toContainText('–' + columns + ' / ' + columns);
        expect(await pane.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
        expect(await layout()).toEqual(active);
        await noPageScroll(page, width);
        await activate('[data-game-restart]');
        await expect(page.locator(cell(0))).toBeFocused();
        await expect.poll(() => pane.evaluate(el => [el.scrollLeft, el.scrollTop])).toEqual([0, 0]);
        for (let row = 1; row < 16; row++) await page.keyboard.press('ArrowDown');
        for (let col = 1; col < columns; col++) await page.keyboard.press('ArrowRight');
        const lastCell = cell(16 * columns - 1);
        await expect(page.locator(lastCell)).toBeFocused();
        await pointAt(page, lastCell);
        await page.keyboard.press('f');
        await expect(page.locator(lastCell)).toHaveAttribute('data-state', 'flag');
        await expect(page.locator('#timer')).toHaveText('0 giây');
        expect(await layout()).toEqual(active);
        await noPageScroll(page, width);
      }
      await activate('[data-level="de"]');
      await easyBoard(page, width, false);
      expect(await layout()).toEqual(ready);
      expect(await page.locator('#start').boundingBox()).toEqual(start);
      await noPageScroll(page, width);
    });
  });
}

for (const [width, height] of [[320, 700], [568, 320], [1067, 815]]) {
  const touch = width < 800;
  test.describe('Dò mìn flag tally at ' + width + '×' + height, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme: 'dark', reducedMotion: 'reduce' });

    test('over-marking stays possible, visible and truthful before and after a loss', async ({ page }) => {
      await open(page);
      const count = page.locator('#mine-count');
      const board = page.locator('#board');
      await expect(count).toHaveAccessibleName('Cờ đã cắm trên tổng số mìn');
      await expect(count).toHaveAttribute('aria-live', 'off');
      await expect(board).toHaveAttribute('inert', '');
      await expect(count).toHaveText('0/10');
      await tap(page, '#start', touch);
      await tap(page, '[data-mine-action="flag"]', touch);
      const geometry = () => page.evaluate(() => ['.mine-hud', '.mine-flag-stat', '#board', '.mine-input-mode']
        .map(selector => {
          const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
          return [x, y, width, height];
        }));
      const before = await geometry();
      await expect(page.locator(width === 568 ? '.mine-flag-compact' : '.mine-flag-wide')).toBeVisible();

      for (let i = 0; i < 10; i++) await tap(page, cell(i), touch);
      await expect(count).toHaveText('10/10');
      await page.keyboard.press('ArrowRight');
      await expect(page.locator(cell(10))).toBeFocused();
      await page.keyboard.press('f');
      await expect(count).toHaveText('11/10');
      await expect(page.locator(cell(10))).toHaveAttribute('data-state', 'flag');
      for (let i = 11; i < 21; i++) await tap(page, cell(i), touch);
      await expect(count).toHaveText('21/10');
      await expect(page.locator('.mine-cell[data-state="flag"]')).toHaveCount(21);
      expect(await geometry()).toEqual(before);
      await fits(page, ['.mine-hud', 'label[for="mine-count"]', '#mine-count', ...approach, ...tools]);
      await noPageScroll(page, width);
      await page.clock.runFor(1250);
      await expect(page.locator('#timer')).toHaveText('0 giây');

      // Keep the pre-loss tally, including flags rendered as wrong at reveal.
      await tap(page, cell(19), touch);
      await expect(count).toHaveText('20/10');
      await tap(page, '[data-mine-action="reveal"]', touch);
      await tap(page, cell(80), touch);
      await expect(page.locator(cell(80))).toHaveAttribute('data-state', 'open');
      await page.clock.runFor(1250);
      await expect(page.locator('#timer')).toHaveText('1 giây');
      await tap(page, cell(19), touch);
      await expect(page.locator('#game-status')).toHaveText('Bạn đã mở trúng mìn!');
      await expect(board).toHaveAttribute('inert', '');
      await expect(count).toHaveText('20/10');
      expect(await page.locator('.mine-cell:is([data-state="flag"], [data-state="wrong"])').count()).toBe(20);
      await page.keyboard.press('f');
      await expect(count).toHaveText('20/10');
      await expect(page.locator('#best-time')).toHaveText('187 giây');

      await tap(page, '#start', touch);
      await expect(count).toHaveText('0/10');
      await expect(page.locator(cell(0))).toBeFocused();
      await page.keyboard.press('f');
      await expect(count).toHaveText('1/10');
      await tap(page, '[data-level="vua"]', touch);
      await expect(count).toHaveText('0/40');
      await expect(board).toHaveAttribute('inert', '');
      await tap(page, '[data-level="kho"]', touch);
      await expect(count).toHaveText('0/99');
      const maxText = await count.evaluate(output => {
        // Measure the maximum-width value only; game state is not changed.
        const old = output.value;
        const before = output.parentElement.getBoundingClientRect().height;
        try {
          output.value = '480/99';
          const box = output.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(output);
          const lines = [...range.getClientRects()];
          return {
            lines: lines.length,
            fits: lines.every(line => line.left >= box.left && line.right <= box.right),
            sameHeight: output.parentElement.getBoundingClientRect().height === before,
          };
        } finally {
          output.value = old;
        }
      });
      expect(maxText).toEqual({ lines: 1, fits: true, sameHeight: true });
      await expect(count).toHaveText('0/99');
    });
  });
}

test.describe('Dò mìn fair Easy victory and real fullscreen', () => {
  test.use({ viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('native safe cells win and write only the active difficulty record', async ({ page }) => {
    await open(page);
    await tap(page, '#sound-toggle');
    await tap(page, '#start');
    await tap(page, cell(80));
    await page.clock.runFor(2250);
    for (let i = 0; i < 80; i++) {
      if (!seededMines.has(i) && await page.locator(cell(i)).getAttribute('data-state') === 'hidden') await tap(page, cell(i));
    }
    await expect(page.locator('#game-status')).toHaveText('Bạn thắng! Hoàn thành trong 2 giây.');
    await expect(page.locator('#mine-count')).toHaveText('10/10');
    await expect(page.locator('.mine-cell[data-state="flag"]')).toHaveCount(10);
    await expect(page.locator('#best-time')).toHaveText('2 giây');
    await fits(page, ['#start', '#game-status', '.game-end-links a', ...approach]);
    await expect(page.locator('#start')).toBeFocused();
    for (const selector of ['[data-game-next]', '.game-end-links a:last-child', '#sound-toggle', '.game-fullscreen']) {
      await page.keyboard.press('Tab');
      await expect(page.locator(selector)).toBeFocused();
    }
    expect(await page.evaluate(() => ['de', 'vua', 'kho'].map(l => localStorage.getItem('tobirift-do-min-best-' + l)))).toEqual(['2', '31', '72']);
    await noPageScroll(page, 568);
  });

  test('fullscreen exit returns the same fully tappable board and utility controls', async ({ page }) => {
    await open(page, { stoppedClock: false });
    await tap(page, '.game-fullscreen');
    await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
    await tap(page, '#start');
    await easyBoard(page, 568, true);
    await tap(page, '.game-fullscreen');
    await expect(page.getByRole('button', { name: 'Toàn màn hình' })).toBeVisible();
    await page.waitForFunction(() => document.fullscreenElement === null);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await easyBoard(page, 568, true);
    await fits(page, [...approach, ...tools]);
    await tap(page, cell(80));
    await expect(page.locator(cell(80))).toHaveAttribute('data-state', 'open');
    await noPageScroll(page, 568);
  });
});

for (const [width, height, compact, colorScheme] of [
  [320, 700, true, 'light'], [390, 844, true, 'dark'], [568, 320, true, 'dark'], [640, 360, true, 'light'],
  [896, 546, true, 'light'], [1067, 705, false, 'dark'], [1067, 815, false, 'dark'],
  [1082, 815, false, 'light'], [1560, 918, false, 'dark'],
]) {
  test.describe('Dò mìn in-place help at ' + width + '×' + height, () => {
    const touch = width < 700;
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme, reducedMotion: 'reduce' });

    test('opens help without scrolling and resumes the same board', async ({ page }) => {
      await open(page);
      const guide = page.locator('#game-guide');
      const link = page.locator('.mine-identity .game-guide-link');
      await expect(link).toHaveAttribute('href', '#game-guide');
      await expect(page.locator('#board')).toHaveAttribute('aria-describedby', 'game-hint');
      const frame = await page.locator('.mine-play-area').boundingBox();

      await tap(page, '.mine-identity .game-guide-link', touch);
      const hint = guide.locator('#game-hint');
      await expect(hint).toBeVisible();
      await expect(hint).toContainText('Lần mở đầu luôn an toàn');
      await expect(hint).toContainText('Dùng Mở ô hoặc Cắm / gỡ cờ khi nhấp, chạm hay nhấn Enter/phím cách.');
      await expect(hint).toContainText('Chơi lại giữ chế độ.');
      if (compact) {
        const dialog = page.getByRole('dialog', { name: 'Cách chơi', exact: true });
        const close = dialog.getByRole('button', { name: 'Đóng', exact: true });
        await expect(dialog).toBeVisible();
        await expect(close).toBeFocused();
        // Native dialogs are in the top layer, in front of the sticky header.
        const inViewport = await dialog.evaluate(el => {
          const r = el.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
        });
        expect(inViewport).toBe(true);
        await pointAt(page, '.mine-guide-dialog button');
        await targets(page, '.mine-guide-dialog button');
        expect(await dialog.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
        await noPageScroll(page, width);
        if (touch) await tap(page, '.mine-guide-dialog button', true);
        else await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(link).toBeFocused();
      } else {
        await expect(guide).toBeFocused();
        await fits(page, ['#game-guide']);
        await expect(page.locator('.mine-guide-dialog')).toBeHidden();
      }
      await expect(page.locator('#game-hint')).toHaveCount(1);
      expect(await page.locator('.mine-play-area').boundingBox()).toEqual(frame);
      await noPageScroll(page, width);
      await tap(page, '#start', touch);
      await tap(page, cell(0), touch);
      await expect(page.locator(cell(0))).toHaveAttribute('data-state', 'open');
      await page.clock.runFor(1250);
      await expect(page.locator('#timer')).toHaveText('1 giây');

      const flagMode = '[data-mine-action="flag"]';
      await tap(page, flagMode, touch);
      await tap(page, '[data-game-restart]', touch);
      await expect(page.locator(flagMode)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#mine-count')).toHaveText('0/10');
      await expect(page.locator(cell(0))).toHaveAttribute('data-state', 'hidden');
      if (touch) {
        await tap(page, cell(0), true);
      } else {
        await expect(page.locator(cell(0))).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.locator('#mine-count')).toHaveText('1/10');
        await page.keyboard.press('Space');
        await expect(page.locator('#mine-count')).toHaveText('0/10');
        await page.keyboard.press('Enter');
      }
      await expect(page.locator(cell(0))).toHaveAttribute('data-state', 'flag');
      await expect(page.locator('#mine-count')).toHaveText('1/10');
      await expect(page.locator('#timer')).toHaveText('0 giây');
      expect(await page.locator('.mine-play-area').boundingBox()).toEqual(frame);
      await noPageScroll(page, width);
    });
  });
}

test('Dò mìn compact help preserves direct links to the inline guide', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path + '#game-guide');
  await expect(page.locator('#game-guide')).toBeVisible();
  await expect(page.locator('#game-hint')).toHaveCount(1);
  await expect(page.locator('.mine-guide-dialog')).toBeHidden();
  await expect(page).toHaveURL(/#game-guide$/);
});
