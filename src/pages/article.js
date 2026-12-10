import { restoreLibraryReturn } from '../features/catalog/return-link.js';
import * as ArticleCatalog from '../../data/article-meta.js';
import { articleCard } from '../features/catalog/article-card.js';
import { articleCategoryTone, normalizeArticleCategory } from '../features/catalog/article-category.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

// A cached older metadata module has no override map; retain the batch path.
const { ARTICLE_META, ARTICLE_BODY_MODULES = {} } = ArticleCatalog;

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
  if (Object.hasOwn(ARTICLE_BODY_MODULES, meta.id)) {
    try {
      const { ARTICLE_BODY: body } = await import(ARTICLE_BODY_MODULES[meta.id]);
      if (Array.isArray(body) && body.length && body.every(block => typeof block === 'string')) return { body };
    } catch {
      // A stale or failed pilot asset must not make an existing article unavailable.
    }
  }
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

// Thanh tiến độ đọc 2-3px trên cùng, tính theo bài (không tính footer).
function initReadingProgress() {
  const fill = document.querySelector('#article-progress-fill');
  const article = document.querySelector('#article-content');
  if (!fill || !article) return;
  const update = () => {
    if (article.hidden) { fill.style.width = '0%'; return; }
    const top = article.getBoundingClientRect().top + scrollY;
    const total = article.offsetHeight - innerHeight;
    const ratio = total > 0 ? Math.min(1, Math.max(0, (scrollY - top) / total)) : 0;
    fill.style.width = `${(ratio * 100).toFixed(1)}%`;
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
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

function trackArticleSections(body, sectionLinks) {
  if (!sectionLinks.length) return;
  let activeLink = null;
  let frame = null;
  const update = () => {
    frame = null;
    // Mốc cuộn khớp vị trí của fragment gốc: padding trang + margin đề mục.
    const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const margin = parseFloat(getComputedStyle(sectionLinks[0].heading).scrollMarginTop) || 0;
    const readingLine = Math.min(innerHeight, padding + margin + 1);
    let nextLink = null;
    for (const { heading, link } of sectionLinks) {
      if (heading.getBoundingClientRect().top > readingLine) break;
      nextLink = link;
    }
    if (activeLink === nextLink) return;
    if (activeLink) {
      activeLink.classList.remove('is-active');
      activeLink.removeAttribute('aria-current');
    }
    if (nextLink) {
      nextLink.classList.add('is-active');
      nextLink.setAttribute('aria-current', 'true');
    }
    activeLink = nextLink;
  };
  const queue = () => {
    if (frame === null) frame = requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  // Nội dung có thể đổi chiều cao khi font hoặc ảnh tải xong.
  if (typeof ResizeObserver === 'function') new ResizeObserver(queue).observe(body);
  update();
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
const meta = ARTICLE_META.find(({ id }) => id === articleId);

if (!meta) {
  const title = document.querySelector('#article-not-found h1').textContent;
  document.title = 'Không tìm thấy bài viết — Tobirift';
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
    const entry = await loadArticleEntry(meta);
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
      image.src = path;
      const figcaption = document.createElement('figcaption');
      figcaption.textContent = caption;
      slot.replaceChildren(image, figcaption);
      slot.classList.add('article-editorial-figure');
      slot.removeAttribute('data-image-topic');
    } else {
      for (const slot of placeholders) slot.remove();
    }

    // Auto table of contents from H2s (ARTICLE-STANDARD.md §2): shown only
    // for long articles (4+ sections, max 12 items); heading ids are
    // slugified for anchors.
    const headings = Array.from(body.querySelectorAll('h2'));
    const sectionLinks = [];
    if (headings.length >= 4) {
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
      headings.slice(0, 12).forEach(heading => {
        if (!heading.id) heading.id = slugify(heading.textContent);
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = `#${heading.id}`;
        link.textContent = heading.textContent;
        sectionLinks.push({ heading, link });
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

    // Thời gian đọc ước tính (~200 từ/phút cho tiếng Việt).
    const words = body.textContent.trim().split(/\s+/).filter(Boolean).length;
    const minutes = Math.max(1, Math.round(words / 200));
    const readingTime = document.createElement('span');
    readingTime.id = 'article-reading-time';
    readingTime.textContent = ` · ${minutes} phút đọc`;
    document.querySelector('.article-meta').append(readingTime);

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
    requestAnimationFrame(() => {
      revealRequestedSection(body);
      trackArticleSections(body, sectionLinks);
    });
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
