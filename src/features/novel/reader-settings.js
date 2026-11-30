// Cài đặt đọc — lưu localStorage key tobirift:settings.
// Lưu ý: key runtime là "tobirift" (không đổi — đổi sẽ làm mất cài đặt
// đã lưu của người đọc); đừng sửa thành tên khác.

export const SETTINGS_KEY = 'tobirift:settings';

export const FONT_SIZES = [16, 18, 20, 22];
export const LINE_HEIGHTS = [1.5, 1.7, 1.9];
export const FONT_FAMILIES = ['sans', 'serif'];
export const READER_THEMES = ['trang', 'sepia', 'den'];

// Registry cài đặt: mỗi mục gom giá trị hợp lệ + mặc định ở một chỗ.
// DEFAULT_SETTINGS suy ra từ đây; loadSettings() duyệt registry thay vì
// lặp lại `allowed.includes(saved) ? saved : default` cho từng mục.
const SETTING_SPECS = {
  fontSize: { allowed: FONT_SIZES, default: 18 },
  lineHeight: { allowed: LINE_HEIGHTS, default: 1.7 },
  fontFamily: { allowed: FONT_FAMILIES, default: 'sans' },
  theme: { allowed: READER_THEMES, default: 'trang' },
};

export const DEFAULT_SETTINGS = Object.fromEntries(
  Object.entries(SETTING_SPECS).map(([key, spec]) => [key, spec.default]),
);

// Nhãn hiển thị cho font và nền đọc (trang read.js dùng chung).
export const FONT_FAMILY_LABELS = { sans: 'Sans', serif: 'Serif' };
export const READER_THEME_LABELS = { trang: 'Trắng', sepia: 'Sepia', den: 'Đen' };

/** @returns {{ fontSize: number, lineHeight: number, fontFamily: string, theme: string }} */
export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const saved = JSON.parse(raw);
    const settings = {};
    for (const [key, spec] of Object.entries(SETTING_SPECS)) {
      settings[key] = spec.allowed.includes(saved[key]) ? saved[key] : spec.default;
    }
    return settings;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Bỏ qua.
  }
}

/**
 * Áp cài đặt lên phần tử .reader (scoped, không đụng global):
 * data-reader-theme + data-reader-font + biến --reader-font-size/--reader-line-height.
 */
export function applySettings(readerEl, settings) {
  readerEl.dataset.readerTheme = settings.theme;
  readerEl.dataset.readerFont = settings.fontFamily;
  readerEl.style.setProperty('--reader-font-size', `${settings.fontSize}px`);
  readerEl.style.setProperty('--reader-line-height', String(settings.lineHeight));
}
