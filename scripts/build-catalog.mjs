import { toArticleListing } from '../data/article-listing.js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PILOT_IDS, readingHref, readingLinks, readingPage } from './article-static.mjs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { STORIES, TRANG_THAI, TRANG_THAI_LABEL } from '../data/stories.js';
import { getStoryVolumes } from '../src/features/novel/story-data.js';

// Story-meta regeneration (L1-P1-4) must run BEFORE anything that imports
// data/story-overview.js: the overview reads chapter counts from the
// generated data/story-meta.js instead of loading every info.js, and the
// article modules (via COLLECTIONS -> ARTICLE_META -> ARTICLES) import the
// overview themselves — so COLLECTIONS, articleMarkup and STORY_OVERVIEW
// are all imported dynamically below, after the meta file is fresh.
const metaPath = new URL('../data/story-meta.js', import.meta.url);
const chapters = {};
for (const { id } of STORIES) {
  const { STORY_INFO } = await import(`../data/${id}/info.js`);
  chapters[id] = getStoryVolumes(STORY_INFO).reduce((total, tap) => total + tap.cacChuong.length, 0);
}
const meta = `// GENERATED — do not edit by hand. Regenerate with: npm run build:catalog
// Lightweight per-story chapter counts (no chapter lists). The homepage and
// the story library read counts from here instead of loading every
// data/<id>/info.js; check-site asserts these counts equal the info.js
// chapter-list lengths, so a new chapter without a rebuild fails loudly.
export const STORY_CHAPTERS = ${JSON.stringify(chapters, null, 2)};
`;
const checkOnly = process.argv.includes('--check');
if (checkOnly) {
  if (readFileSync(metaPath, 'utf8') !== meta) {
    throw new Error('Stale story meta: npm run build:catalog');
  }
} else {
  writeFileSync(metaPath, meta);
}
console.log(`Story meta: ${STORIES.length} stories, ${Object.values(chapters).reduce((a, b) => a + b, 0)} chapters`);

// Article-meta regeneration (L1-P1-7) must run BEFORE anything that imports
// data/article-meta.js: the listing pages read metadata from this standalone
// module instead of the data/articles.js barrel (426 KB of bodies). The
// check-site assertion that ARTICLE_META matches ARTICLES is the loud
// failure when the generated file goes stale.
const { ARTICLES } = await import('../data/articles.js');
// Pilot one static article only. The authored body above remains the source of truth.
const pilotId = 'tin-cong-nghe';
const pilot = ARTICLES.find(({ id }) => id === pilotId);
if (!pilot || pilot.loadLede || !Array.isArray(pilot.body) || !pilot.body.length ||
    !pilot.body.every(block => typeof block === 'string')) {
  throw new Error(`Article body pilot requires a static body: ${pilotId}`);
}
const pilotName = `body-${pilotId}.js`;
const pilotPath = new URL(`../data/articles/${pilotName}`, import.meta.url);
const pilotBody = `// GENERATED — edit the article source and run npm run build:catalog.
export const ARTICLE_BODY = ${JSON.stringify(pilot.body, null, 2)};
`;
if (gzipSync(pilotBody).length > 5000) {
  throw new Error(`Article body pilot exceeds its 5 KB gzip budget: ${pilotId}`);
}
if (checkOnly) {
  if (readFileSync(pilotPath, 'utf8') !== pilotBody) {
    throw new Error('Stale article body pilot: npm run build:catalog');
  }
} else writeFileSync(pilotPath, pilotBody);
const articleMeta = `// GENERATED — do not edit by hand. Regenerate with: npm run build:catalog
// Lightweight per-article metadata (no bodies). The homepage and the
// article/game/story libraries read listings from here instead of loading
// every data/articles/*.js body module; check-site asserts this matches
// ARTICLES, so a new article without a rebuild fails loudly.
export const ARTICLE_META = ${JSON.stringify(ARTICLES.map(toArticleListing), null, 2)};
export const ARTICLE_BODY_MODULES = ${JSON.stringify({ [pilotId]: `/data/articles/${pilotName}?v=${createHash('sha256').update(pilotBody).digest('hex').slice(0, 12)}` })};
`;
const articleMetaPath = new URL('../data/article-meta.js', import.meta.url);
if (checkOnly) {
  if (readFileSync(articleMetaPath, 'utf8') !== articleMeta) {
    throw new Error('Stale article meta: npm run build:catalog');
  }
} else {
  writeFileSync(articleMetaPath, articleMeta);
}
console.log(`Article meta: ${ARTICLES.length} articles`);

