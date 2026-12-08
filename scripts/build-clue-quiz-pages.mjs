import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GAMES } from '../data/games.js';
import { gameCategoryUrl } from '../src/features/catalog/category-url.js';

const SLUGS = ['doan-mon-an', 'doan-quoc-gia', 'doan-con-vat'];
const STYLES = ['games.css', 'clue-quiz.css'];

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function syncClueQuizPages(root, { check = false } = {}) {
  const versions = new Map(STYLES.map(name => [
    name, createHash('sha256').update(readFileSync(join(root, 'assets/styles', name))).digest('hex').slice(0, 12),
  ]));
  for (const id of SLUGS) {
    const game = GAMES.find(item => item.id === id);
    assert.ok(game, `Missing quiz ${id} in data/games.js`);
    const category = escapeHtml(game.category);
    const link = `<a class="game-category-link" href="${escapeHtml(gameCategoryUrl(game.category))}">${category}</a>`;
    const file = join(root, game.href.slice(1));
    const original = readFileSync(file, 'utf8');
    let html = original;
    const replaceRequired = (pattern, replacement) => {
      assert.match(html, pattern, `Expected generated field in ${game.href}`);
      html = html.replace(pattern, replacement);
    };

    for (const [name, revision] of versions) {
      const href = `/assets/styles/${name}`;
      const pattern = new RegExp(`href="${href.replace('.', '\\.')}(?:\\?v=[a-f0-9]+)?"`);
      replaceRequired(pattern, `href="${href}?v=${revision}"`);
    }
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
