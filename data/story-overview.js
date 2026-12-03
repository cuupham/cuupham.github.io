import { STORIES, TRANG_THAI, TRANG_THAI_LABEL } from './stories.js';
import { layCacTap, loadStoryInfo, urlTruyen } from '../src/features/novel/story-data.js';

const overviewId = '9-truyen-tren-tobirift';
const overviewTitle = `${STORIES.length} truyện trên Tobirift`;
const genres = [...new Set(STORIES.map(story => story.theLoai))];
const formatList = new Intl.ListFormat('vi');
const overviewExcerpt = `Kho truyện Tobirift có ${genres.length} thể loại: ${formatList.format(genres)}. Mỗi truyện một câu chuyện riêng.`;

const statusCounts = [TRANG_THAI.DANG_RA, TRANG_THAI.HOAN_THANH, TRANG_THAI.SAP_CO]
  .map(status => {
    const count = STORIES.filter(story => story.trangThai === status).length;
    return count ? `${count} truyện ${TRANG_THAI_LABEL[status].toLowerCase()}` : '';
  }).filter(Boolean);

const volumeCounts = new Map();
for (const { cacTap } of STORIES) {
  volumeCounts.set(cacTap.length, (volumeCounts.get(cacTap.length) ?? 0) + 1);
}
const volumeBreakdown = [...volumeCounts].sort(([a], [b]) => a - b)
  .map(([volumes, count]) => `${count} truyện có ${volumes} tập`);
const overviewCallout = [formatList.format(statusCounts), formatList.format(volumeBreakdown)]
  .filter(Boolean).join(' — ');

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = text => text.replace(/[&<>"]/g, character => htmlEntities[character]);

async function loadOverviewLede() {
  const infos = await Promise.all(STORIES.map(story => loadStoryInfo(story.id)));
  const chapters = infos.flatMap(layCacTap).reduce((total, tap) => total + tap.cacChuong.length, 0);
  return `<p>Kho truyện Tobirift hiện có ${STORIES.length} truyện với tổng cộng ${chapters} chương. Dưới đây là từng truyện để bạn chọn truyện hợp gu mình.</p>`;
}

export const STORY_OVERVIEW = {
  "id": overviewId,
  "title": overviewTitle,
  "date": "2026-12-01",
  "category": "Giới thiệu truyện",
  "excerpt": overviewExcerpt,
  "slug": "bai-viet-9-truyen-tren-tobirift",
  "href": `/bai-viet/bai-viet.html?bai=${overviewId}`,
  "loadLede": loadOverviewLede,
  "body": [
    '<figure class="image-slot" data-image-topic="Fantasy novel covers in a row, varied genres, bookshelf"><figcaption>Ảnh minh họa: kho truyện Tobirift. (Ảnh sẽ bổ sung.)</figcaption></figure>',
    `<aside class="callout">${overviewCallout}.</aside>`,
    "<h2>Chọn truyện hợp gu</h2>",
    `<p>${STORIES.length} truyện thuộc ${genres.length} thể loại.</p>`,
    `<ul>${STORIES.map(({ id, tieuDe, theLoai, tomTat }) =>
      `<li><strong><a href="${escapeHtml(urlTruyen(id))}">${escapeHtml(tieuDe)}</a> — ${escapeHtml(theLoai)}.</strong> ${escapeHtml(tomTat)}</li>`).join('')}</ul>`,
    "<h2>Bắt đầu đọc ở đâu</h2>",
    '<p>Bạn có thể đọc truyện ngay trên trình duyệt. Mở <a href="/truyen/">Kho truyện</a> để chọn truyện bắt đầu đọc; cách chỉnh trang đọc có trong bài <a href="/bai-viet/bai-viet.html?bai=huong-dan-doc-truyen">Đọc truyện trên Tobirift như thế nào?</a></p>'
  ]
};
