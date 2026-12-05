import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLLECTIONS } from '../src/features/catalog/collections.js';
import { sortedItems, paginate } from '../src/features/catalog/engine.js';
import { assertReleaseDate, formatReleaseDate } from '../src/features/catalog/dates.js';
// Same-day launches must retain their known release moments: date-only
// values incorrectly let the ID tie-break put Ga Cuoi before Mua Mua.
const stories = sortedItems(COLLECTIONS.stories);
const storyIndex = id => stories.findIndex(story => story.id === id);
const rainIndex = storyIndex('mua-mua-duoc-dau-gia');
const stationIndex = storyIndex('ga-cuoi-khong-co-trai-dat');
assert.ok(rainIndex >= 0 && stationIndex >= 0 && rainIndex < stationIndex,
  'Mua Mua must release after Ga Cuoi and appear before it');
for (const story of stories) {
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
const provenance = JSON.parse(readFileSync(
  new URL('../docs/catalog-release-provenance.json', import.meta.url), 'utf8'));
const dated = [...COLLECTIONS.stories.source, ...COLLECTIONS.games.source];
const provenanceIds = new Set(Object.keys(provenance));
for (const item of dated) {
  assert.ok(provenanceIds.has(item.id), `provenance: missing entry for ${item.id}`);
  assert.equal(item.releasedAt, provenance[item.id].releasedAt,
    `${item.id}: registry releasedAt ${item.releasedAt} != provenance ${provenance[item.id].releasedAt}`);
}
for (const id of provenanceIds) {
  assert.ok(dated.some(item => item.id === id), `provenance: orphan entry ${id}`);
}
console.log(`provenance: ${dated.length} releasedAt values match docs/catalog-release-provenance.json`);
