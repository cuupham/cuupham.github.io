import { formatReleaseDate } from './dates.js';
import { normalizeArticleCategory } from './article-category.js';
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
// Shared by the static build fallback and browser renderer.
export function articleMarkup(article) {
  return `<li data-item-id="${escape(article.id)}"><a class="card article-card" href="${escape(article.href)}"${article.id === '9-truyen-tren-tobirift' ? ' data-story-overview' : ''}>
    <span class="article-card-body">
      <span class="article-card-title">${escape(article.title)}</span>
      <span class="article-card-meta"><time class="release-date" datetime="${escape(article.date)}">${escape(formatReleaseDate(article.date))}</time><span class="article-meta-separator"> · </span><span class="article-card-category">${escape(normalizeArticleCategory(article.category))}</span></span>
      <span class="article-card-excerpt">${escape(article.excerpt)}</span>
    </span></a></li>`;
}
export function articleCard(article) {
  const template = document.createElement('template');
  template.innerHTML = articleMarkup(article);
  return template.content.firstElementChild;
}
