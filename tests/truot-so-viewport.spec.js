const { test, expect } = require('@playwright/test');

const route = '/games/truot-so.html';
const recordKey = 'tobirift-truot-so-best';
const stats = ['#score', '#time', '#best-score', '#best-time'];
const tile = index => `#board > button:nth-child(${index + 1})`;
const initial = ['9', '5', '1', '4', '', '6', '2', '8', '13', '10', '3', '11', '14', '15', '7', '12'];
// The inverse of seed 15's 17 legal scramble steps, beginning with the formerly inaccessible tile 9.
const solve = [0, 1, 2, 6, 10, 14, 13, 12, 8, 4, 0, 1, 2, 6, 10, 11, 15];
const arrows = new Map([[-4, 'ArrowDown'], [4, 'ArrowUp'], [-1, 'ArrowRight'], [1, 'ArrowLeft']]);

async function seed(page, { savedRecord = true, virtualClock = true } = {}) {
  await page.addInitScript(({ key, save }) => {
    let state = 15;
    Math.random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    if (save) localStorage.setItem(key, '{"moves":15,"elapsed":5999900}');
  }, { key: recordKey, save: savedRecord });
  if (virtualClock) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
}

async function inside(page, selectors) {
  const out = await page.evaluate(list => {
    const head = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    return list.flatMap(selector => {
      const el = document.querySelector(selector);
      if (!el) return [selector];
      const r = el.getBoundingClientRect();
      return r.width && r.height && r.left >= 0 && r.right <= innerWidth + .5 &&
        r.top >= head - .5 && r.bottom <= innerHeight + .5
        ? []
        : [`${selector} (${[r.left, r.top, r.right, r.bottom].map(Math.round).join(', ')}; header ${head})`];
    });
  }, selectors);
  expect(out, 'essential controls and puzzle fit without scrolling').toEqual([]);
}

async function tap(page, selector, touch) {
  const { x, y, hit } = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
  });
  expect(hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function verifyTiles(page, width) {
  const board = await page.locator('#board').boundingBox();
  expect(Math.abs(board.width - board.height)).toBeLessThan(.25);
  expect(Math.abs(board.x + board.width / 2 - width / 2)).toBeLessThan(1);
  expect(board.width).toBeGreaterThanOrEqual(width === 1560 ? 430 : width === 640 ? 260 : 204);
  const cells = await page.locator('#board > button').evaluateAll(list => list.map(el => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return [width, height, el.disabled || el === document.elementFromPoint(left + width / 2, top + height / 2)];
  }));
  expect(cells).toHaveLength(16);
  expect(cells.every(([w, h, hit]) => w >= 44 && h >= 44 && Math.abs(w - h) < .25 && hit)).toBe(true);
  expect(Math.max(...cells.map(c => c[0])) - Math.min(...cells.map(c => c[0]))).toBeLessThan(.25);
  return board;
}

async function verifyTimeFits(page) {
  const lines = await page.locator('#time, #best-time').evaluateAll(list => list.map(el => {
    const text = document.createRange();
    text.selectNodeContents(el);
    return [...text.getClientRects()].filter(rect => rect.width > 0).length;
  }));
  expect(lines, 'clock and timed record stay on one line').toEqual([1, 1]);
}

