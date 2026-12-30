// Agent-only: regenerate optional canon seeds after BIBLE/series updates.
// Reader also consumes current info.js and infers new names per chapter automatically.
import { readFile, writeFile } from 'node:fs/promises';
import { STORIES } from '../../data/stories.js';
import { getStoryVolumes } from '../../src/features/novel/story-data.js';
import { inferNames, namesFromInfo } from '../../src/features/novel/proper-names.js';
// Seeds the generator must never emit again (L2-P2-20): common nouns that
// chapter inference mistook for character names.
const SEED_DENYLIST = {
  'ga-cuoi-khong-co-trai-dat': new Set(['Tin']),
};
const seeds = {};
for (const { id, highlightProperNames } of STORIES) {
  if (highlightProperNames !== true) continue;
  const { STORY_INFO } = await import(`../../data/${id}/info.js`);
  const seriesPath = new URL(`../../data/${id}/series.json`, import.meta.url);
  const biblePath = new URL(`../../data/${id}/BIBLE.md`, import.meta.url);
  const series = JSON.parse(await readFile(seriesPath, 'utf8').catch(() => '{}'));
  const bible = await readFile(biblePath, 'utf8').catch(() => '');
  const paragraphs = [];
  for (const tap of getStoryVolumes(STORY_INFO)) {
    for (const chapter of tap.cacChuong) {
      const { CHUONG } = await import(`../../data/${id}/${tap.id}/chuong-${chapter.soChuong}.js`);
      paragraphs.push(...CHUONG.noiDung);
    }
  }
  const prose = [...(STORY_INFO.nhanVat ?? []).map(p => p.vaiTro ?? ''), bible];
  // Structured location/organization lists, when provided, carry explicit names.
  const lists = ['diaDanh', 'diaDiem', 'toChuc', 'places', 'organizations'];
  const explicit = [STORY_INFO, series].flatMap(source => lists.flatMap(field =>
    (source[field] ?? []).map(p => typeof p === 'string' ? p : p.ten ?? p.name ?? '')));
  const corpus = paragraphs.join('\n').normalize('NFC');
  const attestedCanon = inferNames(prose).filter(name => corpus.includes(name));
  // L2-P2-20: drop single-letter seeds ("A", "N" bold every standalone
  // letter) and denylisted false positives. "Tin" is the common noun
  // (news/message) in Ga Cuối chapters, not a character — info.js nhanVat
  // lists only Đào Kha, An, Tín, Lụa, Uyên. Place-name seeds stay: they
  // match no nhanVat name by design, so the cross-check is the denylist,
  // not a nhanVat-only filter.
  seeds[id] = [...new Set([...namesFromInfo(STORY_INFO), ...namesFromInfo(series), ...explicit,
    ...attestedCanon, ...inferNames(paragraphs)])].filter(name =>
    name.length > 1 && !(SEED_DENYLIST[id]?.has(name))).sort();
}
await writeFile(new URL('../../src/features/novel/proper-name-seeds.js', import.meta.url),
  '// Generated canon seeds: node tools/proper-names/generate.mjs; runtime info + chapter inference remain current.\nexport const PROPER_NAME_SEEDS = ' + JSON.stringify(seeds, null, 2) + ';\n');
console.log(JSON.stringify({ stories: Object.keys(seeds).length, names: Object.values(seeds).reduce((n, v) => n + v.length, 0) }));