const { COLLECTIONS } = await import('../src/features/catalog/collections.js');
const { sortedItems } = await import('../src/features/catalog/engine.js');
const { articleFeedMarkup } = await import('../src/features/catalog/article-card.js');
const { STORY_OVERVIEW } = await import('../data/story-overview.js');
const path = new URL('../bai-viet/index.html', import.meta.url);
const html = readFileSync(path, 'utf8');
const config = COLLECTIONS.articles;
const items = sortedItems(config);
const output = `<!-- catalog-static:start -->
    <div class="article-feed">${articleFeedMarkup(items.slice(0, config.pageSize))}</div>${items.length > config.pageSize ? `
    <noscript><p>Bật JavaScript để tìm kiếm và phân trang. Các bài viết còn lại:</p>
    ${articleFeedMarkup(items.slice(config.pageSize))}
    </noscript>` : ''}
    <!-- catalog-static:end -->`;
const next = html.replace(/<!-- catalog-static:start -->[\s\S]*?<!-- catalog-static:end -->/, output);
// L2-P2-17: nếu cặp marker biến mất, replace trên là no-op và --check vẫn
// đậu — kiểm tra marker tồn tại và replace thật sự khớp trước khi so sánh.
if (!/<!-- catalog-static:start -->[\s\S]*?<!-- catalog-static:end -->/.test(html)) {
  throw new Error('Article fallback markers missing in bai-viet/index.html');
}
if (checkOnly) {
  if (next !== html) throw new Error('Stale article fallback: npm run build:catalog');
} else writeFileSync(path, next);
console.log(`Article fallback: ${items.length} records, page size ${config.pageSize}`);

// Keep old URLs canonical. Companion pages give no-JS readers full pilot text.
const readingPilots = PILOT_IDS.map(id => {
  const article = ARTICLES.find(entry => entry.id === id);
  if (!article) throw new Error(`Missing reading pilot: ${id}`);
  return article;
});
function verifyOrWrite(url, expected) {
  if (checkOnly) {
    if (readFileSync(url, 'utf8') !== expected) throw new Error(`Stale reading fallback: ${url.pathname}`);
  } else writeFileSync(url, expected);
}
if (!checkOnly) mkdirSync(new URL('../bai-viet/doc/', import.meta.url), { recursive: true });
for (const article of readingPilots) {
  verifyOrWrite(new URL(`..${readingHref(article)}`, import.meta.url), readingPage(article));
}
for (const file of ['index.html', 'bai-viet.html']) {
  const url = new URL(`../bai-viet/${file}`, import.meta.url);
  const input = readFileSync(url, 'utf8');
  const marker = /<!-- reading-static:start -->[\s\S]*?<!-- reading-static:end -->/g;
  if ([...input.matchAll(marker)].length !== 1) throw new Error(`Missing or duplicate reading fallback in ${file}`);
  verifyOrWrite(url, input.replace(marker, () =>
    `<!-- reading-static:start -->\n      ${readingLinks(readingPilots)}\n      <!-- reading-static:end -->`));
}

// Keep the native story filter and its status labels in sync with the registry.
// SEO counts are also a build artifact from the same registry and chapter metadata.
const storyPath = new URL('../truyen/index.html', import.meta.url);
const storyHTML = readFileSync(storyPath, 'utf8');
const description = `Khám phá ${COLLECTIONS.stories.source.length} truyện với ${STORY_OVERVIEW.chapterTotal} chương trên Tobirift. Tìm truyện theo tên và lọc theo thể loại, trạng thái.`;
const descriptionMatches = [...storyHTML.matchAll(/(<meta (?:name="description"|property="og:description") content=")[^"]*(")/g)];
// L2-P2-17: nếu cả hai thẻ mô tả biến mất, replace là no-op và --check vẫn
// đậu — yêu cầu đúng 2 thẻ trước khi so sánh.
if (descriptionMatches.length !== 2) {
  throw new Error(`Expected 2 story description tags in truyen/index.html, found ${descriptionMatches.length}`);
}
const statusBlock = /<!-- story-status-options:start -->[\s\S]*?<!-- story-status-options:end -->/g;
if ([...storyHTML.matchAll(statusBlock)].length !== 1) {
  throw new Error('Expected one story status options block in truyen/index.html');
}
const escapeLabel = label => label.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
const statusOptions = Object.values(TRANG_THAI).map(value => {
  const label = TRANG_THAI_LABEL[value];
  if (!/^[a-z][a-z0-9-]*$/.test(value) || value === 'tat-ca' || typeof label !== 'string' || !label.trim()) {
    throw new Error(`Invalid story status option: ${value}`);
  }
  return `          <option value="${value}">${escapeLabel(label)}</option>`;
});
const generatedStatusBlock = ['<!-- story-status-options:start -->', ...statusOptions,
  '          <!-- story-status-options:end -->'].join('\n');
const storyWithStatuses = storyHTML.replace(statusBlock, () => generatedStatusBlock);
if (checkOnly && storyWithStatuses !== storyHTML) {
  throw new Error('Stale story status options: npm run build:catalog');
}

const storyNext = storyWithStatuses.replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*(")/g, `$1${description}$2`);
if (checkOnly) {
  if (storyNext !== storyHTML) throw new Error('Stale story SEO totals: npm run build:catalog');
} else writeFileSync(storyPath, storyNext);