for (const [width, height, colorScheme] of [
  [320, 640, 'light'], [320, 700, 'dark'], [390, 844, 'light'], [568, 320, 'dark'],
  [640, 360, 'light'], [640, 497, 'dark'], [800, 600, 'light'], [844, 390, 'dark'],
  [895, 570, 'light'], [896, 570, 'dark'], [1560, 918, 'dark'],
]) {
  const touch = width < 1000;
  test.describe(`Trượt số ${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    test('plays the full board, wins, and restarts without scrolling', async ({ page }) => {
      await seed(page);
      await page.goto(route);
      await expect(page.locator('#start')).toBeEnabled();
      const board = page.locator('#board');
      const cells = board.locator('button');
      await expect(cells).toHaveText(initial);
      await expect(page.locator('#best-time')).toHaveText('99:59,9');
      await verifyTimeFits(page);
      await inside(page, ['#game-title', '#start', '#board', '.game-guide-link', '.game-fullscreen', ...stats]);
      await expect(page.locator('.truot-so').getByRole('link', { name: 'Xếp hình', exact: true })).toHaveAttribute('href', '/games/?cat=X%E1%BA%BFp+h%C3%ACnh#game-library-title');
      await expect(page.locator('.game-guide-link')).toHaveAttribute('href', '#game-guide');
      const ready = await board.boundingBox();

      await tap(page, '#start', touch);
      await expect(board).toBeFocused();
      expect(await verifyTiles(page, width)).toEqual(ready);
      await inside(page, ['#board', '#shuffle', '#replay', '.game-fullscreen', ...stats]);
      const actions = await page.locator('.game-actions button').evaluateAll(list => list.map(el => {
        const { width, height } = el.getBoundingClientRect();
        return [width, height];
      }));
      expect(actions.every(([w, h]) => w >= 44 && h >= 44)).toBe(true);
      expect(Math.abs(actions[0][0] - actions[1][0])).toBeLessThan(.25);
      await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);

      await tap(page, tile(3), touch); // Non-neighbor, and modifiers must not slide a tile.
      await page.keyboard.press('Control+ArrowDown');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(cells).toHaveText(initial);
      await expect(page.locator(tile(0))).toHaveText('9');
      await expect(page.locator(tile(0))).toHaveAttribute('aria-disabled', 'false');
      await tap(page, tile(0), touch);
      await expect(page.locator('#score')).toHaveText('1');
      await expect(page.locator(tile(0))).toHaveAttribute('aria-hidden', 'true');
      await expect(page.locator(tile(4))).toHaveText('9');
      await page.clock.runFor(1350);
      await expect(page.locator('#time')).toHaveText('00:01,3');
      await verifyTimeFits(page);
      let blank = 0;
      for (const index of solve.slice(1)) {
        await page.keyboard.press(arrows.get(index - blank));
        blank = index;
      }
      await expect(page.locator('#game-status')).toHaveText('Bạn thắng! 17 bước trong 00:01,3.');
      await expect(board).toHaveAttribute('inert', '');
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(page.locator('[data-game-next]')).toBeVisible();
      await inside(page, ['#board', '#start', '#shuffle', '.game-fullscreen', ...stats]);
      await page.clock.runFor(400);
      await expect(page.locator('#time')).toHaveText('00:01,3');
      expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), recordKey)).toEqual({ moves: 15, elapsed: 1350 });
      await expect(page.locator('#best-score')).toHaveText('15');
      await expect(page.locator('#best-time')).toHaveText('00:01,3');
      await verifyTimeFits(page);

      await tap(page, '#start', touch);
      await expect(cells).toHaveText(initial);
      await expect(board).toBeFocused();
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#time')).toHaveText('00:00,0');
      await tap(page, tile(0), touch);
      await tap(page, '#replay', touch);
      await expect(cells).toHaveText(initial);
      await expect(board).toBeFocused();
      await tap(page, '#shuffle', touch);
      await expect(cells).not.toHaveText(initial);
      const newBoard = await cells.allTextContents();
      const numbers = newBoard.filter(Boolean).map(Number);
      expect(numbers.slice().sort((a, b) => a - b)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
      const inversions = numbers.reduce((sum, n, i) => sum + numbers.slice(i + 1).filter(other => other < n).length, 0);
      const blankRowFromBottom = 4 - Math.floor(newBoard.indexOf('') / 4);
      expect((inversions + blankRowFromBottom) % 2, 'new board remains solvable').toBe(1);
      await tap(page, '#replay', touch);
      await expect(cells).toHaveText(newBoard);
      await inside(page, ['#board', '#shuffle', '#replay', ...stats]);
      expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth])).toEqual([0, width]);
    });
  });
}

test.describe('Trượt số short landscape', () => {
  test.use({ viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('late module preserves square, disabled Start, category and fallback guide', async ({ page }) => {
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    await page.route('**/src/features/shared/game-common.js', async req => {
      await hold;
      await req.continue();
    });
    try {
      await page.goto(route, { waitUntil: 'commit' });
      await expect(page.locator('#start')).toBeDisabled();
      await expect(page.locator('#game-status')).toHaveText('Đang tải bàn trượt…');
      await inside(page, ['#board', '#start', '.game-category-link', '.truot-so-guide-fallback', ...stats]);
      await tap(page, '.truot-so-guide-fallback', true);
      await expect(page.locator('#game-hint')).toBeFocused();
    } finally {
      release();
    }
    await expect(page.locator('#start')).toBeEnabled();
    await expect(page.locator('#board > button')).toHaveCount(16);
    await expect(page.locator('.truot-so-guide-fallback')).toBeHidden();
    await expect(page.locator('.game-guide-link')).toHaveCount(1);
  });

  test('real mobile-layout fullscreen and exit preserve focusable, usable board', async ({ page }) => {
    // Fullscreen and native touch dispatch use the browser clock, not the game's test timer.
    await seed(page, { savedRecord: false, virtualClock: false });
    await page.goto(route);
    await tap(page, '.game-fullscreen', true);
    await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
    await tap(page, '#start', true);
    await verifyTiles(page, 568);
    await tap(page, tile(0), true);
    await expect(page.locator('#score')).toHaveText('1');
    await tap(page, '.game-fullscreen', true);
    await expect(page.getByRole('button', { name: 'Toàn màn hình' })).toBeVisible();
    await page.waitForFunction(() => document.fullscreenElement === null);
    // Once the DOM has exited, let the browser present the restored touch viewport.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await inside(page, ['#board', '#shuffle', '#replay', '.game-fullscreen', ...stats]);
    await verifyTiles(page, 568);
    const replay = page.locator('#replay');
    await replay.evaluate(button => {
      button.addEventListener('click', event => {
        button.dataset.trustedTap = String(event.isTrusted && event.pointerType === 'touch');
      }, { once: true });
    });
    await tap(page, '#replay', true);
    await expect(replay).toHaveAttribute('data-trusted-tap', 'true');
    await expect(page.locator('#board')).toBeFocused();
    await expect(page.locator('#score')).toHaveText('0');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});
