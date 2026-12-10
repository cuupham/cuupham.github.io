const { test, expect } = require('@playwright/test');

const path = '/games/doan-so.html';
const recordKey = 'tobirift:doan-so:best';
const savedRecord = { wins: 4, bestScore: 60, fewestGuesses: 2 };
const stats = ['.hud', '.hud .stat-chip', '#score', '#guesses-left', '#wins', '#best-score'];
const deck = ['.doan-so-range', '#possible-range', '.doan-so-arena'];
const play = ['#guess', '.doan-so-entry button', '#round-result', '.doan-so-restart', ...deck, ...stats];

async function seed(page, record = savedRecord) {
  await page.addInitScript(({ key, record }) => {
    Math.random = () => .5;
    localStorage.setItem(key, JSON.stringify(record));
  }, { key: recordKey, record });
}

async function fit(page, selectors) {
  const clipped = await page.evaluate(list => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    return list.flatMap(sel => {
      const nodes = [...document.querySelectorAll(sel)];
      if (!nodes.length) return [sel];
      return nodes.flatMap(el => {
        const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
        return width > 0 && height > 0 && left >= -.5 && right <= innerWidth + .5 &&
          top >= header - .5 && bottom <= innerHeight + .5
          ? [] : [`${sel}: ${[left, top, right, bottom].map(Math.round).join(', ')}; header ${header}`];
      });
    });
  }, selectors);
  expect(clipped, 'stats, range, play and required actions fit before scrolling').toEqual([]);
}

async function press(page, selector, touch) {
  const point = await page.locator(selector).evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const cx = x + width / 2;
    const cy = y + height / 2;
    return { x: cx, y: cy, hit: el.contains(document.elementFromPoint(cx, cy)) };
  });
  expect(point.hit, `${selector} actually receives native input without auto-scroll`).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function guess(page, value, touch) {
  await fit(page, ['#guess', '.doan-so-entry button']);
  await page.locator('#guess').fill(String(value));
  if (touch) await press(page, '.doan-so-entry button', true);
  else await page.keyboard.press('Enter');
}

async function textFits(page, selector) {
  const inside = await page.locator(selector).evaluate(el => {
    const target = el.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el);
    const parts = [...range.getClientRects()].filter(r => r.width > 0);
    return parts.length > 0 && parts.every(r =>
      r.left >= target.left - .5 && r.right <= target.right + .5 &&
      r.top >= target.top - .5 && r.bottom <= target.bottom + .5);
  });
  expect(inside, `all rendered text inside ${selector}`).toBe(true);
}

async function resultLinks(page) {
  const visible = await page.locator('.doan-so-arena').evaluate(arena => {
    const frame = arena.getBoundingClientRect();
    return [...arena.querySelectorAll('.game-end-links > a')].map(link => {
      const b = link.getBoundingClientRect();
      return b.height >= 44 && b.top >= frame.top && b.bottom <= frame.bottom &&
        link.contains(document.elementFromPoint(b.x + b.width / 2, b.bottom - 2));
    });
  });
  expect(visible, 'both result links have full height and remain natively hittable').toEqual([true, true]);
}

async function dimensions(page, width) {
  const arena = await page.locator('.doan-so-arena').boundingBox();
  const range = await page.locator('.doan-so-range').boundingBox();
  expect(arena.width).toBeGreaterThanOrEqual(width === 1560 ? 620 : 280);
  expect(Math.abs(arena.x + arena.width / 2 - width / 2)).toBeLessThan(1);
  expect(range.x).toBeCloseTo(arena.x, 1);
  expect(range.width).toBeCloseTo(arena.width, 1);
  const chipMetrics = await page.locator('.hud .stat-chip').evaluateAll(list => list.map(el => {
    const { width, height } = el.getBoundingClientRect();
    return [width, height];
  }));
  expect(chipMetrics).toHaveLength(4);
  expect(Math.max(...chipMetrics.map(x => x[0])) - Math.min(...chipMetrics.map(x => x[0]))).toBeLessThan(.25);
  expect(Math.max(...chipMetrics.map(x => x[1])) - Math.min(...chipMetrics.map(x => x[1]))).toBeLessThan(.25);
  return { arena, range };
}

function currentRecord(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), recordKey);
}

