import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAMES, LISTED_GAMES } from '../data/games.js';
import { GAME_CATEGORIES, gameCategoryLabel, gameMatchesCategory, nextGameInCategory, selectGameCategory } from '../data/game-categories.js';
import { gameCategoryUrl } from '../src/features/catalog/category-url.js';
import { COLLECTIONS } from '../src/features/catalog/collections.js';
import { sortedItems, paginate } from '../src/features/catalog/engine.js';
import { assertReleaseDate, formatReleaseDate } from '../src/features/catalog/dates.js';
import { SITE_ORIGIN } from './site-config.mjs';
// Same-day launches must retain their known release moments: date-only
// values would let the ID tie-break reorder them. The descending-releasedAt
// assertion in the COLLECTIONS loop below covers every pair, so no story
// pair is hardcoded here.
const stories = sortedItems(COLLECTIONS.stories);
const provenance = JSON.parse(readFileSync(
  new URL('../docs/catalog-release-provenance.json', import.meta.url), 'utf8'));
// Bootstrap branches have a publication day but no main integration receipt yet.
// Once a receipt exists, keep enforcing its precise immutable timestamp.
const pendingBootstrap = new Set(stories.filter(story =>
  !Object.hasOwn(provenance, story.id) && /^\d{4}-\d{2}-\d{2}$/.test(story.releasedAt)
).map(story => story.id));
// A brand-new game may use its intended publication day until main supplies
// the exact first integration receipt. Existing receipts may never regress.
for (const game of GAMES.filter(item => item.pendingRelease === true)) {
  assert.ok(!Object.hasOwn(provenance, game.id), `${game.id}: finalized receipt already exists`);
  assert.match(game.releasedAt, /^\d{4}-\d{2}-\d{2}$/, `${game.id}: use only the publication day before main integration`);
  pendingBootstrap.add(game.id);
}
for (const story of stories) {
  if (pendingBootstrap.has(story.id)) continue;
  assert.ok(story.releasedAt.length > 10,
    `${story.id}: preserve the known first-main-integration timestamp`);
}
for (const [name, config] of Object.entries(COLLECTIONS)) {
  const ordered = sortedItems(config);
  assert.equal(new Set(ordered.map(item => item.id)).size, config.source.length);
  for (let i = 1; i < ordered.length; i++) assert(Date.parse(config.date(ordered[i-1])) >= Date.parse(config.date(ordered[i])));
  const reversed = sortedItems(config, [...config.source].reverse());
  assert.deepEqual(ordered, reversed, `${name}: ties must not depend on registry order`);
  const pages = Math.max(1, Math.ceil(ordered.length / config.pageSize));
  const joined = [];
  for (let page = 1; page <= pages; page++) {
    const slice = paginate(ordered, config.pageSize, page);
    assert.equal(slice.total, config.source.length);
    assert.equal(slice.pages, pages);
    joined.push(...slice.items);
  }
  assert.deepEqual(joined, ordered);
  for (const invalid of ['x', '', 0, -1, '-Infinity']) assert.equal(paginate(ordered, config.pageSize, invalid).page, 1);
  assert.equal(paginate(ordered, config.pageSize, 999999).page, pages);
  const missing = { ...config, date: () => undefined };
  assert.throws(() => sortedItems(missing), /ngày ra mắt/);
  assert.equal(paginate([], config.pageSize, 99).page, 1);
  console.log(`${name}: ${ordered.length} records / ${config.pageSize} / ${pages} pages; dates, sort, ties, slices, totals, clamp PASS`);
}
for (const bad of [null, undefined, '', 'no-date', '2026-02-30', '2026-13-01']) assert.throws(() => assertReleaseDate(bad));
assert.equal(formatReleaseDate('2026-12-03'), 'Ra mắt: 03/12/2026');
assert.match(formatReleaseDate('2026-12-03T18:12:00Z'), /04\/12\/2026.*01:12/);

