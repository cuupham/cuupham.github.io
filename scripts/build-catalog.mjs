import { readFileSync, writeFileSync } from 'node:fs';
import { COLLECTIONS } from '../src/features/catalog/collections.js';
import { sortedItems } from '../src/features/catalog/engine.js';
import { articleMarkup } from '../src/features/catalog/article-card.js';
import { STORY_OVERVIEW } from '../data/story-overview.js';
const path = new URL('../bai-viet/index.html', import.meta.url);
const html = readFileSync(path, 'utf8');
const config = COLLECTIONS.articles;
const items = sortedItems(config);
const output = `<!-- catalog-static:start -->
    <ul class="article-list">${items.slice(0, config.pageSize).map(articleMarkup).join('\n')}</ul>
    <noscript><p>Bật JavaScript để tìm kiếm và phân trang. Các bài viết còn lại:</p>
      <ul class="article-list">${items.slice(config.pageSize).map(articleMarkup).join('\n')}</ul>
    </noscript>
    <!-- catalog-static:end -->`;
const next = html.replace(/<!-- catalog-static:start -->[\s\S]*?<!-- catalog-static:end -->/, output);
if (process.argv.includes('--check')) {
  if (next !== html) throw new Error('Stale article fallback: npm run build:catalog');
} else writeFileSync(path, next);
console.log(`Article fallback: ${items.length} records, page size ${config.pageSize}`);

// SEO counts are a build artifact from the same registry and chapter metadata.
const storyPath = new URL('../truyen/index.html', import.meta.url);
const storyHTML = readFileSync(storyPath, 'utf8');
const description = `Khám phá ${COLLECTIONS.stories.source.length} truyện với ${STORY_OVERVIEW.chapterTotal} chương trên Tobirift. Tìm truyện theo tên và lọc theo trạng thái.`;
const storyNext = storyHTML.replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*(")/g, `$1${description}$2`);
if (process.argv.includes('--check')) {
  if (storyNext !== storyHTML) throw new Error('Stale story SEO totals: npm run build:catalog');
} else writeFileSync(storyPath, storyNext);
