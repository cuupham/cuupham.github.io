import { STORIES } from '../../../data/stories.js';
// Dữ liệu + liên kết dùng chung cho các trang truyện (stories, story,
// characters, read). Cấu trúc lưu trữ (`data/<id>/info.js`, export
// STORY_INFO) và công thức URL chỉ được quyết định ở đây, không nối
// chuỗi rải rác ở từng trang.

export async function loadStoryInfo(storyId) {
  try {
    const { STORY_INFO } = await import(`../../../data/${storyId}/info.js`);
    return STORY_INFO;
  } catch {
    return null;
  }
}

// Danh sách tập có thật trong STORY_INFO: các giá trị có `cacChuong`.
// (Key chứa tập là `tap1`, `tap2`, ... — chỉ hàm này cần biết quy ước đó.)
export function getStoryVolumes(thongTinTruyen) {
  if (!thongTinTruyen) return [];
  return Object.values(thongTinTruyen).filter((v) => v && Array.isArray(v.cacChuong));
}

export function findVolume(thongTinTruyen, tapId) {
  return getStoryVolumes(thongTinTruyen).find((tap) => tap.id === tapId) || null;
}

export function storyUrl(storyId) {
  const detail = STORIES.find(story => story.id === storyId)?.trangChiTiet;
  return detail ? `/${detail}` : `/truyen/story.html?id=${encodeURIComponent(storyId)}`;
}

export function charactersUrl(storyId) {
  return `/truyen/characters.html?story=${encodeURIComponent(storyId)}`;
}

export function chapterUrl(storyId, tapId, chuongId) {
  return `/truyen/read.html?story=${encodeURIComponent(storyId)}&tap=${encodeURIComponent(tapId)}&chuong=${encodeURIComponent(chuongId)}`;
}

export function storySearchParams(legacyPath) {
  // Static refresh pages have fixed targets. Recover a legacy bookmark's
  // query from its same-origin referrer when the browser supplies it.
  const current = new URL(location.href);
  if (!current.search && document.referrer) {
    const previous = new URL(document.referrer);
    if (previous.origin === current.origin && previous.pathname === legacyPath && previous.search) {
      current.search = previous.search;
      history.replaceState(history.state, '', current);
    }
  }
  return current.searchParams;
}

// Nhãn hiển thị suy từ id — chỉ hai hàm này biết quy ước `tap-N`/`chuong-N`.
// Khi có metadata (tenTap/soChuong) thì ưu tiên dùng metadata, chỉ dùng
// hàm này làm fallback khi chưa có metadata.
export function formatVolumeLabel(tapId) {
  return tapId.replace('tap-', 'Tập ');
}

export function formatChapterLabel(chuongId) {
  return chuongId.replace('chuong-', 'Chương ');
}

export function chapterNumberFromId(chuongId) {
  return chuongId.replace('chuong-', '');
}
