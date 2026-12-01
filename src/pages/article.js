import { ARTICLES } from '../../data/articles.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

const articleId = new URLSearchParams(location.search).get('bai');
const article = ARTICLES.find(({ id }) => id === articleId);

if (!article) {
  const title = document.querySelector('#article-not-found h1').textContent;
  document.title = 'Không tìm thấy bài viết — Tobirift';
  document.querySelector('meta[name="description"]').content = title;
  document.querySelector('meta[property="og:title"]').content = document.title;
  document.querySelector('meta[property="og:description"]').content = title;
  document.querySelector('#article-not-found').hidden = false;
} else {
  const ogURL = document.querySelector('meta[property="og:url"]');
  const canonical = document.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = new URL(article.href, ogURL.content).href;
  document.head.append(canonical);

  document.title = `${article.title} — Tobirift`;
  document.querySelector('meta[name="description"]').content = article.excerpt;
  ogURL.content = canonical.href;
  document.querySelector('meta[property="og:title"]').content = document.title;
  document.querySelector('meta[property="og:description"]').content = article.excerpt;

  const publication = document.createElement('meta');
  publication.setAttribute('property', 'article:published_time');
  publication.content = article.date;
  document.head.append(publication);

  document.querySelector('#article-title').textContent = article.title;
  document.querySelector('#article-category').textContent = article.category;
  const date = document.querySelector('#article-date');
  date.dateTime = article.date;
  date.textContent = article.date.split('-').reverse().join('/');

  const body = document.querySelector('.article-body');
  // Paragraph HTML is authored in the article registry.
  body.innerHTML = article.body.join('\n');
  if (body.firstElementChild?.textContent !== article.excerpt) {
    const excerpt = document.querySelector('#article-excerpt');
    excerpt.textContent = article.excerpt;
    excerpt.hidden = false;
  }

  document.querySelector('#article-content').hidden = false;
}

initThemeToggle();
initReveal();
