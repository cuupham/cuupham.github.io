const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const importSource = require('./import-source.js');
const fits = [[320, 700, 2], [390, 844, 2], [640, 360, 4], [844, 390, 4], [1560, 918, 8]];
const selectors = {
  search: '#game-search',
  sort: '#game-sort',
  chips: '.game-library-filters > button',
  result: '.game-library-results',
  intelligence: '[data-category="Trí tuệ"]',
  reset: '#game-reset',
  first: '.game-list .game-card',
};

async function open(page, theme, url = '/games/') {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function geometry(page) {
  return page.evaluate(selectors => {
    const rectOf = element => element?.getBoundingClientRect().toJSON();
    const nodes = document.querySelectorAll(selectors.chips);
    const card = document.querySelector(selectors.first);
    const cover = card?.querySelector('.game-thumb');
    return {
      chips: [...nodes].map(button => ({
        ...rectOf(button), label: button.textContent,
        pressed: button.getAttribute('aria-pressed'),
        underline: getComputedStyle(button).textDecorationLine,
        border: getComputedStyle(button).borderColor,
      })),
      heading: rectOf(document.querySelector('#game-library-title')),
      search: rectOf(document.querySelector(selectors.search)),
      sort: rectOf(document.querySelector(selectors.sort)),
      result: rectOf(document.querySelector(selectors.result)),
      reset: rectOf(document.querySelector(selectors.reset)),
      card: rectOf(card),
      thumb: rectOf(cover),
      description: rectOf(card?.querySelector('.game-card-desc')),
      artwork: { id: cover?.dataset.coverId, authored: !!cover?.firstElementChild },
      promo: rectOf(document.querySelector('.game-featured')),
      page: [innerWidth, innerHeight],
      overflow: document.documentElement.scrollWidth,
      scroll: [scrollX, scrollY],
      sticky: document.querySelector('.site-header').getBoundingClientRect().bottom,
    };
  }, selectors);
}

function whole(box, { page: [width, height], sticky }, label) {
  expect(box.width, label).toBeGreaterThan(0);
  expect(box.height, label).toBeGreaterThan(0);
  expect(box.y, label).toBeGreaterThanOrEqual(sticky - 1);
  expect(box.left, label).toBeGreaterThanOrEqual(0);
  expect(box.right, label).toBeLessThanOrEqual(width + 1);
  expect(box.bottom, label).toBeLessThanOrEqual(height + .5);
}

async function rawTarget(locator) {
  const info = await locator.evaluate(el => {
    const { left, right, top, bottom, height, width } = el.getBoundingClientRect();
    const x = (left + right) / 2, y = (top + bottom) / 2;
    const points = [[x, y], [left + 4, y], [right - 4, y], [x, top + 4], [x, bottom - 4]];
    return { x, y, width, height, hit: points.every(([x, y]) => el.contains(document.elementFromPoint(x, y))) };
  });
  expect(info.width).toBeGreaterThanOrEqual(44);
  expect(info.height).toBeGreaterThanOrEqual(44);
  expect(info.hit).toBe(true);
  return info;
}

async function rawPress(page, locator, touch) {
  const { x, y } = await rawTarget(locator);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function evidence(page, width, theme, state) {
  if (!process.env.TOBI_LIBRARY_CAPTURE) return;
  const prefix = `/tmp/tobi-game-library-${width}-${theme}-${state}`;
  await page.screenshot({ path: `${prefix}.png` });
  fs.writeFileSync(`${prefix}.json`, JSON.stringify(await geometry(page), null, 2));
}

async function expectTotal(page, count) {
  await expect(page.locator(selectors.result)).toContainText(new RegExp(`^${count} trò chơi`));
}

async function registry(page) {
  return page.evaluate(async () => {
    const { GAMES } = await import('/data/games.js');
    return {
      total: GAMES.length,
      intellectual: GAMES.filter(game => game.category === 'Trí tuệ').length,
      categories: ['', ...new Set(GAMES.map(game => game.category))],
    };
  });
}

for (const [width, height, columns] of fits) {
  test.describe(`Thư viện game ${width}×${height}`, () => {
    const touch = width < 1000;
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    for (const theme of ['light', 'dark']) {
      test(`${theme}: raw filters and complete illustrated first card appear before scrolling`, async ({ page }) => {
        await open(page, theme);
        const { total, intellectual, categories } = await registry(page);
        const starting = await geometry(page);
        expect(starting.chips).toHaveLength(categories.length);
        expect(starting.search.top).toBeCloseTo(starting.sort.top, 2);
        expect(starting.search.height).toBeCloseTo(starting.sort.height, 1);
        expect(starting.overflow).toBe(width);
        expect(starting.scroll).toEqual([0, 0]);
        for (const key of ['heading', 'search', 'sort', 'result', 'card', 'thumb', 'description']) whole(starting[key], starting, key);
        expect(starting.thumb.width).toBeGreaterThanOrEqual(width === 1560 ? 285 : 80);
        expect(starting.artwork).toEqual({
          id: await page.locator('.game-list > li').first().getAttribute('data-item-id'),
          authored: true,
        });
        expect(starting.promo.top).toBeGreaterThan(height);
        const perRow = starting.chips.filter(chip => Math.abs(chip.y - starting.chips[0].y) < .1).length;
        expect(perRow).toBe(columns);
        for (const item of starting.chips) {
          whole(item, starting, item.label);
          expect(Math.abs(item.width - starting.chips[0].width)).toBeLessThanOrEqual(.0625);
          expect(item.height).toBeCloseTo(starting.chips[0].height, 2);
          expect(item.underline).toBe('none');
        }
        const chipLocators = await page.locator(selectors.chips).all();
        expect(await page.locator(selectors.chips).evaluateAll(buttons => buttons.map(button => button.dataset.category)))
          .toEqual(categories);
        for (const button of chipLocators) await rawTarget(button);
        await rawTarget(page.locator(selectors.search));
        await rawTarget(page.locator(selectors.sort));
        await rawTarget(page.locator(selectors.first).first());
        await expectTotal(page, total);
        await evidence(page, width, theme, 'home');

        const intelligence = page.locator(selectors.intelligence);
        const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
        await rawPress(page, intelligence, touch);
        await expect(intelligence).toHaveAttribute('aria-pressed', 'true');
        await expect(page).toHaveURL(url => url.searchParams.get('cat') === 'Trí tuệ');
        await expectTotal(page, intellectual);
        const filtered = await geometry(page);
        expect(filtered.scroll).toEqual([0, 0]);
        whole(filtered.card, filtered, 'filtered card');
        const active = filtered.chips.find(chip => chip.pressed === 'true');
        expect(active.label).toMatch(/^Trí tuệ/);
        expect(active.border).not.toBe(filtered.chips[0].border);
        await evidence(page, width, theme, 'filtered');

        await rawPress(page, search, touch);
        await page.keyboard.type('sudoku');
        await expectTotal(page, 1);
        const card = page.locator(selectors.first);
        await expect(card).toHaveCount(1);
        await expect(card).toHaveAttribute('href', '/games/sudoku.html');
        const found = await geometry(page);
        whole(found.card, found, 'Sudoku card');
        expect(found.scroll).toEqual([0, 0]);
        await evidence(page, width, theme, 'sudoku');
        await rawPress(page, page.locator(selectors.reset), touch);
        await expect(search).toBeFocused();
        await expectTotal(page, total);
        await expect(page.locator('[data-category=""]')).toHaveAttribute('aria-pressed', 'true');
        expect((await geometry(page)).scroll).toEqual([0, 0]);
      });
    }
  });
}

test('keyboard order follows search → sort → chips → reset → illustrated results; promo follows pagination', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  const { GAMES } = await importSource('../data/games.js');
  // Freeze a day that chooses the authored Gold Miner promo even if more games are added.
  const dateBase = Math.floor(Date.UTC(2026, 11, 9) / 86_400_000 / GAMES.length) * GAMES.length;
  const featureDay = dateBase + GAMES.findIndex(game => game.id === 'dao-vang');
  await page.clock.setFixedTime(new Date(featureDay * 86_400_000 + 43_200_000));
  await open(page, 'dark');
  const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
  const sort = page.getByRole('combobox', { name: 'Sắp xếp' });
  await search.focus();
  await page.keyboard.press('Tab');
  await expect(sort).toBeFocused();
  const chipLocators = await page.locator(selectors.chips).all();
  for (const chip of chipLocators) {
    await page.keyboard.press('Tab');
    await expect(chip).toBeFocused();
    expect(await chip.evaluate(button => getComputedStyle(button).outlineStyle)).toBe('solid');
    if ((await chip.getAttribute('data-category')) === 'Trí tuệ') await page.keyboard.press('Space');
  }
  await page.keyboard.press('Tab');
  await expect(page.locator(selectors.reset)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator(selectors.first).first()).toBeFocused();
  const promo = page.locator('#game-featured');
  expect(await promo.evaluate(section => section.previousElementSibling.className)).toBe('catalog-pagination');
  await expect(promo.locator('#game-featured-title')).toHaveText('Đào vàng');
  await expect(promo.getByRole('link', { name: 'Chơi ngay: Đào vàng' })).toHaveAttribute('href', '/games/dao-vang.html');
  await expect(promo.locator('.game-thumb[data-cover-id="dao-vang"] img')).toHaveAttribute('src', /dao-vang-classic\/cover\.svg/);
});

test('accented deep link preserves page/back/forward, sort, empty state and recovery', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  const deep = '/games/?cat=Tr%C3%AD%20tu%E1%BB%87#game-library-title';
  await open(page, 'dark', deep);
  const { total, intellectual } = await registry(page);
  const intelligence = page.locator(selectors.intelligence);
  await expect(intelligence).toHaveAttribute('aria-pressed', 'true');
  await expectTotal(page, intellectual);
  let layout = await geometry(page);
  whole(layout.heading, layout, 'visible category breadcrumb destination');
  whole(layout.chips[1], layout, 'deep-linked Trí tuệ chip');
  await rawTarget(intelligence);
  const nav = page.getByRole('navigation', { name: 'Phân trang trò chơi' });
  const first = page.locator(selectors.first).first();
  const firstHref = await first.getAttribute('href');
  await nav.getByLabel('Trang sau').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/page=2#game-library-title/);
  await expect(nav.locator('[aria-current="page"]')).toHaveText('2');
  await expect(page.locator('.game-list')).toBeFocused();
  await expect(first).not.toHaveAttribute('href', firstHref);
  await expect(intelligence).toHaveAttribute('aria-pressed', 'true');
  layout = await geometry(page);
  whole(layout.card, layout, 'page two result');
  await evidence(page, 640, 'dark', 'page-two');
  await page.goBack();
  await expect(nav.locator('[aria-current="page"]')).toHaveText('1');
  await expect(first).toHaveAttribute('href', firstHref);
  await page.goForward();
  await expect(nav.locator('[aria-current="page"]')).toHaveText('2');

  const sort = page.getByRole('combobox', { name: 'Sắp xếp' });
  await sort.selectOption('title');
  await expect(page).toHaveURL(/sort=title.*#game-library-title/);
  await expect(nav.locator('[aria-current="page"]')).toHaveText('1');
  await expectTotal(page, intellectual);
  const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
  await search.fill('khogame-zzzk123');
  await expectTotal(page, 0);
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trò chơi' })).toBeVisible();
  await expect(page.locator(selectors.first)).toHaveCount(0);
  await expect(nav).toBeHidden();
  await evidence(page, 640, 'dark', 'empty');
  await page.getByRole('button', { name: 'Xem tất cả game' }).click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await expect(sort).toHaveValue('newest');
  await expectTotal(page, total);
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trò chơi' })).toBeHidden();
  await expect(page).toHaveURL(/\/games\/\?page=1#game-library-title$/);
});

test('320px sort fits its longest selected label without clipping or moving the filters', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, 'dark');
  const before = await geometry(page);
  const sort = page.getByRole('combobox', { name: 'Sắp xếp' });
  await sort.selectOption('score');
  await expect(sort.locator('option:checked')).toHaveText('Có kỷ lục trước');
  await expect(page).toHaveURL(url => url.searchParams.get('sort') === 'score');
  const fit = await sort.evaluate(element => ({
    content: [element.scrollWidth, element.scrollHeight],
    container: [element.clientWidth, element.clientHeight],
  }));
  expect(fit.content).toEqual(fit.container);
  const after = await geometry(page);
  expect(after.chips.map(chip => chip.y)).toEqual(before.chips.map(chip => chip.y));
  expect(after.search.y).toBeCloseTo(after.sort.y, 2);
  expect(after.search.height).toBeCloseTo(after.sort.height, 2);
  expect(after.overflow).toBe(320);
  whole(after.card, after, 'first game with longest sort label');
  await rawTarget(sort);
  await evidence(page, 320, 'dark', 'score-sort');
});

