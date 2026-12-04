import { COLLECTIONS } from '../features/catalog/collections.js';
import { gameRecord } from '../features/catalog/game-card.js';
import { mountLibrary } from '../features/catalog/library-controls.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
initThemeToggle();
initReveal();
const moveRecordGames = new Set(['xep-bong', 'xoay-hinh']);
const highScore = id => moveRecordGames.has(id) ? -Infinity : gameRecord(id).score;
const games = {
  ...COLLECTIONS.games,
  compare: {
    ...COLLECTIONS.games.compare,
    score: (a, b) => highScore(b.id) - highScore(a.id) || 0,
  },
};

await mountLibrary(games, {
  controls: document.querySelector('.game-library-controls'),
  search: document.querySelector('#game-search'),
  sort: document.querySelector('#game-sort'),
  filters: document.querySelector('.game-library-filters'),
  results: document.querySelector('.game-library-results'),
});
