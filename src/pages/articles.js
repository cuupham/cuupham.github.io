import { ARTICLES_COLLECTION } from '../features/catalog/articles-collection.js?v=20261218-editorial';
import { mountCollection, normalize } from '../features/catalog/engine.js?v=20261218-editorial';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const controls = document.querySelector('.article-library-controls');
const list = document.querySelector(ARTICLES_COLLECTION.list);
const search = controls?.querySelector('#article-search');
if (controls && list && search) {
  const results = controls.querySelector('.article-library-results');
  const reset = controls.querySelector('.article-library-reset');
  const empty = document.querySelector('.article-library-empty');
  const entries = new Map(ARTICLES_COLLECTION.source.map(item => [
    item.id, normalize(`${item.title} ${item.id.replaceAll('-', ' ')} ${item.excerpt ?? ''}`),
  ]));
  const terms = () => normalize(search.value).trim().split(/\s+/).filter(Boolean);
  const sync = () => { reset.hidden = !search.value.trim(); };
  const catalog = await mountCollection(ARTICLES_COLLECTION, {
    results, empty,
    filter: item => terms().every(term => entries.get(item.id).includes(term)),
    urlState: {
      restore(params) {
        search.value = params.get('q') ?? '';
        sync();
      },
      write(url) {
        const query = search.value.trim();
        if (query) url.searchParams.set('q', query);
        else url.searchParams.delete('q');
        url.searchParams.delete('cat');
        url.searchParams.delete('sort');
      },
    },
  });
  search.addEventListener('input', () => {
    sync();
    catalog.updateReplace();
  });
  reset.addEventListener('click', () => {
    search.value = '';
    sync();
    catalog.update();
    search.focus();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) catalog.refresh(); });
  controls.hidden = false;
}