test('20px and 32px browser default text stack controls without clipping at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const client = await page.context().newCDPSession(page);
  try {
    for (const standard of [20, 32]) {
      await client.send('Page.setFontSizes', { fontSizes: { standard } });
      await open(page, 'dark');
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(`${standard}px`);
      const sort = page.getByRole('combobox', { name: 'Sắp xếp' });
      if (standard === 32) {
        // Reproduce fallback glyph metrics that wrap the selected label in Chromium.
        await page.addStyleTag({ content: '#game-sort { font-family: monospace; letter-spacing: .1em; }' });
      }
      await sort.selectOption('score');
      await expect(sort.locator('option:checked')).toHaveText('Có kỷ lục trước');
      const found = await geometry(page);
      expect(found.overflow).toBe(320);
      expect(found.search.width).toBeGreaterThanOrEqual(280);
      expect(found.sort.width).toBe(found.search.width);
      expect(found.sort.top).toBeGreaterThanOrEqual(found.search.bottom);
      expect(found.chips[0].top).toBeGreaterThanOrEqual(found.sort.bottom);
      const fit = await sort.evaluate(el => ({
        available: [el.clientWidth, el.clientHeight],
        actual: [el.scrollWidth, el.scrollHeight],
        lineHeight: parseFloat(getComputedStyle(el).lineHeight),
      }));
      expect(fit.actual).toEqual(fit.available);
      if (standard === 32) expect(fit.available[1]).toBeGreaterThanOrEqual(2 * fit.lineHeight);
    }
  } finally {
    await client.detach();
  }
});

