import { GAMES_COLLECTION, featuredGame } from '../features/catalog/games-collection.js?v=ebae2d9d4d81';
import { gameThumb } from '../features/catalog/game-card.js?v=47ef7bf8a44c';
import { mountLibrary } from '../features/catalog/library-controls.js?v=1471eb756667';
import { initThemeToggle } from '../features/theme/theme-toggle.js';

initThemeToggle();

const find = selector => document.querySelector(selector);
const empty = find('#game-empty');
const emptyTitle = empty.querySelector('h2');
const emptyDescription = empty.querySelector('p');
const searchEmptyTitle = emptyTitle.textContent;
const searchEmptyDescription = emptyDescription.textContent;
const spotlight = find('#game-featured');
const featured = featuredGame(GAMES_COLLECTION.source);
function updateFilterMessage({ category, categoryCount, query }) {
  const categoryEmpty = Boolean(category && categoryCount === 0);
  emptyTitle.textContent = categoryEmpty ? 'Danh mục này chưa có trò chơi' : searchEmptyTitle;
  emptyDescription.textContent = categoryEmpty ? 'Chọn danh mục khác hoặc xem toàn bộ thư viện.' : searchEmptyDescription;
  spotlight.hidden = !featured || Boolean(category || query);
}

function showFeatured() {
  if (!featured) return;
  const link = find('#game-featured-link');
  link.href = featured.href;
  link.setAttribute('aria-label', `Chơi ngay: ${featured.title}`);
  find('#game-featured-title').textContent = featured.title;
  find('#game-featured-description').textContent = featured.description;
  find('#game-featured-art').replaceChildren(gameThumb(featured));
}

// Don't leave an empty list and hidden controls when the catalog fails to mount.
try {
  showFeatured();
  await mountLibrary(GAMES_COLLECTION, {
    controls: find('.game-library-controls'),
    search: find('#game-search'),
    sort: find('#game-sort'),
    filters: find('.game-library-filters'),
    results: find('.game-library-results'),
    empty,
    onFilterChange: updateFilterMessage,
    resetControls: [find('#game-reset'), find('#game-empty-reset')],
  });
} catch {
  find('#game-error').hidden = false;
} finally {
  find('#game-loading').hidden = true;
  document.documentElement.dataset.catalogMounted = 'true';
}
