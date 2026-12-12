import { formatReleaseDate } from './dates.js';
import { articleCategoryTone, normalizeArticleCategory } from './article-category.js';
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
// Shared by the static build fallback and browser renderer.
export function articleMarkup(article, { showCategory = true } = {}) {
  const thumb = article.thumbnail;
  const media = thumb ? `<img class="article-card-image" src="${escape(thumb.path)}" width="${escape(thumb.width)}" height="${escape(thumb.height)}" alt="" loading="lazy" decoding="async">` : '';
  const category = showCategory ? `<span class="article-meta-separator"> · </span><span class="article-card-category">${escape(normalizeArticleCategory(article.category))}</span>` : '';
  return `<li data-item-id="${escape(article.id)}"><a class="card article-card" data-article-tone="${articleCategoryTone(article.category)}" href="${escape(article.href)}" aria-label="${escape(article.title)}"${article.id === '9-truyen-tren-tobirift' ? ' data-story-overview' : ''}>
    ${media}<span class="article-card-body">
      <span class="article-card-title">${escape(article.title)}</span>
      <span class="article-card-excerpt">${escape(article.excerpt)}</span>
      <span class="article-card-meta"><time class="release-date" datetime="${escape(article.date)}">${escape(formatReleaseDate(article.date))}</time>${category}</span>
    </span></a></li>`;
}
export function articleCard(article) {
  const template = document.createElement('template');
  template.innerHTML = articleMarkup(article);
  return template.content.firstElementChild;
}

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});
function publicationDay(value) {
  if (value.length === 10) return value;
  const parts = Object.fromEntries(dayFormat.formatToParts(new Date(value)).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Build-time fallback and browser use the same Vietnamese-local day grouping.
export function articleFeedMarkup(items) {
  const groups = new Map();
  for (const item of items) {
    const day = publicationDay(item.date);
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(item);
  }
  return [...groups].map(([day, entries]) => {
    const [year, month, date] = day.split('-');
    return `<section class="article-date-group"><h2 class="article-date-heading"><time datetime="${escape(day)}">${escape(date + '/' + month + '/' + year)}</time></h2>
    <ul class="article-list">${entries.map(item => articleMarkup(item, { showCategory: false })).join('\n')}</ul></section>`;
  }).join('\n');
}

export function articleFeedNodes(items) {
  const template = document.createElement('template');
  template.innerHTML = articleFeedMarkup(items);
  return [...template.content.children];
}