test('selected category retains a distinct border in system forced colors', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ forcedColors: 'active' });
  await open(page, 'light');
  const active = page.locator(selectors.intelligence);
  await rawPress(page, active, false);
  await expect(active).toHaveAttribute('aria-pressed', 'true');
  const info = await geometry(page);
  whole(info.chips.find(chip => chip.pressed === 'true'), info, 'selected chip');
  expect(info.chips.find(chip => chip.pressed === 'true').border).not.toBe(info.chips[0].border);
});

test('short landscape keeps the full first card with wider text, long descriptions and a featured badge', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  const { GAMES } = await importSource('../data/games.js');
  const goldIndex = GAMES.findIndex(game => game.id === 'dao-vang');
  const dateBase = Math.floor(Date.UTC(2026, 11, 9) / 86_400_000 / GAMES.length) * GAMES.length;
  await page.clock.setFixedTime(new Date((dateBase + goldIndex) * 86_400_000 + 43_200_000));
  await open(page, 'dark');
  const desc = page.locator(selectors.first).first().locator('.game-card-desc');
  // This exact increase turns the default short description into two lines
  // under the measured CI-style metrics, without changing its content.
  await page.addStyleTag({ content: '.games-page .game-card-desc { letter-spacing: .35px; }' });
  const first = await geometry(page);
  const lineHeight = await desc.evaluate(el => parseFloat(getComputedStyle(el).lineHeight));
  expect(first.description.height).toBeGreaterThanOrEqual(2 * lineHeight - .1);
  whole(first.card, first, 'default first card with two description lines');
  expect(first.card.bottom).toBeLessThanOrEqual(first.page[1] - 20);
  await evidence(page, 640, 'dark', 'wider-description');

  // Try longer authored strings in the result with the interactive reset
  // present, including the game with two independent featured placements.
  await page.addStyleTag({ content: '.games-page .game-card-desc { font-family: monospace; }' });
  const longest = [...GAMES].sort((a, b) => b.description.length - a.description.length).slice(0, 3);
  const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
  for (const game of longest) {
    await search.fill(game.id);
    const card = page.locator(selectors.first).first();
    await expect(card).toHaveAttribute('href', game.href);
    await expect(card.locator('.game-card-desc')).toHaveText(game.description);
    const result = await geometry(page);
    expect(result.scroll).toEqual([0, 0]);
    whole(result.reset, result, 'reset beside chips');
    whole(result.result, result, 'result count beside chips');
    whole(result.card, result, `unclipped ${game.title} with wider font`);
    whole(result.description, result, `${game.title} description`);
    expect(result.description.height).toBeGreaterThanOrEqual(2 * lineHeight - .1);
    expect(result.card.bottom).toBeLessThanOrEqual(result.page[1] - 15);
    await rawTarget(page.locator(selectors.reset));
    if (game.id === 'dao-vang') {
      await expect(card.locator('.game-card-featured')).toBeVisible();
      await evidence(page, 640, 'dark', 'long-featured');
    }
  }
});
