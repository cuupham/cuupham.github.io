// Agent-only: regenerate optional canon seeds after BIBLE/series updates.
// Reader also consumes current info.js and infers new names per chapter automatically.
import { readFile, writeFile } from 'node:fs/promises';
import { STORIES } from '../../data/stories.js';
import { layCacTap } from '../../src/features/novel/story-data.js';
import { inferNames, namesFromInfo } from '../../src/features/novel/proper-names.js';
const seeds = {};
for (const { id, highlightProperNames } of STORIES) {
  if (highlightProperNames !== true) continue;
  const { STORY_INFO } = await import(`../../data/${id}/info.js`);
  const seriesPath = new URL(`../../data/${id}/series.json`, import.meta.url);
  const biblePath = new URL(`../../data/${id}/BIBLE.md`, import.meta.url);
  const series = JSON.parse(await readFile(seriesPath, 'utf8').catch(() => '{}'));
  const bible = await readFile(biblePath, 'utf8').catch(() => '');
  const paragraphs = [];
  for (const tap of layCacTap(STORY_INFO)) {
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
  seeds[id] = [...new Set([...namesFromInfo(STORY_INFO), ...namesFromInfo(series), ...explicit,
    ...attestedCanon, ...inferNames(paragraphs)])].sort();
}
await writeFile(new URL('../../src/features/novel/proper-name-seeds.js', import.meta.url),
  '// Generated canon seeds: node tools/proper-names/generate.mjs; runtime info + chapter inference remain current.\nexport const PROPER_NAME_SEEDS = ' + JSON.stringify(seeds, null, 2) + ';\n');
console.log(JSON.stringify({ stories: Object.keys(seeds).length, names: Object.values(seeds).reduce((n, v) => n + v.length, 0) }));
