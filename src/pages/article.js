import { ARTICLE_META } from '../../data/article-meta.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

// Article bodies live in per-date batch modules; the detail page loads only
// the batch its article belongs to (L1-P2-16) instead of all three batches
// (492 KB of static JS). The date in the lightweight metadata names the
// batch; if the date ever points nowhere, the other batches are tried in
// order before giving up, so a new batch cannot silently 404 an old article.
const BATCHES = [
  { dates: new Set(['2026-12-03']), load: () => import('../../data/articles/articles-dec-03.js').then(module => module.ARTICLES_DEC_03) },
  { dates: new Set(['2026-12-02']), load: () => import('../../data/articles/articles-dec-02.js').then(module => module.ARTICLES_DEC_02) },
  { dates: new Set(['2026-12-01', '2026-11-30']), load: () => import('../../data/articles/articles-nov-30-dec-01.js').then(module => module.ARTICLES_NOV_30_DEC_01) },
];

async function loadArticleEntry(meta) {
  const dated = BATCHES.find(batch => batch.dates.has(meta.date));
  const ordered = dated ? [dated, ...BATCHES.filter(batch => batch !== dated)] : BATCHES;
  for (const batch of ordered) {
    const entry = (await batch.load()).find(({ id }) => id === meta.id);
    if (entry) return entry;
  }
  return null;
}

// Block HTML is authored in the article registry (ARTICLE-STANDARD.md:
// lede paragraph, image slots, h2 sections, lists, one callout max).
// The story overview carries its lede as a loader instead of a block.
async function loadArticleBody(entry) {
  return entry.loadLede ? [await entry.loadLede(), ...entry.body] : entry.body;
}

const articleId = new URLSearchParams(location.search).get('bai');
const meta = ARTICLE_META.find(({ id }) => id === articleId);

if (!meta) {
  const title = document.querySelector('#article-not-found h1').textContent;
  document.title = 'Không tìm thấy bài viết — Tobirift';
  document.querySelector('meta[name="description"]').content = title;
  document.querySelector('meta[property="og:title"]').content = document.title;
  document.querySelector('meta[property="og:description"]').content = title;
  document.querySelector('#article-not-found').hidden = false;
  document.querySelector('#article-loading').hidden = true;
} else {
  const ogURL = document.querySelector('meta[property="og:url"]');
  const canonical = document.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = new URL(meta.href, ogURL.content).href;
  document.head.append(canonical);

  document.title = `${meta.title} — Tobirift`;
  document.querySelector('meta[name="description"]').content = meta.excerpt;
  ogURL.content = canonical.href;
  document.querySelector('meta[property="og:title"]').content = document.title;
  document.querySelector('meta[property="og:description"]').content = meta.excerpt;

  const publication = document.createElement('meta');
  publication.setAttribute('property', 'article:published_time');
  publication.content = meta.date;
  document.head.append(publication);

  document.querySelector('#article-title').textContent = meta.title;
  document.querySelector('#article-category').textContent = meta.category;
  const date = document.querySelector('#article-date');
  date.dateTime = meta.date;
  date.textContent = meta.date.split('-').reverse().join('/');

  // A body that cannot load must show an error, not an empty page with the
  // article shell hidden forever (L1-P1-13).
  try {
    const entry = await loadArticleEntry(meta);
    if (!entry) throw new Error(`Article body not found for "${meta.id}"`);
    const body = document.querySelector('.article-body');
    body.innerHTML = (await loadArticleBody(entry)).join('\n');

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

    if (body.firstElementChild?.textContent !== meta.excerpt) {
      const excerpt = document.querySelector('#article-excerpt');
      excerpt.textContent = meta.excerpt;
      excerpt.hidden = false;
    }

    document.querySelector('#article-content').hidden = false;
  } catch {
    document.querySelector('#article-error').hidden = false;
  } finally {
    document.querySelector('#article-loading').hidden = true;
  }
}
document.documentElement.dataset.catalogMounted = 'true';

initThemeToggle();
initReveal();