// R-01: every registry releasedAt must equal the provenance record, so a
// mistyped date fails loudly instead of silently changing sort order.
// Articles use `date`, not `releasedAt`, and are not covered here.
const dated = [...COLLECTIONS.stories.source, ...GAMES];
const provenanceIds = new Set(Object.keys(provenance));
for (const item of dated) {
  if (pendingBootstrap.has(item.id)) continue;
  assert.ok(provenanceIds.has(item.id), `provenance: missing entry for ${item.id}`);
  assert.equal(item.releasedAt, provenance[item.id].releasedAt,
    `${item.id}: registry releasedAt ${item.releasedAt} != provenance ${provenance[item.id].releasedAt}`);
}
for (const id of provenanceIds) {
  assert.ok(dated.some(item => item.id === id), `provenance: orphan entry ${id}`);
}
console.log(`provenance: ${dated.length - pendingBootstrap.size} receipts match; ${pendingBootstrap.size} bootstrap publication days await main integration`);

assert.deepEqual(COLLECTIONS.games.source, LISTED_GAMES, 'Library must use listed games only');

const officialCategoryIds = ['driving_racing', 'shooting', 'girls', 'thinking', 'sports', 'adventure_rpg',
  'skill', 'action_fighting', 'strategy_defense', 'management', 'fun', 'arcade_classic', 'kids_educational'];
assert.deepEqual(GAME_CATEGORIES.map(({ id }) => id), officialCategoryIds);
assert.deepEqual(COLLECTIONS.games.categoryOptions, GAME_CATEGORIES);
for (const { id, label } of GAME_CATEGORIES) {
  assert.ok(label.trim(), id);
  assert.equal(selectGameCategory(id, []), id, 'Known categories survive even when empty');
  assert.equal(new URL(gameCategoryUrl(id), 'https://tobirift.com').searchParams.get('cat'), id);
}
assert.equal(selectGameCategory('unknown-category', LISTED_GAMES), '');
for (const game of GAMES) {
  assert.ok(gameCategoryLabel(game.category), game.id + ': expected one valid category');
  assert.equal(gameMatchesCategory(game, game.category), true);
}
const firstTwo = [
  { id: 'a', href: '/games/a.html', category: 'thinking', legacyCategory: 'Trí tuệ' },
  { id: 'b', href: '/games/b.html', category: 'thinking', legacyCategory: 'Xếp số' },
];
const historicCategory = selectGameCategory('Trí tuệ'.normalize('NFD'), firstTwo);
assert.equal(historicCategory, 'Trí tuệ');
assert.deepEqual(firstTwo.filter(game => gameMatchesCategory(game, historicCategory)).map(({ id }) => id), ['a']);
assert.deepEqual(firstTwo.filter(game => gameMatchesCategory(game, 'thinking')).map(({ id }) => id), ['a', 'b']);
assert.equal(nextGameInCategory({ ...firstTwo[0] }, firstTwo)?.id, 'b');
assert.equal(nextGameInCategory(firstTwo[1], firstTwo)?.id, 'a');
assert.equal(nextGameInCategory({ id: 'c', category: 'sports' }, firstTwo, '/games/a.html')?.id, 'a');
assert.equal(nextGameInCategory({ id: 'c', category: 'sports' }, firstTwo, '/games/retired.html'), undefined);

const sitemap = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
const linkedGames = LISTED_GAMES.map(game => [
  game.id,
  readFileSync(new URL(`..${game.href}`, import.meta.url), 'utf8'),
]);
for (const game of GAMES.filter(entry => entry.listed === false)) {
  const page = readFileSync(new URL(`..${game.href}`, import.meta.url), 'utf8');
  assert.match(page, /<meta name="robots" content="noindex">/, `${game.id}: unlisted direct page must be noindex`);
  assert(!sitemap.includes(`${SITE_ORIGIN}${game.href}<`), `${game.id}: unlisted game in sitemap`);
  for (const [id, html] of linkedGames) {
    assert(!html.includes(`href="${game.href}"`), `${id}: links to unlisted game ${game.id}`);
  }
}
