const { test, expect } = require('@playwright/test');

const path = '/games/2048.html';
const key = 'tobirift-2048-best';
const boardId = '#board-2048';
const buttons = '#controls-2048 button';
const primary = [boardId, '.hud', '#score', '#best', buttons, '#restart', '.game-fullscreen', '.game-guide-link'];

async function fits(page, selectors) {
  const clipped = await page.evaluate(selectors => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    return selectors.flatMap(sel => {
      const found = [...document.querySelectorAll(sel)];
      if (!found.length) return [sel];
      return found.flatMap(el => {
        const { top, bottom, left, right, width, height } = el.getBoundingClientRect();
        return width > 0 && height > 0 && left >= -.5 && right <= innerWidth + .5 &&
          top >= header - .5 && bottom <= innerHeight + .5
          ? [] : [`${sel}: ${[left, top, right, bottom].map(Math.round).join(', ')}; header ${header}`];
      });
    });
  }, selectors);
  expect(clipped, 'full board, stats and required controls fit before scrolling').toEqual([]);
}

async function center(page, selector) {
  const point = await page.locator(selector).evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const cx = x + width / 2;
    const cy = y + height / 2;
    return { x: cx, y: cy, hit: el.contains(document.elementFromPoint(cx, cy)) };
  });
  expect(point.hit, selector).toBe(true);
  return { x: point.x, y: point.y };
}

async function tap(page, selector) {
  const { x, y } = await center(page, selector);
  await page.touchscreen.tap(x, y);
}

async function stableFonts(page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function record(page) {
  return page.evaluate(key => localStorage.getItem(key), key);
}

async function square(page, width, { centered = true, playing = true } = {}) {
  await fits(page, [boardId, '.board-2048-grid i']);
  const b = await page.locator(boardId).boundingBox();
  expect(b.width).toBeCloseTo(b.height, 1);
  if (centered) expect(Math.abs(b.x + b.width / 2 - width / 2)).toBeLessThan(1);
  const cells = await page.locator('.board-2048-grid i').evaluateAll(nodes => nodes.map(el => {
    const b = el.getBoundingClientRect();
    const board = el.closest('#board-2048');
    return [b.width, b.height, board.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))];
  }));
  expect(cells).toHaveLength(16);
  expect(cells.every(([w, h, hit]) => w >= 44 && h >= 44 && (!playing || hit))).toBe(true);
  return b;
}

async function labelsFit(page, selectors) {
  for (const selector of selectors) {
    const ok = await page.locator(selector).evaluate(el => {
      const bounds = el.getBoundingClientRect();
      const text = document.createRange();
      text.selectNodeContents(el);
      return [...text.getClientRects()].filter(r => r.width > 0).every(r =>
        r.left >= bounds.left - .5 && r.right <= bounds.right + .5 &&
        r.top >= bounds.top - .5 && r.bottom <= bounds.bottom + .5);
    });
    expect(ok, selector).toBe(true);
  }
}

async function swipeLeft(page, context, b) {
  const session = await context.newCDPSession(page);
  const y = b.y + b.height * .375;
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width * .8, y }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: b.x + b.width * .2, y }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await session.detach();
  }
}

for (const [width, height, colorScheme] of [
  [568, 320, 'dark'], [640, 360, 'light'], [640, 497, 'dark'], [767, 390, 'dark'],
  [768, 390, 'light'], [844, 390, 'dark'], [1280, 500, 'light'],
]) {
  test.describe(`2048 landscape ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

    test('opens at top, merges through a true native swipe, uses all four targets, and restarts', async ({ page, context }) => {
      await page.addInitScript(() => {
        // First available squares; each spawned tile is an ordinary 2.
        let call = 0;
        Math.random = () => call++ % 2 ? .5 : 0;
      });
      await page.goto(path);
      await stableFonts(page);
      await expect(page.locator('#overlay-action')).toBeFocused();
      await expect(page.locator('#overlay-action')).toHaveText('Bắt đầu');
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await fits(page, [...primary, '#overlay-action', '#game-title']);
      const category = page.locator('.game-2048').getByRole('link', { name: 'Xếp số', exact: true });
      await expect(category).toHaveAttribute('href', '/games/?cat=X%E1%BA%BFp+s%E1%BB%91#game-library-title');
      await expect(page.locator('.game-guide-link')).toHaveAttribute('href', '#game-guide');
      await labelsFit(page, ['.game-toolbar-library', '.game-guide-link', '.game-meta .game-category-link']);
      const ready = await square(page, width, { playing: false });

      await tap(page, '#overlay-action');
      await expect(page.locator(boardId)).toBeFocused();
      expect(await square(page, width)).toEqual(ready);
      await fits(page, primary);
      const pad = await page.locator(buttons).evaluateAll(list => list.map(el => {
        const { width, height } = el.getBoundingClientRect();
        return [width, height, !el.disabled];
      }));
      expect(pad).toHaveLength(4);
      expect(pad.every(([w, h, enabled]) => w >= 44 && h >= 44 && enabled)).toBe(true);
      expect(Math.max(...pad.map(([w]) => w)) - Math.min(...pad.map(([w]) => w))).toBeLessThan(.25);

      await swipeLeft(page, context, ready);
      await expect(page.locator('#score')).toHaveText('4');
      await expect(page.locator('#best')).toHaveText('4');
      await expect(page.locator('#tiles-2048 [data-value="4"]')).toHaveCount(1);
      expect(await record(page)).toBe('4');
      const beforeKeyboard = await page.locator('#board-description').textContent();
      await page.keyboard.press('s');
      await expect(page.locator('#board-description')).not.toHaveText(beforeKeyboard);
      for (const direction of ['left', 'up', 'down', 'right']) await tap(page, `${buttons}[data-move="${direction}"]`);
      const persisted = await record(page);
      await tap(page, '#restart');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#board-2048')).toBeFocused();
      await expect(page.locator('#tiles-2048 .tile-2048')).toHaveCount(2);
      expect(await record(page)).toBe(persisted);
      await fits(page, primary);
      expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth])).toEqual([0, width]);
    });
  });
}

async function seededBoard(page, values) {
  await page.route(url => url.pathname === '/src/features/game-2048/game-2048.js' && !url.search, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export * from './game-2048.js?landscape=real';
      import { createTile } from './game-2048.js?landscape=real';
      export function newGame() { return ${JSON.stringify(values)}.map(row => row.map(value => value ? createTile(value) : null)); }
    `,
  }));
  await page.addInitScript(() => Math.random = () => .5);
}

