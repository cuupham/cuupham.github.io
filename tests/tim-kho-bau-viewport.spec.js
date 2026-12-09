const { test, expect } = require('@playwright/test');

const path = '/games/tim-kho-bau.html';
const bestKey = 'tobirift:tim-kho-bau:best';
const cell = index => `#board [data-index="${index}"]`;
const draws = [.98828125, .8452380952380952, .11693548387096774, .036885245901639344, .9875];

async function open(page, navigation = {}) {
  await page.addInitScript(({ draws, bestKey }) => {
    let next = 0;
    Math.random = () => draws[next++ % draws.length];
    localStorage.setItem(bestKey, '400');
  }, { draws, bestKey });
  await page.goto(path, navigation);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#board button')).toHaveCount(64);
}

function measure(page, selector) {
  return page.locator(selector).first().evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    const header = document.querySelector('.site-header');
    const top = document.fullscreenElement || header.contains(el) ? 0 : header.getBoundingClientRect().bottom;
    return {
      x, y, left: r.left, top: r.top, right: r.right, bottom: r.bottom,
      width: r.width, height: r.height,
      inView: r.left >= -.1 && r.right <= innerWidth + .1 && r.top >= top - .1 &&
        r.bottom <= innerHeight + .1 && r.width > 0 && r.height > 0,
      hit: el.contains(document.elementFromPoint(x, y)),
    };
  });
}

async function press(page, selector, touch = false) {
  const bounds = await measure(page, selector);
  expect(bounds.inView && bounds.hit, `${selector}: ${JSON.stringify(bounds)}`).toBe(true);
  if (touch) await page.touchscreen.tap(bounds.x, bounds.y);
  else await page.mouse.click(bounds.x, bounds.y);
}

async function fullBoard(page, viewport, { active = false, atTop = true } = {}) {
  const board = await measure(page, '#board');
  expect(board.inView).toBe(true);
  expect(board.width).toBeCloseTo(board.height, 0);
  expect(board.x).toBeCloseTo(viewport.width / 2, 0);
  if (atTop) expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
  for (const selector of ['#score', '#found', '#digs', '#best']) expect((await measure(page, selector)).inView).toBe(true);

  const tiles = await page.locator('#board button').evaluateAll((items, active) => {
    const header = document.querySelector('.site-header');
    const top = document.fullscreenElement ? 0 : header.getBoundingClientRect().bottom;
    return items.map(tile => {
      const r = tile.getBoundingClientRect();
      const fullyInView = r.top >= top - .1 && r.bottom <= innerHeight + .1 &&
        r.left >= -.1 && r.right <= innerWidth + .1;
      const hit = tile.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      let textFits = true;
      if (tile.textContent) {
        const range = document.createRange();
        range.selectNodeContents(tile);
        const text = range.getBoundingClientRect();
        textFits = text.left >= r.left - .1 && text.right <= r.right + .1;
      }
      return { index: tile.dataset.index, fullyInView, hit, textFits, text: tile.textContent,
        minSide: Math.min(r.width, r.height), y: r.y };
    });
  }, active);
  expect(tiles).toHaveLength(64);
  expect(tiles.filter(tile => !tile.fullyInView || (active && !tile.hit) || tile.minSide < 30 || !tile.textFits))
    .toEqual([]);
  return board;
}

const go = (page, horizontal, vertical) => (async () => {
  for (let n = 0; n < Math.abs(horizontal); n++) await page.keyboard.press(horizontal > 0 ? 'ArrowRight' : 'ArrowLeft');
  for (let n = 0; n < Math.abs(vertical); n++) await page.keyboard.press(vertical > 0 ? 'ArrowDown' : 'ArrowUp');
})();

async function openAndStart(page, touch) {
  await open(page);
  await press(page, '#start', touch);
  await expect(page.locator(cell(0))).toBeFocused();
}

async function confirmFeedback(page, text) {
  await expect(page.locator('#round-status')).toContainText(text);
  expect((await measure(page, '#round-status')).inView).toBe(true);
}

async function twoFinds(page, touch) {
  if (touch) {
    await press(page, cell(62), true);
  } else {
    await go(page, 6, 7);
    await expect(page.locator(cell(62))).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator(cell(62))).toHaveText('Nóng');
  await expect(page.locator(cell(62))).toHaveAttribute('aria-label', /Nóng\. Rương gần nhất cách 1 ô/);
  await confirmFeedback(page, 'Nóng!');
  await expect(page.locator('#digs')).toHaveText('19');
  if (touch) await press(page, cell(47), true);
  else {
    await go(page, 1, -2);
    await page.keyboard.press('Space');
  }
  await expect(page.locator(cell(47))).toHaveText('Ấm');
  await confirmFeedback(page, 'Ấm!');
  await expect(page.locator('#digs')).toHaveText('18');
  if (touch) await press(page, cell(63), true);
  else {
    await go(page, 0, 2);
    await page.keyboard.press('Enter');
  }
  await expect(page.locator(cell(63))).toHaveAttribute('data-state', 'found');
  await expect(page.locator(cell(62))).toHaveText('Nóng');
  await expect(page.locator(cell(47))).toHaveText('Ấm');
  await confirmFeedback(page, '+100 điểm');
  if (touch) await press(page, cell(54), true);
  else {
    await go(page, -1, -1);
    await page.keyboard.press('Space');
  }
  await expect(page.locator(cell(62))).toHaveText('Lạnh');
  await expect(page.locator(cell(47))).toHaveText('Lạnh');
  await confirmFeedback(page, 'Gợi ý đã cập nhật');
  await expect(page.locator('#digs')).toHaveText('18');
  await expect(page.locator('#found')).toHaveText('2 / 5');
  await expect(page.locator('#score')).toHaveText('200');
  await expect(page.locator('#best')).toHaveText('400');
}

