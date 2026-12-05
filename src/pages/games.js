import { GAMES_COLLECTION } from '../features/catalog/games-collection.js';
import { gameRecord } from '../features/catalog/game-card.js';
import { mountLibrary } from '../features/catalog/library-controls.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
initThemeToggle();
initReveal();
const moveRecordGames = new Set(['xep-bong', 'xoay-hinh']);
const highScore = id => moveRecordGames.has(id) ? -Infinity : gameRecord(id).score;
const games = {
  ...GAMES_COLLECTION,
  compare: {
    ...GAMES_COLLECTION.compare,
    score: (a, b) => highScore(b.id) - highScore(a.id) || 0,
  },
};

// A rejected mount must not leave an empty list with hidden controls and no
// explanation (L1-P1-13): hide the loading note either way and show the
// retry message on failure.
try {
  await mountLibrary(games, {
    controls: document.querySelector('.game-library-controls'),
    search: document.querySelector('#game-search'),
    sort: document.querySelector('#game-sort'),
    filters: document.querySelector('.game-library-filters'),
    results: document.querySelector('.game-library-results'),
  });

  // Nổi bật hôm nay (L2-P2-16): game nổi bật theo ngày có thể rơi vào trang 2
  // trong thứ tự mặc định, nên luôn có một đường dẫn tới nó ngay trang 1.
  // Thứ tự phân trang vẫn giữ nguyên sắp xếp đã chọn.
  const featured = GAMES_COLLECTION.prepare(GAMES_COLLECTION.source).find(game => game.featured);
  const featuredSlot = document.querySelector('#game-featured');
  const featuredLink = document.querySelector('#game-featured-link');
  if (featured && featuredSlot && featuredLink) {
    featuredLink.href = featured.href;
    featuredLink.textContent = featured.title;
    featuredSlot.hidden = false;
  }
} catch {
  document.querySelector('#game-error').hidden = false;
} finally {
  document.querySelector('#game-loading').hidden = true;
  document.documentElement.dataset.catalogMounted = 'true';
}
