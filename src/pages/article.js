import { restoreLibraryReturn } from '../features/catalog/return-link.js';
import * as ArticleCatalog from '../../data/article-meta.js?v=20261218-editorial';
import { articleCard } from '../features/catalog/article-card.js';
import { articleCategoryTone, normalizeArticleCategory } from '../features/catalog/article-category.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { articleHeadingId } from '../features/catalog/article-heading.js';
import { initReveal } from '../features/reveal/reveal.js';

// A cached older metadata module has no override map; retain the batch path.
const { ARTICLE_META, ARTICLE_BODY_MODULES = {} } = ArticleCatalog;

async function loadArticleEntry(meta) {
  if (Object.hasOwn(ARTICLE_BODY_MODULES, meta.id)) {
    try {
      const { ARTICLE_BODY: body } = await import(ARTICLE_BODY_MODULES[meta.id]);
      if (Array.isArray(body) && body.length && body.every(block => typeof block === 'string')) return { body };
    } catch {
      // A stale or failed pilot asset must not make an existing article unavailable.
    }
  }
  const { ARTICLES } = await import('../../data/articles.js?v=20261218-editorial');
  return ARTICLES.find(({ id }) => id === meta.id) ?? null;
}

// Block HTML is authored in the article registry (ARTICLE-STANDARD.md:
// lede paragraph, image slots, h2 sections, lists, one callout max).
// The story overview carries its lede as a loader instead of a block.
async function loadArticleBody(entry) {
  return entry.loadLede ? [await entry.loadLede(), ...entry.body] : entry.body;
}

