import { ARTICLES, loadArticleBody } from '../../data/articles.js';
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
  // Block HTML is authored in the article registry (ARTICLE-STANDARD.md:
  // lede paragraph, image slots, h2 sections, lists, one callout max).
  body.innerHTML = (await loadArticleBody(article)).join('\n');

  // Auto table of contents from H2s (ARTICLE-STANDARD.md §2): shown when
  // an article has 2+ sections; heading ids are slugified for anchors.
  const headings = Array.from(body.querySelectorAll('h2'));
  if (headings.length >= 2) {
    const slugify = text => text.normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const nav = document.createElement('nav');
    nav.className = 'article-toc';
    nav.setAttribute('aria-label', 'Mục lục bài viết');
    const tocTitle = document.createElement('p');
    tocTitle.className = 'article-toc-title';
    tocTitle.textContent = 'Trong bài này';
    nav.append(tocTitle);
    const list = document.createElement('ul');
    headings.forEach(heading => {
      if (!heading.id) heading.id = slugify(heading.textContent);
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${heading.id}`;
      link.textContent = heading.textContent;
      item.append(link);
      list.append(item);
    });
    nav.append(list);
    body.before(nav);
  }

  if (body.firstElementChild?.textContent !== article.excerpt) {
    const excerpt = document.querySelector('#article-excerpt');
    excerpt.textContent = article.excerpt;
    excerpt.hidden = false;
  }

  document.querySelector('#article-content').hidden = false;
}

initThemeToggle();
initReveal();