for (const [width, height] of [[320,700],[390,844],[640,360],[844,390],[1560,918]]) {
  const touch = width < 1000;
  const viewport = { width, height };
  test.describe(`Tìm kho báu ${width}×${height}`, () => {
    test.use({ viewport, isMobile: touch, hasTouch: touch, colorScheme: width === 390 ? 'light' : 'dark', reducedMotion: 'reduce' });

    test('the centered whole board, labeled legend, feedback and visible win/replay keep the real rules', async ({ page }) => {
      await open(page);
      const area = await fullBoard(page, viewport);
      if (width === 1560) expect(area.width).toBe(640);
      if (width === 320) expect(area.width).toBe(320);
      if (width >= 640) {
        expect((await measure(page, '.tim-kho-bau-hud')).right).toBeLessThan(area.left);
        expect((await measure(page, '#round-status')).left).toBeGreaterThan(area.right);
      }
      expect((await measure(page, '#game-legend')).inView).toBe(true);
      await expect(page.locator('#game-legend li')).toHaveText(['Nóng 1 ô', 'Ấm 2 ô', 'Lạnh từ 3 ô']);

      await press(page, '#start', touch);
      await expect(page.locator(cell(0))).toBeFocused();
      await fullBoard(page, viewport, { active: true });
      await expect(page.locator('#digs')).toHaveText('20');
      await twoFinds(page, touch);
      await fullBoard(page, viewport, { active: true });

      if (touch) {
        for (const index of [9, 5, 0]) await press(page, cell(index), true);
      } else {
        await go(page, -5, -5);
        await page.keyboard.press('Enter'); // 9
        await go(page, 4, -1);
        await page.keyboard.press('Space'); // 5
        await go(page, -5, 0);
        await page.keyboard.press('Enter'); // 0
      }
      await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
      await expect(page.locator('#score')).toHaveText('500');
      await expect(page.locator('#digs')).toHaveText('18');
      await expect(page.locator('#best')).toHaveText('500');
      await expect(page.locator('#board [data-state="dug"]')).toHaveCount(2);
      await expect(page.locator('#board [data-state="revealed"]')).toHaveCount(0);
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('500');
      await expect(page.locator('#restart')).toBeFocused();
      expect((await measure(page, '#restart')).inView).toBe(true);
      expect((await measure(page, '#restart')).height).toBeGreaterThanOrEqual(44);
      await fullBoard(page, viewport, { active: true });

      await page.keyboard.press('Shift+Tab');
      await expect(page.locator(cell(0))).toBeFocused();
      await go(page, 7, 7);
      await expect(page.locator(cell(63))).toBeFocused();
      expect((await measure(page, cell(63))).inView).toBe(true);
      await page.keyboard.press('Space');
      await expect(page.locator('#score')).toHaveText('500');
      await page.keyboard.press('Tab');
      await expect(page.locator('#restart')).toBeFocused();
      await press(page, '#restart', touch);
      await expect(page.locator(cell(0))).toBeFocused();
      await fullBoard(page, viewport, { active: true });
      await expect(page.locator('#board [data-state="covered"]')).toHaveCount(64);
      await expect(page.locator('#digs')).toHaveText('20');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('500');
    });
  });
}

