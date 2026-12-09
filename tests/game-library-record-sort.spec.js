const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const title = 'Có kỷ lục trước';
const cardSelector = '.game-list > li';
const orderOfRecords = ['dao-vang', 'do-vui', 'me-cung', 'thap-ha-noi', 'xep-bong', 'chup-anh', 'nem-bong-ro', 'snake'];
const labelById = {
  'dao-vang': 'Kỷ lục: 1.200 $',
  'do-vui': 'Kỷ lục: 35.000 điểm',
  'me-cung': 'Kỷ lục: 5,2 giây',
  'thap-ha-noi': 'Kỷ lục: 1.000',
  'xep-bong': 'Kỷ lục: 18 nước đi',
  'chup-anh': 'Kỷ lục: 50',
  'nem-bong-ro': 'Kỷ lục: 15',
  'snake': 'Kỷ lục: 0',
  'bat-buom': 'Đã chơi',
  'tetris': 'Đã chơi',
};
const fixtures = {
  'tobirift:dao-vang:classic:best': '1200',
  'tobirift:do-vui:ladder:best': '35000',
  'tobirift-me-cung-11-best': '5234',
  'tobirift:thap-ha-noi:best': '{"moves":15,"score":1000}',
  'tobirift:xep-bong:best': '18',
  'tobirift:chup-anh:best': '50',
  'tobirift:nem-bong-ro:best': '15',
  'tobirift-snake-best': '0',
  'tobirift-tetris-best': '{bad JSON',
  'tobirift-dao-vang-last-played': '1796777000000',
  'tobirift-do-vui-last-played': '1796776000000',
  'tobirift-me-cung-last-played': '1796775000000',
  'tobirift-thap-ha-noi-last-played': '1796774000000',
  'tobirift-xep-bong-last-played': '1796774000000',
  'tobirift-bat-buom-last-played': '1796779000000',
  'tobirift-tetris-last-played': '1796778000000',
};

async function open(page, url = '/games/') {
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function seedAndObserve(page) {
  await page.addInitScript(fixtures => {
    for (const [key, value] of Object.entries(fixtures)) localStorage.setItem(key, value);
    const read = Storage.prototype.getItem;
    const write = Storage.prototype.setItem;
    window.catalogReads = [];
    window.catalogWrites = [];
    Storage.prototype.getItem = function (key) {
      if (this === localStorage) window.catalogReads.push(String(key));
      return read.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage) window.catalogWrites.push(String(key));
      return write.call(this, key, value);
    };
  }, fixtures);
}

async function snapshot(page) {
  return page.locator(cardSelector).evaluateAll(items => items.map(item => ({
    id: item.dataset.itemId, label: item.querySelector('.game-card-status').textContent,
  })));
}

async function expectRecordsFirst(page) {
  await expect.poll(async () => (await snapshot(page)).slice(0, 10)).toEqual(
    [...orderOfRecords, 'bat-buom', 'tetris'].map(id => ({ id, label: labelById[id] })),
  );
}

test('native sort at 320 retains the legacy URL and groups mixed-unit badges (including zero) before played-only games', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedAndObserve(page);
  await open(page, '/games/?from=library#game-library-title');
  const sort = page.getByRole('combobox', { name: 'Sắp xếp' });
  await expect(sort).toHaveValue('newest');
  await sort.press('Space');
  await expect.poll(() => sort.evaluate(element => element.matches(':open'))).toBe(true);
  await page.getByRole('option', { name: title, exact: true }).click();
  await expect(sort).toHaveValue('score');
  await expect(page).toHaveURL(url => url.searchParams.get('sort') === 'score' &&
    url.searchParams.get('from') === 'library' && url.hash === '#game-library-title');
  await expectRecordsFirst(page);
  expect(await sort.evaluate(element => [
    element.scrollWidth - element.clientWidth, element.scrollHeight - element.clientHeight,
  ])).toEqual([0, 0]);
  await expect(sort.locator('option:checked')).toHaveText(title);
  expect(await page.evaluate(() => window.catalogWrites)).toEqual([]);

  const out = process.env.TOBI_RECORD_EVIDENCE;
  if (out) {
    fs.mkdirSync(out, { recursive: true });
    await page.screenshot({ path: path.join(out, 'library-record-sort-320.png') });
  }
});

