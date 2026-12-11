import { GAMES_COLLECTION, featuredGame } from '../features/catalog/games-collection.js?v=153a95d4bc52';
import { gameThumb } from '../features/catalog/game-card.js?v=8162ebca0c6c';
import { mountLibrary } from '../features/catalog/library-controls.js?v=990f2098d393';
import { initThemeToggle } from '../features/theme/theme-toggle.js';

initThemeToggle();

const find = selector => document.querySelector(selector);

function showFeatured() {
  const featured = featuredGame(GAMES_COLLECTION.source);
  if (!featured) return;
  const link = find('#game-featured-link');
  link.href = featured.href;
  link.setAttribute('aria-label', `Chơi ngay: ${featured.title}`);
  find('#game-featured-title').textContent = featured.title;
  find('#game-featured-description').textContent = featured.description;
  find('#game-featured-art').replaceChildren(gameThumb(featured));
  find('#game-featured').hidden = false;
}

// Don't leave an empty list and hidden controls when the catalog fails to mount.
try {
  await mountLibrary(GAMES_COLLECTION, {
    controls: find('.game-library-controls'),
    search: find('#game-search'),
    sort: find('#game-sort'),
    filters: find('.game-library-filters'),
    results: find('.game-library-results'),
    empty: find('#game-empty'),
    resetControls: [find('#game-reset'), find('#game-empty-reset')],
  });
  showFeatured();
} catch {
  find('#game-error').hidden = false;
} finally {
  find('#game-loading').hidden = true;
  document.documentElement.dataset.catalogMounted = 'true';
}