// Đo phần nội dung đã lọt vào khung đọc.
function initReadingProgress() {
  const fill = document.querySelector('#article-progress-fill');
  const body = document.querySelector('.article-body');
  if (!fill || !body) return;
  const update = () => {
    const { top, height } = body.getBoundingClientRect();
    const ratio = height ? Math.min(1, Math.max(0, (innerHeight - top) / height)) : 0;
    fill.style.width = `${(ratio * 100).toFixed(1)}%`;
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(body);
  update();
}

// Nút về đầu trang: chỉ hiện sau khi cuộn qua ~1 màn hình.
function initBackToTop() {
  const button = document.querySelector('.article-back-to-top');
  if (!button) return;
  const update = () => { button.hidden = scrollY < innerHeight; };
  button.addEventListener('click', () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  addEventListener('scroll', update, { passive: true });
  update();
}

// Nút chia sẻ: ưu tiên Web Share API, nếu không thì sao chép liên kết.
function createShareButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'article-share-btn';
  button.textContent = 'Chia sẻ bài viết';
  button.addEventListener('click', async () => {
    const url = location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch (error) {
        // Cancelling native share must not change what is on the clipboard.
        if (error?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      button.textContent = 'Đã sao chép liên kết';
    } catch {
      button.textContent = 'Không sao chép được';
    }
    setTimeout(() => { button.textContent = 'Chia sẻ bài viết'; }, 2000);
  });
  return button;
}

// 3 bài liên quan cuối bài: cùng chuyên mục trước, rồi tới bài mới.
function renderRelated(current) {
  const category = normalizeArticleCategory(current.category);
  const sameCategory = [];
  const others = [];
  for (const article of ARTICLE_META) {
    if (article.id === current.id) continue;
    (normalizeArticleCategory(article.category) === category ? sameCategory : others).push(article);
  }
  const related = [...sameCategory, ...others].slice(0, 3);
  if (!related.length) return;
  const section = document.createElement('section');
  section.className = 'article-related';
  section.setAttribute('aria-label', 'Bài viết liên quan');
  const heading = document.createElement('h2');
  heading.textContent = 'Bài viết liên quan';
  const list = document.createElement('ul');
  list.className = 'article-list';
  related.forEach(article => list.append(articleCard(article)));
  section.append(heading, list);
  document.querySelector('.article-page').append(section);
}

function revealRequestedSection(body) {
  if (!location.hash) return;
  let id;
  try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  const target = document.getElementById(id);
  if (target && body.contains(target)) {
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

restoreLibraryReturn(document.querySelector('.article-page > .back-link'));

const articleId = new URLSearchParams(location.search).get('bai');
const publicArticle = ARTICLE_META.find(({ id }) => id === articleId);
const archivedArticle = !publicArticle && articleId === 'tap-hat-karaoke-o-nha'
  ? (await import('../../data/articles/archive-karaoke.js?v=4c29e46371df').catch(() => ({}))).KARAOKE_GUIDE
  : null;
const meta = publicArticle ?? archivedArticle;

if (!meta) {
  const title = document.querySelector('#article-not-found h1').textContent;
  document.title = 'Không tìm thấy bài viết — Tobirift';
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex';
  document.head.append(robots);
  document.querySelector('meta[name="description"]').content = title;
  document.querySelector('meta[property="og:title"]').content = document.title;
  document.querySelector('meta[property="og:description"]').content = title;
  document.querySelector('#article-error').hidden = true;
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

  if (archivedArticle) {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.append(robots);
  }

  const publication = document.createElement('meta');
  publication.setAttribute('property', 'article:published_time');
  publication.content = meta.date;
  document.head.append(publication);

  document.querySelector('#article-title').textContent = meta.title;
  document.querySelector('#article-category').textContent = normalizeArticleCategory(meta.category);
  document.querySelector('#article-content').dataset.articleTone = articleCategoryTone(meta.category);
  const date = document.querySelector('#article-date');
  date.dateTime = meta.date;
  date.textContent = meta.date.split('-').reverse().join('/');

  // A body that cannot load must show an error, not an empty page with the
  // article shell hidden forever (L1-P1-13).
  try {
    const entry = archivedArticle ?? await loadArticleEntry(meta);
    if (!entry) throw new Error(`Article body not found for "${meta.id}"`);
    const body = document.querySelector('.article-body');
    body.innerHTML = (await loadArticleBody(entry)).join('\n');
    const placeholders = body.querySelectorAll('.image-slot:not(:has(img, svg, video, iframe))');
    if (entry.illustration && placeholders.length === 1) {
      const slot = placeholders[0];
      const { path, width, height, variants, alt, caption } = entry.illustration;
      const image = document.createElement('img');
      image.width = width;
      image.height = height;
      image.alt = alt;
      image.decoding = 'async';
      image.loading = 'lazy';
      image.sizes = '(max-width: 39rem) calc(100vw - 2rem), 36rem';
      image.srcset = [...variants, { path, width }].map(candidate => `${candidate.path} ${candidate.width}w`).join(', ');
      image.addEventListener('error', () => slot.remove(), { once: true });
      image.src = path;
      const figcaption = document.createElement('figcaption');
      figcaption.textContent = caption;
      slot.replaceChildren(image, figcaption);
      slot.classList.add('article-editorial-figure');
      slot.removeAttribute('data-image-topic');
    } else {
      for (const slot of placeholders) slot.remove();
    }

    // Retain legacy heading fragments even without a visible table of contents.
    for (const heading of body.querySelectorAll('h2')) {
      if (!heading.id) heading.id = articleHeadingId(heading.textContent);
    }

    const excerpt = document.querySelector('#article-excerpt');
    const lede = body.firstElementChild;
    if (lede?.tagName === 'P' && lede.textContent === meta.excerpt && !lede.attributes.length) {
      excerpt.append(...lede.childNodes);
      lede.remove();
    } else {
      excerpt.textContent = meta.excerpt;
    }
    excerpt.hidden = false;

    // Chia sẻ dưới byline + cuối bài.
    const shareTop = document.createElement('div');
    shareTop.className = 'article-share';
    shareTop.append(createShareButton());
    document.querySelector('.article-head').append(shareTop);
    const shareEnd = document.createElement('div');
    shareEnd.className = 'article-share article-share--end';
    shareEnd.append(createShareButton());
    document.querySelector('#article-content').append(shareEnd);

    renderRelated(meta);
    document.querySelector('#article-error').hidden = true;
    document.querySelector('#article-content').hidden = false;
    requestAnimationFrame(() => revealRequestedSection(body));
  } catch {
    document.querySelector('#article-error').hidden = false;
  } finally {
    document.querySelector('#article-loading').hidden = true;
  }
}
document.documentElement.dataset.catalogMounted = 'true';

initThemeToggle();
initReveal();
initReadingProgress();
initBackToTop();
