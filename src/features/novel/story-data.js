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
export function layCacTap(thongTinTruyen) {
  if (!thongTinTruyen) return [];
  return Object.values(thongTinTruyen).filter((v) => v && Array.isArray(v.cacChuong));
}

export function timTap(thongTinTruyen, tapId) {
  return layCacTap(thongTinTruyen).find((tap) => tap.id === tapId) || null;
}

export function urlTruyen(storyId) {
  return STORIES.find(story => story.id === storyId)?.trangChiTiet || `story.html?id=${encodeURIComponent(storyId)}`;
}

export function urlNhanVat(storyId) {
  return `characters.html?story=${encodeURIComponent(storyId)}`;
}

export function urlDocChuong(storyId, tapId, chuongId) {
  return `read.html?story=${encodeURIComponent(storyId)}&tap=${encodeURIComponent(tapId)}&chuong=${encodeURIComponent(chuongId)}`;
}

// Nhãn hiển thị suy từ id — chỉ hai hàm này biết quy ước `tap-N`/`chuong-N`.
// Khi có metadata (tenTap/soChuong) thì ưu tiên dùng metadata, chỉ dùng
// hàm này làm fallback khi chưa có metadata.
export function nhanTap(tapId) {
  return tapId.replace('tap-', 'Tập ');
}

export function nhanChuong(chuongId) {
  return chuongId.replace('chuong-', 'Chương ');
}

export function soChuongTuId(chuongId) {
  return chuongId.replace('chuong-', '');
}
