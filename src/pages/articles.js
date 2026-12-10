import { ARTICLES_COLLECTION } from '../features/catalog/articles-collection.js';
import { mountLibrary } from '../features/catalog/library-controls.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const controls = document.querySelector('.article-library-controls');
const list = document.querySelector(ARTICLES_COLLECTION.list);
if (controls && list) {
  const results = controls.querySelector('.article-library-results');
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'button article-library-reset';
  reset.hidden = true;
  reset.textContent = 'Xóa bộ lọc';
  const summary = document.createElement('div');
  summary.className = 'article-library-summary';
  results.replaceWith(summary);
  summary.append(results, reset);

  const empty = document.createElement('section');
  empty.className = 'article-library-empty';
  empty.hidden = true;
  const title = document.createElement('h2');
  title.textContent = 'Không tìm thấy bài viết';
  const hint = document.createElement('p');
  hint.textContent = 'Thử từ khóa ngắn hơn hoặc bỏ lọc chuyên mục.';
  const emptyReset = document.createElement('button');
  emptyReset.type = 'button';
  emptyReset.className = 'button article-library-reset';
  emptyReset.textContent = 'Xem tất cả bài viết';
  empty.append(title, hint, emptyReset);
  list.before(empty);

  await mountLibrary(ARTICLES_COLLECTION, {
    controls,
    search: controls.querySelector('#article-search'),
    sort: controls.querySelector('#article-sort'),
    filters: controls.querySelector('.article-library-filters'),
    results,
    empty,
    resetControls: [reset, emptyReset],
    revealSelectedCategory: true,
  });
}
