import { STORIES, TRANG_THAI, TRANG_THAI_LABEL } from './stories.js';
import { STORY_CHAPTERS } from './story-meta.js';
import { LISTED_GAMES } from './games.js?v=031953be9668';
import { urlTruyen } from '../src/features/novel/story-data.js';

// The 9-truyen ID and slug are frozen for existing links.
// Deliberately kept (L4-P2-02): the title now reads "13 truyện" but
// renaming the id/slug would break existing links; the mismatch is
// cosmetic, not a broken link.
const overviewId = '9-truyen-tren-tobirift';
const storyCount = STORIES.length;
const overviewTitle = `${storyCount} truyện trên Tobirift`;
const genreList = [...new Set(STORIES.map(story => story.theLoai))];
const genreCount = genreList.length;
const formatList = new Intl.ListFormat('vi');
const overviewExcerpt = `Kho truyện Tobirift có ${genreCount} thể loại: ${formatList.format(genreList)}. Mỗi truyện một câu chuyện riêng.`;

const countStoriesWithStatus = status => STORIES.filter(story => story.trangThai === status).length;
const statusCounts = {
  sapCo: countStoriesWithStatus(TRANG_THAI.SAP_CO),
  dangRa: countStoriesWithStatus(TRANG_THAI.DANG_RA),
  hoanThanh: countStoriesWithStatus(TRANG_THAI.HOAN_THANH),
};
const statusBreakdown = [
  [TRANG_THAI.DANG_RA, statusCounts.dangRa],
  [TRANG_THAI.HOAN_THANH, statusCounts.hoanThanh],
  [TRANG_THAI.SAP_CO, statusCounts.sapCo],
].filter(([, count]) => count)
  .map(([status, count]) => `${count} truyện ${TRANG_THAI_LABEL[status].toLowerCase()}`);

const volumesByStory = Object.fromEntries(STORIES.map(({ id, cacTap }) => [id, cacTap.length]));
const volumeCounts = new Map();
for (const volumes of Object.values(volumesByStory)) {
  volumeCounts.set(volumes, (volumeCounts.get(volumes) ?? 0) + 1);
}
const sortedVolumeCounts = [...volumeCounts.keys()].sort((a, b) => a - b);
const volumeMin = sortedVolumeCounts[0] ?? 0;
const volumeMax = sortedVolumeCounts.at(-1) ?? 0;
const volumeBreakdown = sortedVolumeCounts.map(volumes => `${volumeCounts.get(volumes)} truyện có ${volumes} tập`);
const overviewCallout = [formatList.format(statusBreakdown), formatList.format(volumeBreakdown)]
  .filter(Boolean).join(' — ');

