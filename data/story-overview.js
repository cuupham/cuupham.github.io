import { STORY_INFO as hoKhau } from './ho-khau-cua-nguoi-chua-sinh/info.js';
import { STORIES, TRANG_THAI, TRANG_THAI_LABEL } from './stories.js';
import { GAMES } from './games.js';
import { STORY_INFO as muoiNamGiuKiemBenSong } from './muoi-nam-giu-kiem-ben-song/info.js';
import { STORY_INFO as doiChong } from './doi-chong/info.js';
import { STORY_INFO as chuyenSinhDiGioi } from './chuyen-sinh-di-gioi/info.js';
import { STORY_INFO as sieuNangHocDuong } from './sieu-nang-hoc-duong/info.js';
import { STORY_INFO as tienHiepHuyenHuyen } from './tien-hiep-huyen-huyen/info.js';
import { STORY_INFO as doThiHienDai } from './do-thi-hien-dai/info.js';
import { STORY_INFO as trinhThamBiAn } from './trinh-tham-bi-an/info.js';
import { STORY_INFO as nguoiVayTrongLuong } from './nguoi-vay-trong-luong/info.js';
import { STORY_INFO as hocVienMuoiDen } from './hoc-vien-muoi-den/info.js';
import { STORY_INFO as doiTuanHanhSoKhong } from './doi-tuan-hanh-so-khong/info.js';
import { layCacTap, urlTruyen } from '../src/features/novel/story-data.js';

// The 9-truyen ID and slug are frozen for existing links.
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

const storyInfos = [
  hoKhau,
  muoiNamGiuKiemBenSong,
  doiChong,
  chuyenSinhDiGioi,
  sieuNangHocDuong,
  tienHiepHuyenHuyen,
  doThiHienDai,
  trinhThamBiAn,
  nguoiVayTrongLuong,
  hocVienMuoiDen,
  doiTuanHanhSoKhong,
];
const storyInfoById = new Map(storyInfos.map(info => [info.id, info]));
const chaptersByStory = Object.fromEntries(STORIES.map(({ id }) => {
  const info = storyInfoById.get(id);
  if (!info) {
    throw new Error(`Missing STORY_INFO import for story "${id}"`);
  }
  const chapterCount = layCacTap(info).reduce((total, tap) => total + tap.cacChuong.length, 0);
  return [id, chapterCount];
}));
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
  gameCount: GAMES.length,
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
    '<figure class="image-slot" data-image-topic="Fantasy novel covers in a row, varied genres, bookshelf"><figcaption>Ảnh minh họa: kho truyện Tobirift. (Ảnh sẽ bổ sung.)</figcaption></figure>',
    `<aside class="callout">${overviewCallout}.</aside>`,
    "<h2>Chọn truyện hợp gu</h2>",
    `<p>${storyCount} truyện thuộc ${genreCount} thể loại.</p>`,
    `<ul>${STORIES.map(({ id, tieuDe, theLoai, tomTat }) =>
      `<li><strong><a href="${escapeHtml(urlTruyen(id))}">${escapeHtml(tieuDe)}</a> — ${escapeHtml(theLoai)}.</strong> ${escapeHtml(tomTat)}</li>`).join('')}</ul>`,
    "<h2>Bắt đầu đọc ở đâu</h2>",
    '<p>Bạn có thể đọc truyện ngay trên trình duyệt. Mở <a href="/truyen/">Kho truyện</a> để chọn truyện bắt đầu đọc; cách chỉnh trang đọc có trong bài <a href="/bai-viet/bai-viet.html?bai=huong-dan-doc-truyen">Đọc truyện trên Tobirift như thế nào?</a></p>'
  ]
};