test('legacy sort=score deep link retains filters, both pages, and Back/Forward', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await seedAndObserve(page);
  await open(page, '/games/?sort=score&cat=Ph%E1%BA%A3n+x%E1%BA%A1&untouched=yes&page=1#game-library-title');
  const filter = page.getByRole('button', { name: /^Phản xạ/ });
  const paging = page.getByRole('navigation', { name: 'Phân trang trò chơi' });
  const sort = page.getByRole('combobox', { name: 'Sắp xếp' });
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(sort.locator('option:checked')).toHaveText(title);
  const expectedFirst = ['dao-vang','chup-anh','nem-bong-ro','snake','bat-buom'];
  expect((await snapshot(page)).slice(0, expectedFirst.length).map(item => item.id)).toEqual(expectedFirst);
  await paging.getByLabel('Trang sau').press('Enter');
  await expect(page).toHaveURL(url => url.searchParams.get('page') === '2' &&
    url.searchParams.get('cat') === 'Phản xạ' && url.searchParams.get('sort') === 'score' &&
    url.searchParams.get('untouched') === 'yes' && url.hash === '#game-library-title');
  const secondPage = await snapshot(page);
  expect(secondPage.some(item => expectedFirst.includes(item.id))).toBe(false);
  await page.goBack();
  await expect(paging.locator('[aria-current="page"]')).toHaveText('1');
  expect((await snapshot(page)).slice(0, expectedFirst.length).map(item => item.id)).toEqual(expectedFirst);
  await page.goForward();
  await expect(paging.locator('[aria-current="page"]')).toHaveText('2');
  expect(await snapshot(page)).toEqual(secondPage);
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(sort).toHaveValue('score');
});

test('default render stays lazy and both record-based sorts read each local profile only once', async ({ page }) => {
  await seedAndObserve(page);
  await open(page);
  const sort = page.getByRole('combobox', { name: 'Sắp xếp' });
  const reads = () => page.evaluate(() => window.catalogReads);
  const initial = await reads();
  expect(initial.length).toBeLessThanOrEqual(42);
  expect(initial.filter(key => key.endsWith('-last-played'))).toHaveLength(12);
  const measurements = { newest: initial.length };
  const categoryRegistry = await page.evaluate(async () => (await import('/data/games.js')).GAMES.length);
  for (const mode of ['score', 'lastPlayed']) {
    await page.evaluate(() => { window.catalogReads.length = 0; });
    await sort.selectOption(mode);
    const sample = await reads();
    measurements[mode] = sample.length;
    const playedKeys = sample.filter(key => key.endsWith('-last-played'));
    expect(playedKeys).toHaveLength(categoryRegistry);
    expect(new Set(playedKeys).size).toEqual(categoryRegistry);
    expect(sample.length).toBeLessThanOrEqual(categoryRegistry * 4);
  }
  await expect.poll(async () => (await snapshot(page))[0]?.id).toBe('bat-buom');
  expect(await page.evaluate(() => window.catalogWrites)).toEqual([]);
  const out = process.env.TOBI_RECORD_EVIDENCE;
  if (out) fs.writeFileSync(path.join(out, 'library-record-read-counts.json'), JSON.stringify(measurements));
});