test.describe('Tìm kho báu short-landscape edge cases', () => {
  const viewport = { width: 640, height: 360 };
  test.use({ viewport, hasTouch: true, isMobile: true, colorScheme: 'dark', reducedMotion: 'reduce' });

  test('only misses consume digs; a loss reveals only the three unclaimed chests', async ({ page }) => {
    await openAndStart(page, true);
    await twoFinds(page, true);
    const misses = Array.from({ length: 64 }, (_, index) => index)
      .filter(index => ![0,5,9,47,54,62,63].includes(index)).slice(0,18);
    for (const index of misses) await press(page, cell(index), true);
    await expect(page.locator('#game-status')).toHaveText('Hết lượt đào!');
    await expect(page.locator('#digs')).toHaveText('0');
    await expect(page.locator('#score')).toHaveText('200');
    await expect(page.locator('#best')).toHaveText('400');
    await expect(page.locator(cell(62))).toHaveText('Lạnh');
    await expect(page.locator(cell(47))).toHaveText('Lạnh');
    const revealed = await page.locator('[data-state="revealed"]').evaluateAll(tiles =>
      tiles.map(tile => Number(tile.dataset.index)));
    expect(revealed).toEqual([0,5,9]);
    await fullBoard(page, viewport, { active: true });
    await expect(page.locator('#restart')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator(cell(misses.at(-1)))).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#restart')).toBeFocused();
    for (const link of ['.game-end-links [data-game-next]', '.game-end-links a[href="/games/"]']) {
      await page.keyboard.press('Tab');
      await expect(page.locator(link)).toBeFocused();
      const bounds = await measure(page, link);
      expect(bounds.hit && bounds.inView).toBe(true);
      expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(44);
    }
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#restart')).toBeFocused();
    await press(page, '#restart', true);
    await expect(page.locator('#digs')).toHaveText('20');
    await expect(page.locator('#best')).toHaveText('400');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('400');
  });

  test('keyboard reveals a tile hidden under the sticky header without changing its clue', async ({ page }) => {
    await openAndStart(page, true);
    await press(page, cell(62), true);
    await expect(page.locator(cell(62))).toBeFocused();
    await page.mouse.wheel(0, 160);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
    expect((await measure(page, cell(6))).inView).toBe(false);
    await go(page, 0, -7);
    await expect(page.locator(cell(6))).toBeFocused();
    const tile = await measure(page, cell(6));
    expect(tile.inView && tile.hit).toBe(true);
    await expect(page.locator(cell(62))).toHaveText('Nóng');
    await expect(page.locator('#digs')).toHaveText('19');
    await page.keyboard.press('Tab');
    const library = page.locator('.tim-kho-bau-game .game-toolbar-library');
    await expect(library).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(library).toBeFocused();
    await expect(page.locator('#digs')).toHaveText('19');
  });

  test('a result reached before shared controls load is relocated only after their setup', async ({ page }) => {
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route('**/src/features/shared/game-common.js*', async route => {
      await held;
      await route.continue();
    });
    try {
      await open(page, { waitUntil: 'commit' });
      await expect(page.locator('#game-guide')).toHaveCount(0);
      await press(page, '#start', true);
      await expect(page.locator(cell(0))).toBeFocused();
      for (const index of [63, 54, 9, 5, 0]) await press(page, cell(index), true);
      await expect(page.locator('#play-area #game-overlay')).toBeVisible();
      await expect(page.locator('.tim-kho-bau-result')).toBeEmpty();
      await expect(page.locator('#restart')).toBeFocused();
      // The fallback keeps the result in the stage and reveals Restart on the
      // next animation frame. Keep the shared controls blocked until it fits.
      await expect.poll(() => measure(page, '#restart'), { timeout: 1500 })
        .toMatchObject({ inView: true, hit: true });
    } finally {
      release();
    }
    await expect(page.locator('.tim-kho-bau-result #game-overlay')).toBeVisible();
    await expect(page.locator('.game-end-record')).toHaveText('Kỷ lục: 500');
    await expect(page.locator('.game-end-links')).toBeVisible();
    await expect(page.locator('#restart')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator(cell(0))).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#restart')).toBeFocused();
    await press(page, '#restart', true);
    await expect(page.locator('#play-area #game-overlay')).toBeHidden();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best')).toHaveText('500');
    await fullBoard(page, viewport, { active: true, atTop: false });
    const fullscreen = '.tim-kho-bau-game .game-fullscreen';
    await press(page, fullscreen, true);
    await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed', 'true');
  });

  test('fullscreen still exposes all tiles and the result, native reset and exit', async ({ page }) => {
    await open(page);
    const full = '.tim-kho-bau-game .game-fullscreen';
    await press(page, full, true);
    await expect(page.locator(full)).toHaveAttribute('aria-pressed', 'true');
    await press(page, '#start', true);
    await fullBoard(page, viewport, { active: true });
    for (const index of [63, 54, 9, 5, 0]) await press(page, cell(index), true);
    await expect(page.locator('#restart')).toBeFocused();
    await fullBoard(page, viewport, { active: true });
    await press(page, full, true);
    await expect(page.locator(full)).toHaveAttribute('aria-pressed', 'false');
    await fullBoard(page, viewport, { active: true });
    await press(page, '#restart', true);
    await expect(page.locator('#digs')).toHaveText('20');
  });
});


test.describe('Tìm kho báu result on the shortest portrait fixture', () => {
  const viewport = { width: 320, height: 700 };
  test.use({ viewport, hasTouch: true, isMobile: true, colorScheme: 'dark', reducedMotion: 'reduce' });

  test('losing leaves the full map and replay in view with no auto-scroll', async ({ page }) => {
    await openAndStart(page, true);
    const misses = Array.from({ length: 64 }, (_, i) => 63 - i)
      .filter(index => ![0,5,9,54,63].includes(index)).slice(0,20);
    for (const index of misses) await press(page, cell(index), true);
    await expect(page.locator('#game-status')).toHaveText('Hết lượt đào!');
    await expect(page.locator('#board [data-state="revealed"]')).toHaveCount(5);
    await expect(page.locator('#restart')).toBeFocused();
    await fullBoard(page, viewport, { active: true });
    await press(page, '#restart', true);
    await fullBoard(page, viewport, { active: true });
    await expect(page.locator('#digs')).toHaveText('20');
  });
});
