import { formatReleaseDate } from './dates.js';
import { articleCategoryTone, normalizeArticleCategory } from './article-category.js';
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
// Shared by the static build fallback and browser renderer.
export function articleMarkup(article) {
  const thumb = article.thumbnail;
  const media = thumb ? `<img class="article-card-image" src="${escape(thumb.path)}" width="${escape(thumb.width)}" height="${escape(thumb.height)}" alt="" loading="lazy" decoding="async">` : '';
  return `<li data-item-id="${escape(article.id)}"><a class="card article-card" data-article-tone="${articleCategoryTone(article.category)}" href="${escape(article.href)}" aria-label="${escape(article.title)}"${article.id === '9-truyen-tren-tobirift' ? ' data-story-overview' : ''}>
    ${media}<span class="article-card-body">
      <span class="article-card-title">${escape(article.title)}</span>
      <span class="article-card-excerpt">${escape(article.excerpt)}</span>
      <span class="article-card-meta"><time class="release-date" datetime="${escape(article.date)}">${escape(formatReleaseDate(article.date))}</time><span class="article-meta-separator"> · </span><span class="article-card-category">${escape(normalizeArticleCategory(article.category))}</span></span>
    </span></a></li>`;
}
export function articleCard(article) {
  const template = document.createElement('template');
  template.innerHTML = articleMarkup(article);
  return template.content.firstElementChild;
}
