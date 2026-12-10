const { test, expect } = require('@playwright/test');
const { createHash } = require('node:crypto');
const { mkdir, readFile, unlink, writeFile } = require('node:fs/promises');
const { dirname, join } = require('node:path');

const gamesCss = '.game { display: grid; }\n';
const coversCss = '.cover { color: teal; }\n';
const initial = `<!-- <link rel="stylesheet" href="/assets/styles/covers.css"> -->
<link rel="stylesheet" href="/assets/styles/games.css?v=0000">
<link href='../assets/styles/covers.css' rel='stylesheet'>
`;
const version = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 12);
const expected = (games, covers) => initial
  .replace('/assets/styles/games.css?v=0000', '/assets/styles/games.css?v=' + version(games))
  .replace('../assets/styles/covers.css', '/assets/styles/covers.css?v=' + version(covers));

async function fixture(testInfo) {
  const { GAMES } = await import('../data/games.js');
  const styles = await import('../scripts/build-game-shared-styles.mjs');
  const root = testInfo.outputPath('fixture');
  const pages = ['games/index.html', ...GAMES.map(({ href }) => href.slice(1))];
  const outsiders = ['games/not-in-registry.html', 'truyen/index.html', 'index.html'];
  async function set(path, content) {
    const file = join(root, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  const get = path => readFile(join(root, path), 'utf8');
  await Promise.all([
    set('assets/styles/games.css', gamesCss),
    set('assets/styles/covers.css', coversCss),
    ...[...pages, ...outsiders].map(path => set(path, initial)),
  ]);
  return { ...styles, root, pages, outsiders, get, set };
}

test('only registry game pages get canonical revisions; check mode never writes', async ({}, testInfo) => {
  const { syncGameSharedStyles, root, pages, outsiders, get, set } = await fixture(testInfo);
  expect(() => syncGameSharedStyles(root, { check: true })).toThrow(/stale shared stylesheet revisions/);
  expect(await get(pages[0])).toBe(initial);
  syncGameSharedStyles(root);
  for (const page of pages) expect(await get(page), page).toBe(expected(gamesCss, coversCss));
  for (const page of outsiders) expect(await get(page), page).toBe(initial);
  syncGameSharedStyles(root);
  syncGameSharedStyles(root, { check: true });

  const nextGames = gamesCss + '.overlay { display: flex; }\n';
  await set('assets/styles/games.css', nextGames);
  expect(() => syncGameSharedStyles(root, { check: true })).toThrow(/stale shared stylesheet revisions/);
  syncGameSharedStyles(root);
  for (const page of pages) expect(await get(page), page).toBe(expected(nextGames, coversCss));
  for (const page of outsiders) expect(await get(page), page).toBe(initial);
});

test('cover generation plans revisions from the future bytes before writing either file', async ({}, testInfo) => {
  const { planGameSharedStyles, syncGameSharedStyles, root, pages, get, set } = await fixture(testInfo);
  syncGameSharedStyles(root);
  const nextCovers = coversCss + '.cover-alt { color: blue; }\n';
  const plan = planGameSharedStyles(root, { coversCss: nextCovers });
  expect(await get(pages[0])).toBe(expected(gamesCss, coversCss));
  await set('assets/styles/covers.css', nextCovers);
  plan.write();
  for (const page of pages) expect(await get(page), page).toBe(expected(gamesCss, nextCovers));
  syncGameSharedStyles(root, { check: true });
});

for (const [name, setup, error] of [
  ['missing stylesheet', ({ set }, last) => set(last, initial.split('\n').slice(0, 2).join('\n')), /exactly one stylesheet link.*covers\.css, found 0/],
  ['duplicate stylesheet alias', ({ set }, last) => set(last, initial +
    '<LINK href=/assets/styles/covers.css?v=abcd REL="stylesheet">'), /exactly one stylesheet link.*covers\.css, found 2/],
  ['missing registered page', ({ root }, last) => unlink(join(root, last)), /ENOENT/],
]) {
  test(name + ' is rejected before earlier pages are touched', async ({}, testInfo) => {
    const repo = await fixture(testInfo);
    await setup(repo, repo.pages.at(-1));
    expect(() => repo.syncGameSharedStyles(repo.root)).toThrow(error);
    expect(await repo.get(repo.pages[0])).toBe(initial);
    expect(await repo.get(repo.pages[1])).toBe(initial);
  });
}