test('revalidated catalog modules keep both legacy cache contracts', async ({ page }) => {
  await seedAndObserve(page);
  await open(page);
  const mixed = await page.evaluate(async () => {
    // These legacy module URLs can revalidate independently of their callers.
    const { GAMES_COLLECTION: collection } = await import('/src/features/catalog/games-collection.js');
    const { gameRecord, gameCard } = await import('/src/features/catalog/game-card.js');
    const sortedWithLegacyEngine = sort => [...collection.source].sort((a, b) =>
      collection.compare[sort](a, b) || a.id.localeCompare(b.id, 'en'));
    const fromCachedCollection = [...collection.source].sort((a, b) =>
      gameRecord(b.id).score - gameRecord(a.id).score || a.id.localeCompare(b.id, 'en'));
    return {
      score: sortedWithLegacyEngine('score').slice(0, 10).map(item => ({
        id: item.id,
        label: gameCard(item).querySelector('.game-card-status').textContent,
      })),
      lastPlayed: sortedWithLegacyEngine('lastPlayed').slice(0, 3).map(item => item.id),
      oldScore: fromCachedCollection.slice(0, 4).map(item => item.id),
      checks: [
        gameRecord('dao-vang').score === -Infinity,
        gameRecord('snake').score === 0,
        gameRecord('tetris').hasBest === false,
      ],
    };
  });
  expect(mixed.score).toEqual([...orderOfRecords, 'bat-buom', 'tetris'].map(id => ({ id, label: labelById[id] })));
  expect(mixed.lastPlayed).toEqual(['bat-buom', 'tetris', 'dao-vang']);
  expect(mixed.oldScore).toEqual(['thap-ha-noi', 'chup-anh', 'nem-bong-ro', 'snake']);
  expect(mixed.checks).toEqual([true, true, true]);
});

test('a real Snake save refreshes the retained catalog on persisted pageshow and survives its return link', async ({ page, context }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await context.addInitScript(() => {
    if (location.pathname === '/games/snake.html') Math.random = () => 208.5 / 397;
  });
  await page.addInitScript(() => localStorage.setItem('tobirift:chup-anh:best', '50'));
  const catalog = '/games/?cat=Ph%E1%BA%A3n+x%E1%BA%A1&sort=score&q=snake#game-library-title';
  await open(page, catalog);
  const documentMarker = await page.evaluate(() => {
    window.catalogDocumentMarker = crypto.randomUUID();
    return window.catalogDocumentMarker;
  });
  const card = page.locator('.game-list a[href="/games/snake.html"]');
  await expect(card.locator('.game-card-status')).toHaveText('Chưa chơi');

  // Retain this catalog document while earning an actual record in the game.
  // Chromium headless-shell disables native BFCache for its delegate, so
  // exercise the standard persisted pageshow event on the live old document.
  const opened = context.waitForEvent('page');
  await card.click({ modifiers: ['Control'] });
  const game = await opened;
  try {
    await game.waitForURL('**/games/snake.html');
    await game.emulateMedia({ reducedMotion: 'reduce' });
    await expect(game.locator('main')).toHaveClass(/is-visible/);
    await game.clock.install({ time: 0 });
    await game.clock.pauseAt(1_000);
    await game.locator('#start').click();
    await game.clock.runFor(5_450);
    await expect(game.locator('#score')).toHaveText('1');
    await expect(game.locator('#best-score')).toHaveText('1');
    expect(await game.evaluate(() => localStorage.getItem('tobirift-snake-best'))).toBe('1');

    // A non-persisted event does not need to refresh a newly loaded catalog;
    // the persisted event must re-read the record without replacing the document.
    await expect(card.locator('.game-card-status')).toHaveText('Chưa chơi');
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false })));
    await expect(card.locator('.game-card-status')).toHaveText('Chưa chơi');
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await expect(card.locator('.game-card-status')).toHaveText('Kỷ lục: 1');
    expect(await page.evaluate(() => window.catalogDocumentMarker)).toBe(documentMarker);
    await expect(page).toHaveURL(url => url.searchParams.get('q') === 'snake' &&
      url.searchParams.get('sort') === 'score' && url.hash === '#game-library-title');
    await page.getByRole('searchbox', { name: 'Tìm trò chơi' }).fill('');
    await expect.poll(async () => (await snapshot(page)).slice(0, 2).map(item => item.id))
      .toEqual(['snake', 'chup-anh']);

    await game.locator('.game-toolbar-library').click();
    await expect(game).toHaveURL(url => url.pathname === '/games/' && url.searchParams.get('q') === 'snake' &&
      url.searchParams.get('sort') === 'score' && url.searchParams.get('cat') === 'Phản xạ');
    await expect(game.locator('.game-list a[href="/games/snake.html"] .game-card-status')).toHaveText('Kỷ lục: 1');
    await game.goBack();
    await expect(game).toHaveURL(url => url.pathname === '/games/snake.html');
  } finally {
    await game.close();
  }
});
