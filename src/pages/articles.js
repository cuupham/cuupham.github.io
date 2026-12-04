import { COLLECTIONS } from '../features/catalog/collections.js';
import { mountLibrary } from '../features/catalog/library-controls.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
initThemeToggle();
initReveal();
await mountLibrary(COLLECTIONS.articles, {
  controls: document.querySelector('.article-library-controls'),
  search: document.querySelector('#article-search'),
  sort: document.querySelector('#article-sort'),
  filters: document.querySelector('.article-library-filters'),
  results: document.querySelector('.article-library-results'),
});
