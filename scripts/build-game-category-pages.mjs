import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GAMES, LISTED_GAMES } from '../data/games.js';
import { gameCategoryLabel, nextGameInCategory } from '../data/game-categories.js';
import { gameCategoryUrl } from '../src/features/catalog/category-url.js';

const escape = value => value.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const byHref = new Map(LISTED_GAMES.map(game => [game.href, game]));

export function syncGameCategoryPages(root, { check = false } = {}) {
  const updates = new Map();
  const read = file => updates.get(file) ?? readFileSync(join(root, file), 'utf8');
  const version = file => createHash('sha256').update(read(file)).digest('hex').slice(0, 12);
  const edit = (file, fn) => updates.set(file, fn(read(file)));

  // Version existing public entry chains inside the same generator as the
  // static category anchors. Keep game-common's unversioned entry as a single
  // module URL: the individual game modules also import it for controls.
  function pin(file, dependencies) {
    edit(file, text => {
      for (const dependency of dependencies) {
        const name = basename(dependency).replace('.', '\\.');
        const path = new RegExp('(\\/' + name + ')(?:\\?v=[a-f0-9]+)?(?=[\'"])', 'g');
        assert.equal([...text.matchAll(path)].length, 1, file + ': missing or duplicate edge to ' + dependency);
        text = text.replace(path, (_, prefix) => prefix + '?v=' + version(dependency));
      }
      return text;
    });
  }
  pin('data/story-overview.js', ['data/games.js']);
  pin('src/features/shared/game-common.js', ['data/games.js', 'data/game-categories.js']);
  pin('src/features/catalog/game-card.js', ['data/game-categories.js']);
  pin('src/features/catalog/games-collection.js', ['data/games.js', 'data/game-categories.js', 'src/features/catalog/game-card.js']);
  pin('src/features/welcome/portal-lead.js', ['src/features/welcome/portal-pivot.js']);
  pin('src/features/welcome/portal-scene.js', ['src/features/welcome/portal-pivot.js', 'src/features/welcome/portal-lead.js', 'src/features/welcome/portal-camera.js', 'src/features/welcome/portal-lighting.js', 'src/features/welcome/portal-idle-rig.js', 'src/features/welcome/portal-turn.js']);
  pin('src/pages/home.js', ['data/games.js', 'data/story-overview.js', 'src/features/welcome/welcome-gate.js', 'src/features/welcome/portal-scene.js']);
  pin('src/pages/games.js', ['src/features/catalog/games-collection.js', 'src/features/catalog/game-card.js', 'src/features/catalog/library-controls.js']);
  pin('index.html', ['src/pages/home.js', 'assets/styles/welcome-portal.css']);
  pin('games/index.html', ['src/pages/games.js']);

  for (const game of GAMES) {
    const path = game.href.slice(1);
    const label = gameCategoryLabel(game.category);
    assert.ok(label, path + ': unknown primary category');
    const anchor = '<a class="game-category-link" href="' + escape(gameCategoryUrl(game.category)) + '">' + escape(label) + '</a>';
    edit(path, original => {
      // The taxonomy and the authored related links now own these choices.
      let html = original.replace(/ data-(?:same-category|nearby-games)="[^"]*"/g, '');
      function field(pattern, replacement, key) {
        assert.match(html, pattern, path + ': expected ' + key);
        html = html.replace(pattern, replacement);
      }
      // The center-only Đào vàng shell intentionally has no breadcrumb.
      if (html.includes('class="game-breadcrumb"')) {
        field(/(<nav class="game-breadcrumb"[^>]*>\s*<ol>\s*<li>[^\n]+<\/li>\s*<li>[^\n]+<\/li>\s*<li>)(?:[^<]*|<a (?:class="game-category-link" )?href="[^"]*">[^<]*<\/a>)(<\/li>\s*<li aria-current="page">)/,
          (_, before, after) => before + anchor + after, 'breadcrumb category');
      }
      field(/(<div class="game-meta(?: [^"]*)?"[^>]*>\s*)(?:<span>[^<]*<\/span>|<a (?:class="game-category-link" )?href="[^"]*">[^<]*<\/a>)/,
        (_, before) => before + anchor, 'metadata category');
      if (game.href === '/games/an-phieu-du.html') {
        assert.ok(!html.includes('data-game-next'), path + ': the game uses the library link in its header');
      } else {
        field(/(<a data-game-next href=")([^"]+)(")/, (_, before, href, after) =>
          before + (nextGameInCategory(game, LISTED_GAMES, href)?.href ?? '/games/') + after, 'next game');
      }
      return html.replace(/(<li><a class="card game-card" href="([^"]+)">[\s\S]*?<span class="game-card-meta"><span>)[^<]*(<\/span>)/g,
        (_, before, href, after) => {
          const related = byHref.get(href);
          assert.ok(related, path + ': related game must be listed: ' + href);
          return before + escape(gameCategoryLabel(related.category)) + after;
        });
    });
  }

  const stale = [...updates].filter(([file, html]) => html !== readFileSync(join(root, file), 'utf8'));
  if (check) assert.equal(stale.length, 0, stale.map(([file]) => file).join(', ') + ': category content stale; run node scripts/build-game-category-pages.mjs');
  else for (const [file, html] of stale) writeFileSync(join(root, file), html);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  syncGameCategoryPages(resolve(import.meta.dirname, '..'), { check: process.argv.includes('--check') });
}