// Chapter counts come from the generated data/story-meta.js (lightweight:
// counts only, no chapter lists), so importing the overview no longer pulls
// every data/<id>/info.js. Regenerate with `npm run build:catalog`;
// check-site asserts the counts equal the info.js chapter-list lengths, so
// a stale meta still fails loudly in checks. A registry entry with no meta
// entry (e.g. a test-only serial added from the registry alone) counts as
// 0 chapters at runtime instead of throwing, so the library still renders —
// but it warns loudly, so a genuinely stale meta cannot pass silently
// (L3-P2-13).
function chapterCount(id) {
  const count = STORY_CHAPTERS[id];
  if (count === undefined) {
    console.warn(`Missing STORY_CHAPTERS entry for story "${id}" — run npm run build:catalog`);
    return 0;
  }
  return count;
}
const chaptersByStory = Object.fromEntries(STORIES.map(({ id }) => [id, chapterCount(id)]));
const chapterTotal = Object.values(chaptersByStory).reduce((total, count) => total + count, 0);
const storyList = STORIES.map(({ id, tieuDe, theLoai }) => ({
  id,
  title: tieuDe,
  genre: theLoai,
  href: urlTruyen(id),
  volumes: volumesByStory[id],
  chapters: chaptersByStory[id],
}));
const storiesByGenre = genreList.map(genre => ({
  genre,
  stories: storyList.filter(story => story.genre === genre),
}));

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = text => text.replace(/[&<>"]/g, character => htmlEntities[character]);

// Show a small selection from the catalog. Reuse the same names and cover
// variants as the story cards rather than maintaining a second asset list.
const featuredCoverIds = ['doi-chong', 'muoi-nam-giu-kiem-ben-song', 'lang-khong-duoc-goi-ten-nguoi-chet'];
const featuredCovers = featuredCoverIds.map(id => {
  const story = STORIES.find(entry => entry.id === id);
  const cover = story?.biaMeta?.variants?.find(variant => variant.width === 256);
  return cover
    ? `<img src="/${escapeHtml(cover.path)}" width="${cover.width}" height="${cover.height}" loading="lazy" decoding="async" alt="Bìa truyện ${escapeHtml(story.tieuDe)}">`
    : '';
}).filter(Boolean);
const coverFigure = featuredCovers.length
  ? `<figure class="image-slot article-cover-figure"><div class="article-cover-figure-grid">${featuredCovers.join('')}</div><figcaption>Một số bìa truyện trong kho sáng tác Tobirift.</figcaption></figure>`
  : '';
const storiesByChapterCount = storyList.filter(story => story.chapters > 0)
  .sort((a, b) => a.chapters - b.chapters);
const shortestStory = storiesByChapterCount[0];
const longestStory = storiesByChapterCount.at(-1);
const readingByLength = shortestStory && shortestStory.chapters < longestStory.chapters
  ? ` Nếu muốn chọn theo độ dài, bạn có thể bắt đầu với “${escapeHtml(shortestStory.title)}” (${shortestStory.chapters} chương) hoặc dành thêm thời gian cho “${escapeHtml(longestStory.title)}” (${longestStory.chapters} chương).`
  : '';

async function loadOverviewLede() {
  return `<p>Kho truyện Tobirift hiện có ${storyCount} truyện với tổng cộng ${chapterTotal} chương. Dưới đây là từng truyện để bạn chọn truyện hợp gu mình.</p>`;
}

export const STORY_OVERVIEW = {
  "id": overviewId,
  "title": overviewTitle,
  "date": "2026-12-01",
  "category": "Giới thiệu truyện",
  "excerpt": overviewExcerpt,
  "slug": "bai-viet-9-truyen-tren-tobirift",
  "href": `/bai-viet/bai-viet.html?bai=${overviewId}`,
  storyCount,
  gameCount: LISTED_GAMES.length,
  genreCount,
  genreList,
  storyList,
  storiesByGenre,
  statusCounts,
  volumesByStory,
  volumeMin,
  volumeMax,
  volumeBreakdown,
  chapterTotal,
  chaptersByStory,
  "loadLede": loadOverviewLede,
  "body": [
    coverFigure,
    `<aside class="callout">${overviewCallout}.</aside>`,
    "<h2>Chọn truyện hợp gu</h2>",
    `<p>${storyCount} truyện thuộc ${genreCount} thể loại.</p>`,
    `<ul>${STORIES.map(({ id, tieuDe, theLoai, tomTat }) =>
      `<li><strong><a href="${escapeHtml(urlTruyen(id))}">${escapeHtml(tieuDe)}</a> — ${escapeHtml(theLoai)}.</strong> ${escapeHtml(tomTat)}</li>`).join('')}</ul>`,
    "<h2>Bắt đầu đọc ở đâu</h2>",
    `<p>Bạn có thể đọc truyện ngay trên trình duyệt. Mở <a href="/truyen/">Kho truyện</a> để chọn truyện bắt đầu đọc; cách chỉnh trang đọc có trong bài <a href="/bai-viet/bai-viet.html?bai=huong-dan-doc-truyen">Đọc truyện trên Tobirift như thế nào?</a>${readingByLength}</p>`
  ]
};