for (const [width, height, colorScheme] of [
  [320, 640, 'light'], [320, 700, 'dark'], [390, 844, 'light'], [568, 320, 'dark'],
  [640, 320, 'light'], [640, 360, 'light'], [640, 497, 'dark'], [800, 600, 'light'], [844, 390, 'dark'],
  [895, 512, 'light'], [896, 512, 'dark'], [1280, 600, 'light'], [1560, 918, 'dark'],
]) {
  const touch = width < 1000;
  test.describe(`Đoán số ${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    test('fits the real range and seven attempts, shows corrections, then loses, replays and wins', async ({ page }) => {
      const legacy = width === 568 ? { wins: 4, bestScore: 40, fewestGuesses: 4 } :
        height === 320 ? { wins: 127, bestScore: 10, fewestGuesses: 7 } : savedRecord;
      await seed(page, legacy);
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const input = page.locator('#guess');
      const result = page.locator('#round-result');
      const interval = page.locator('#possible-range');
      const turns = page.locator('#guesses-left');
      const overlay = page.locator('#game-overlay');
      const history = page.locator('#guess-history > li');
      await expect(page.locator('#start')).toBeEnabled();
      await fit(page, ['#game-title', '#start', '.game-guide-link', '.game-fullscreen', ...deck, ...stats]);
      const category = page.locator('.doan-so-game').getByRole('link', { name: 'Trí tuệ', exact: true });
      await expect(category).toHaveAttribute('href', '/games/?cat=Tr%C3%AD+tu%E1%BB%87#game-library-title');
      await expect(page.locator('.game-guide-link')).toHaveAttribute('href', '#game-guide');
      await textFits(page, '.game-toolbar-library');
      await expect(page.locator('#best-score')).toHaveText(`${legacy.bestScore} điểm · ${legacy.fewestGuesses} lượt`);
      await textFits(page, '#best-score');
      if (height === 320) {
        const categoryBox = await category.boundingBox();
        const guideBox = await page.locator('.game-guide-link').boundingBox();
        expect(categoryBox.y).toBe(guideBox.y);
        expect(categoryBox.width).toBeCloseTo(guideBox.width, 1);
        expect(Math.min(categoryBox.width, categoryBox.height, guideBox.width, guideBox.height)).toBeGreaterThanOrEqual(44);
        await textFits(page, '.game-meta .game-category-link');
        await textFits(page, '.game-meta .game-guide-link');
      }
      await expect(page.locator('#guess-form')).toHaveAttribute('inert', '');
      await expect(interval).toHaveText('1–100');
      const opening = await dimensions(page, width);

      await press(page, '#start', touch);
      await expect(input).toBeFocused();
      await expect(turns).toHaveText('7');
      await fit(page, play);
      expect(await dimensions(page, width)).toEqual(opening);
      const field = await input.boundingBox();
      const submit = await page.locator('.doan-so-entry button').boundingBox();
      expect([field.width, submit.width].every(w => w >= 44)).toBe(true);
      expect(field.height).toBeGreaterThanOrEqual(48);
      expect(submit.height).toBe(field.height);

      await guess(page, 20, touch);
      await expect(interval).toHaveText('21–100');
      await expect(turns).toHaveText('6');
      await guess(page, 100, touch);
      await expect(interval).toHaveText('21–99');
      await expect(turns).toHaveText('5');

      for (const [value, feedback] of [
        [100, 'Đã đoán 100. Chọn số từ 21–99. Không mất lượt.'],
        [19, 'Số 19 đã bị loại. Chọn số từ 21–99. Không mất lượt.'],
        [1.5, 'Hãy nhập một số nguyên từ 1 đến 100.'],
      ]) {
        await guess(page, value, touch);
        await expect(result).toHaveText(feedback);
        await expect(input).toBeFocused();
        await expect(input).toHaveAttribute('aria-invalid', 'true');
        await expect(turns).toHaveText('5');
        await expect(history).toHaveText(['20 · Cao hơn', '100 · Thấp hơn']);
        await expect(interval).toHaveText('21–99');
        await fit(page, play);
        await textFits(page, '#round-result');
        expect(await input.boundingBox()).toEqual(field);
        expect(await currentRecord(page)).toEqual(legacy);
      }

      for (const value of [30, 90, 40, 80]) await guess(page, value, touch);
      await expect(turns).toHaveText('1');
      await guess(page, 50, touch);
      await expect(overlay).toBeVisible();
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(page.locator('#game-status')).toHaveText('Bạn thua!');
      await expect(page.locator('#game-summary')).toHaveText('Bạn đã hết 7 lượt. Số bí mật là 51.');
      await expect(turns).toHaveText('0');
      await expect(interval).toHaveText('51–79');
      await expect(history).toHaveCount(7);
      await expect(history.last()).toHaveText('50 · Cao hơn');
      await fit(page, ['#game-status', '#game-summary', '#start', '.game-fullscreen', ...deck, ...stats]);
      await textFits(page, '#game-summary');
      await resultLinks(page);
      expect(await dimensions(page, width)).toEqual(opening);
      expect(await currentRecord(page)).toEqual(legacy);

      await press(page, '#start', touch);
      await expect(input).toBeFocused();
      await expect(input).toHaveValue('');
      await expect(turns).toHaveText('7');
      await expect(interval).toHaveText('1–100');
      await expect(history).toHaveCount(0);
      await guess(page, 50, touch); // Replay picks a different secret with this same RNG.
      await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
      await expect(page.locator('#game-summary')).toHaveText('Bạn đoán đúng số 50 sau 1 lượt và ghi được 70 điểm.');
      await expect(page.locator('#score')).toHaveText('70');
      await expect(page.locator('#wins')).toHaveText(String(legacy.wins + 1));
      await expect(page.locator('#best-score')).toHaveText('70 điểm · 1 lượt');
      await fit(page, ['#game-status', '#game-summary', '#start', '.game-fullscreen', ...deck, ...stats]);
      await textFits(page, '#game-summary');
      await textFits(page, '#best-score');
      await resultLinks(page);
      expect(await currentRecord(page)).toEqual({ wins: legacy.wins + 1, bestScore: 70, fewestGuesses: 1 });
      expect(await dimensions(page, width)).toEqual(opening);
      expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth])).toEqual([0, width]);
    });
  });
}

test.describe('Đoán số landscape native startup and utility controls', () => {
  test.use({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('a delayed shared dependency exposes an honest disabled Start and static guide', async ({ page }) => {
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    await page.route(url => url.pathname === '/src/features/shared/game-common.js', async request => {
      await hold;
      await request.continue();
    });
    const entry = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/src/pages/doan-so.js' && response.ok());
    try {
      await page.goto(path, { waitUntil: 'commit' });
      await entry;
      await expect(page.locator('.doan-so-layout')).toHaveCSS('display', 'grid');
      await expect(page.locator('#start')).toBeDisabled();
      await expect(page.locator('#game-status')).toHaveText('Đang tải trò chơi…');
      await expect(page.locator('#game-summary')).toHaveText('Bạn có 7 lượt để tìm số bí mật.');
      await fit(page, ['#start', '.doan-so-guide-fallback', '.game-meta .game-category-link', ...deck, ...stats]);
      await press(page, '#start', true);
      await expect(page.locator('#game-overlay')).toBeVisible();
      await expect(page.locator('#guess-form')).toHaveAttribute('inert', '');
      expect(await page.evaluate(() => localStorage.getItem('tobirift-doan-so-last-played'))).toBeNull();
      await expect(page.locator('.game-meta .game-category-link')).toHaveAttribute('href', '/games/?cat=Tr%C3%AD+tu%E1%BB%87#game-library-title');
      await press(page, '.doan-so-guide-fallback', true);
      await expect(page.locator('#game-hint')).toBeFocused();
    } finally {
      release();
    }
    await expect(page.locator('#start')).toBeEnabled();
    await expect(page.locator('#game-status')).toHaveText('Sẵn sàng đoán số?');
    await expect(page.locator('.game-guide-link')).toHaveCount(1);
    await expect(page.locator('.doan-so-guide-fallback')).toBeHidden();
    await page.evaluate(() => scrollTo(0, 0)); // Back from deliberately reading the guide.
    await press(page, '#start', true);
    await expect(page.locator('#guess')).toBeFocused();
    expect(Number(await page.evaluate(() => localStorage.getItem('tobirift-doan-so-last-played')))).toBeGreaterThan(0);
  });

  test('genuine fullscreen and exit retain a working input, toolbar replay and keyboard focus', async ({ page }) => {
    await seed(page);
    await page.goto(path);
    await press(page, '.game-fullscreen', true);
    await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
    await press(page, '#start', true);
    await fit(page, play);
    await guess(page, 20, false);
    await expect(page.locator('#guesses-left')).toHaveText('6');
    await press(page, '.game-fullscreen', true);
    await expect(page.getByRole('button', { name: 'Toàn màn hình' })).toBeVisible();
    await page.waitForFunction(() => document.fullscreenElement === null);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await fit(page, play);
    await press(page, '.doan-so-restart', true);
    await expect(page.locator('#guess')).toBeFocused();
    await expect(page.locator('#guesses-left')).toHaveText('7');
    await expect(page.locator('#possible-range')).toHaveText('1–100');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});
