// Tiến độ đọc truyện — lưu localStorage.
// Key: tobirift:progress:{truyenId} và tobirift:read:{truyenId}.
// Lưu ý: key runtime là "tobirift" (không đổi — đổi sẽ làm mất tiến độ
// đã lưu của người đọc); đừng sửa thành tên khác.

const PROGRESS_PREFIX = 'tobirift:progress:';
const READ_PREFIX = 'tobirift:read:';

// Mã chương dạng "tap/chuong" — định dạng lưu trong danh sách đã đọc.
// Chỉ hàm này biết cách ghép; mọi chỗ khác dùng hàm này.
export function maChuong(tap, chuong) {
  return `${tap}/${chuong}`;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Bộ nhớ đầy hoặc bị chặn: bỏ qua, không chặn việc đọc.
  }
}

/**
 * Lưu vị trí đang đọc của một truyện.
 * @param {string} truyenId
 * @param {{ tap: string, chuong: string, scrollY: number, updatedAt: number }} viTri
 */
export function saveProgress(truyenId, { tap, chuong, scrollY, updatedAt }) {
  const saved = getProgress(truyenId);
  if (saved && Date.parse(saved.updatedAt) > updatedAt) return;
  writeJson(PROGRESS_PREFIX + truyenId, {
    tap,
    chuong,
    scrollY: Math.max(0, Math.round(scrollY || 0)),
    updatedAt: new Date(updatedAt).toISOString(),
  });
}

/** @returns {{ tap: string, chuong: string, scrollY: number, updatedAt: string } | null} */
export function getProgress(truyenId) {
  const data = readJson(PROGRESS_PREFIX + truyenId, null);
  if (!data || typeof data.tap !== 'string' || typeof data.chuong !== 'string') return null;
  return data;
}

/** Thông tin để hiện banner "Đọc tiếp": null khi chưa đọc gì. */
export function getResume(truyenId) {
  const data = getProgress(truyenId);
  if (!data) return null;
  return { tap: data.tap, chuong: data.chuong };
}

/** Đánh dấu một chương đã đọc xong. */
export function markChapterRead(truyenId, tap, chuong) {
  const key = maChuong(tap, chuong);
  const list = getReadChapters(truyenId);
  if (!list.includes(key)) {
    list.push(key);
    writeJson(READ_PREFIX + truyenId, list);
  }
}

/** @returns {string[]} danh sách "tap/chuong" đã đọc. */
export function getReadChapters(truyenId) {
  const list = readJson(READ_PREFIX + truyenId, []);
  return Array.isArray(list) ? list : [];
}

/** Chương này đã đọc chưa. */
export function isChapterRead(truyenId, tap, chuong) {
  return getReadChapters(truyenId).includes(maChuong(tap, chuong));
}

/** Xóa tiến độ (nút "Đọc từ đầu"). */
export function clearProgress(truyenId) {
  try {
    localStorage.removeItem(PROGRESS_PREFIX + truyenId);
  } catch {
    // Bỏ qua.
  }
}