async function resultTabOrder(page, fullscreenBox, { canContinue = false } = {}) {
  await expect(page.locator('#restart')).toBeHidden();
  await expect(page.locator('.game-toolbar-library')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
  expect(await page.locator('.game-fullscreen').boundingBox()).toEqual(fullscreenBox);
  await expect(page.locator('#overlay-action')).toBeFocused();
  const order = ['[data-game-next]', '.game-end-links a:last-child', '.game-fullscreen'];
  if (canContinue) order.unshift('#overlay-secondary');
  for (const selector of order) {
    await page.keyboard.press('Tab');
    await expect(page.locator(selector)).toBeFocused();
  }
}

test.describe('2048 shortest landscape result and fullscreen', () => {
  test.use({ viewport: { width: 568, height: 320 }, colorScheme: 'dark', isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('2048 victory freezes, offers visible continue and replay, and does not lose stored best', async ({ page }) => {
    await seededBoard(page, [[1024, 1024, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    await page.goto(path);
    await stableFonts(page);
    const fullscreenBox = await page.locator('.game-fullscreen').boundingBox();
    await tap(page, '#overlay-action');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#overlay-title')).toHaveText('Bạn thắng!');
    await expect(page.locator('#overlay-secondary')).toHaveText('Chơi tiếp');
    await expect(page.locator('#score')).toHaveText('2048');
    await expect(page.locator('#overlay-action')).toBeFocused();
    await expect.poll(() => record(page)).toBe('2048');
    const frozen = await page.locator('#board-description').textContent();
    // ArrowDown on the result button is native page scrolling, outside the board.
    await page.keyboard.press('s');
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator('#board-description')).toHaveText(frozen);
    await fits(page, [...primary, '#overlay-action', '#overlay-secondary', '#overlay-title', '#overlay-sub', '.game-end-links a']);
    await labelsFit(page, ['#overlay-action', '#overlay-secondary', '#overlay-sub', '.game-end-links a:nth-child(1)', '.game-end-links a:nth-child(2)']);
    await resultTabOrder(page, fullscreenBox, { canContinue: true });
    await tap(page, '#overlay-secondary');
    await expect(page.locator(boardId)).toBeFocused();
    await expect(page.locator('#restart')).toBeVisible();
    await expect(page.locator('.game-toolbar-library')).toBeVisible();
    await tap(page, '#controls-2048 button[data-move="down"]');
    await expect(page.locator('#board-description')).not.toHaveText(frozen);
    await tap(page, '#restart');
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best')).toHaveText('2048');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('loss and replay keep full result links inside the square', async ({ page }) => {
    await seededBoard(page, [[2, 2, 8, 16], [16, 32, 8, 32], [8, 16, 32, 8], [16, 32, 8, 16]]);
    await page.goto(path);
    await stableFonts(page);
    const fullscreenBox = await page.locator('.game-fullscreen').boundingBox();
    await tap(page, '#overlay-action');
    await tap(page, '#controls-2048 button[data-move="left"]');
    await expect(page.locator('#overlay-title')).toHaveText('Hết nước đi!');
    await expect(page.locator('#score')).toHaveText('4');
    await expect(page.locator('#overlay-secondary')).toBeHidden();
    await fits(page, [...primary, '#overlay-action', '#overlay-title', '#overlay-sub', '.game-end-links a']);
    for (const selector of ['.game-end-links a:nth-child(1)', '.game-end-links a:nth-child(2)']) await center(page, selector);
    expect(await page.locator('#game-overlay').evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await resultTabOrder(page, fullscreenBox);
    await tap(page, '#overlay-action');
    await expect(page.locator(boardId)).toBeFocused();
    await expect(page.locator('#restart')).toBeVisible();
    await expect(page.locator('.game-toolbar-library')).toBeVisible();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best')).toHaveText('4');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('real fullscreen and exit preserve the usable square and toolbar replay', async ({ page }) => {
    await page.goto(path);
    await stableFonts(page);
    await tap(page, '.game-fullscreen');
    await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
    await tap(page, '#overlay-action');
    await square(page, 568);
    await fits(page, primary);
    await tap(page, '.game-fullscreen');
    await expect(page.getByRole('button', { name: 'Toàn màn hình' })).toBeVisible();
    await page.waitForFunction(() => document.fullscreenElement === null);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await square(page, 568);
    await fits(page, primary);
    await tap(page, '#restart');
    await expect(page.locator(boardId)).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});
