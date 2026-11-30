// Cài đặt đọc — lưu localStorage key tobifrift:settings.

const SETTINGS_KEY = 'tobirift:settings';

export const FONT_SIZES = [16, 18, 20, 22];
export const LINE_HEIGHTS = [1.5, 1.7, 1.9];
export const FONT_FAMILIES = ['sans', 'serif'];
export const READER_THEMES = ['trang', 'sepia', 'den'];

export const DEFAULT_SETTINGS = {
  fontSize: 18,
  lineHeight: 1.7,
  fontFamily: 'sans',
  theme: 'trang',
};

/** @returns {{ fontSize: number, lineHeight: number, fontFamily: string, theme: string }} */
export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const saved = JSON.parse(raw);
    return {
      fontSize: FONT_SIZES.includes(saved.fontSize) ? saved.fontSize : DEFAULT_SETTINGS.fontSize,
      lineHeight: LINE_HEIGHTS.includes(saved.lineHeight)
        ? saved.lineHeight
        : DEFAULT_SETTINGS.lineHeight,
      fontFamily: FONT_FAMILIES.includes(saved.fontFamily)
        ? saved.fontFamily
        : DEFAULT_SETTINGS.fontFamily,
      theme: READER_THEMES.includes(saved.theme) ? saved.theme : DEFAULT_SETTINGS.theme,
    };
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
