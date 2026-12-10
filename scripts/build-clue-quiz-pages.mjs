import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GAMES } from '../data/games.js';
import { gameCategoryUrl } from '../src/features/catalog/category-url.js';

const PAGES = [
  { id: 'doan-mon-an' },
  { id: 'doan-quoc-gia', localStyle: 'doan-quoc-gia.css' },
  { id: 'doan-con-vat' },
];
const STYLES = ['clue-quiz.css'];

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function revision(content) {
  return createHash('sha256').update(content).digest('hex').slice(0, 12);
}

export function syncClueQuizPages(root, { check = false } = {}) {
  const quizVersion = revision(readFileSync(join(root, 'src/features/quiz/clue-quiz.js')));
  const versions = new Map(STYLES.map(name => [
    name, revision(readFileSync(join(root, 'assets/styles', name))),
  ]));
  for (const { id, localStyle } of PAGES) {
    const game = GAMES.find(item => item.id === id);
    assert.ok(game, `Missing quiz ${id} in data/games.js`);
    const category = escapeHtml(game.category);
    const link = `<a class="game-category-link" href="${escapeHtml(gameCategoryUrl(game.category))}">${category}</a>`;
    // Version both edges of the HTML → entry → shared quiz graph so an
    // older cached controller cannot expect controls the new HTML removed.
    const entryPath = `/src/pages/${id}.js`;
    const entryFile = join(root, entryPath.slice(1));
    const originalEntry = readFileSync(entryFile, 'utf8');
    const quizImport = /'\.\.\/features\/quiz\/clue-quiz\.js(?:\?v=[a-f0-9]+)?'/;
    assert.match(originalEntry, quizImport, `Expected quiz import in ${entryPath}`);
    const entry = originalEntry.replace(quizImport, `'../features/quiz/clue-quiz.js?v=${quizVersion}'`);
    if (check) assert.equal(entry, originalEntry, `${entryPath} is stale. Run node scripts/build-clue-quiz-pages.mjs`);
    else if (entry !== originalEntry) writeFileSync(entryFile, entry);
    const file = join(root, game.href.slice(1));
    const original = readFileSync(file, 'utf8');
    let html = original;
    const replaceRequired = (pattern, replacement) => {
      assert.match(html, pattern, `Expected generated field in ${game.href}`);
      html = html.replace(pattern, replacement);
    };

    const pageVersions = localStyle
      ? [...versions, [localStyle, revision(readFileSync(join(root, 'assets/styles', localStyle)))]]
      : versions;
    for (const [name, revision] of pageVersions) {
      const href = `/assets/styles/${name}`;
      const pattern = new RegExp(`href="${href.replace('.', '\\.')}(?:\\?v=[a-f0-9]+)?"`);
      replaceRequired(pattern, `href="${href}?v=${revision}"`);
    }
    replaceRequired(
      new RegExp(`src="${entryPath.replace('.', '\\.')}(?:\\?v=[a-f0-9]+)?"`),
      `src="${entryPath}?v=${revision(entry)}"`,
    );
    // Only the category immediately before the current breadcrumb and the
    // first metadata chip are generated. The static anchors work before JS.
    replaceRequired(
      /(<nav class="game-breadcrumb"[^>]*>\s*<ol>\s*<li>[^\n]+<\/li>\s*<li>[^\n]+<\/li>\s*<li>)(?:[^<]*|<a class="game-category-link" href="[^"]*">[^<]*<\/a>)(<\/li>\s*<li aria-current="page">)/,
      (_, start, end) => start + link + end,
    );
    replaceRequired(
      /(<div class="game-meta">\s*)(?:<span>[^<]*<\/span>|<a class="game-category-link" href="[^"]*">[^<]*<\/a>)/,
      (_, start) => start + link,
    );
    if (check) assert.equal(html, original, `${game.href} is stale. Run node scripts/build-clue-quiz-pages.mjs`);
    else if (html !== original) writeFileSync(file, html);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  syncClueQuizPages(resolve(import.meta.dirname, '..'), { check: process.argv.includes('--check') });
}
