import { COLLECTIONS } from '../features/catalog/collections.js';
import { mountLibrary } from '../features/catalog/library-controls.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
initThemeToggle();
initReveal();
await mountLibrary(COLLECTIONS.games, {
  controls: document.querySelector('.game-library-controls'),
  search: document.querySelector('#game-search'),
  sort: document.querySelector('#game-sort'),
  filters: document.querySelector('.game-library-filters'),
  results: document.querySelector('.game-library-results'),
});
