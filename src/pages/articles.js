import { ARTICLE_META } from '../../data/article-meta.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

function createCard(article) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'card article-card';
  link.href = article.href;
  if (article.id === '9-truyen-tren-tobirift') link.setAttribute('data-story-overview', '');

  const body = document.createElement('span');
  body.className = 'article-card-body';
  const title = document.createElement('span');
  title.className = 'article-card-title';
  title.textContent = article.title;

  const meta = document.createElement('span');
  meta.className = 'article-card-meta';
  const date = document.createElement('time');
  date.dateTime = article.date;
  date.textContent = article.date.split('-').reverse().join('/');
  meta.append(date, ` · ${article.category}`);

  const excerpt = document.createElement('span');
  excerpt.className = 'article-card-excerpt';
  excerpt.textContent = article.excerpt;
  body.append(title, meta, excerpt);
  link.append(body);
  item.append(link);
  return item;
}

function initArticleList(list, controls) {
  const search = document.querySelector('#article-search');
  const sort = document.querySelector('#article-sort');
  const filters = controls.querySelector('.article-library-filters');
  const results = controls.querySelector('.article-library-results');
  const collator = new Intl.Collator('vi', { numeric: true });
  const normalize = text => text.toLocaleLowerCase('vi')
    .normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');

  const cards = ARTICLE_META.map(article => ({
    article,
    item: createCard(article),
    searchable: normalize(`${article.title} ${article.id.replaceAll('-', ' ')} ${article.excerpt}`),
  }));

  const counts = new Map([['', cards.length]]);
  for (const { category } of ARTICLE_META) counts.set(category, (counts.get(category) ?? 0) + 1);
  let category = '';

  function filterCards() {
    const terms = normalize(search.value).trim().split(/\s+/);
    let visible = 0;
    for (const card of cards) {
      const matches = (!category || card.article.category === category)
        && terms.every(term => card.searchable.includes(term));
      card.item.hidden = !matches;
      if (matches) visible++;
    }
    results.textContent = visible ? `${visible} bài viết` : 'Không tìm thấy bài viết.';
  }

  const compare = {
    newest: (a, b) => b.article.date.localeCompare(a.article.date),
    oldest: (a, b) => a.article.date.localeCompare(b.article.date),
    title: (a, b) => collator.compare(a.article.title, b.article.title),
  };

  function sortCards() {
    const ordered = [...cards].sort(compare[sort.value]);
    list.replaceChildren(...ordered.map(card => card.item));
  }

  for (const [name, count] of counts) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(name === category));
    button.textContent = `${name || 'Tất cả'} (${count})`;
    button.addEventListener('click', () => {
      category = name;
      for (const chip of filters.children) chip.setAttribute('aria-pressed', String(chip === button));
      filterCards();
    });
    filters.append(button);
  }

  search.addEventListener('input', filterCards);
  sort.addEventListener('change', sortCards);
  filterCards();
  sortCards();
  controls.hidden = false;
}

initThemeToggle();
initReveal();

const list = document.querySelector('.article-list');
const controls = document.querySelector('.article-library-controls');
if (list && controls) initArticleList(list, controls);
