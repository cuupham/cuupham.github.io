// Tiến độ đọc truyện — lưu localStorage.
// Key: tobifrift:progress:{truyenId} và tobifrift:read:{truyenId}
// (đúng key theo thiết kế; "tobifrift" là tên kho đã chốt).

const PROGRESS_PREFIX = 'tobirift:progress:';
const READ_PREFIX = 'tobirift:read:';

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
 * @param {{ tap: string, chuong: string, scrollY: number }} viTri
 */
export function saveProgress(truyenId, { tap, chuong, scrollY }) {
  writeJson(PROGRESS_PREFIX + truyenId, {
    tap,
    chuong,
    scrollY: Math.max(0, Math.round(scrollY || 0)),
    updatedAt: new Date().toISOString(),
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
  const key = `${tap}/${chuong}`;
  const list = readJson(READ_PREFIX + truyenId, []);
  if (!Array.isArray(list)) return;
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
  return getReadChapters(truyenId).includes(`${tap}/${chuong}`);
}

/** Xóa tiến độ (nút "Đọc từ đầu"). */
export function clearProgress(truyenId) {
  try {
    localStorage.removeItem(PROGRESS_PREFIX + truyenId);
  } catch {
    // Bỏ qua.
  }
}
