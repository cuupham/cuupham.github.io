const STORAGE_KEY = 'tobirift-theme';

// Bảng giao diện: mỗi chủ đề gom chủ đề kế tiếp + nhãn + icon ở một chỗ,
// thay vì ba phép ba ngôi rải rác theo `dark`.
const THEMES = {
  dark: { next: 'light', label: 'Chuyển sang giao diện sáng', icon: '☀' },
  light: { next: 'dark', label: 'Chuyển sang giao diện tối', icon: '☾' },
};

/**
 * Gắn nút chuyển giao diện sáng/tối (.theme-toggle) và điền năm hiện tại
 * vào các <span data-year> trong footer.
 * Chủ đề đang dùng nằm ở document.documentElement.dataset.theme, được đặt
 * sớm bởi đoạn script inline trong <head> để chống FOUC.
 */
export function initThemeToggle({ restoreOnHistory = false } = {}) {
  const root = document.documentElement;
  const buttons = [...document.querySelectorAll('.theme-toggle')];

  document.querySelectorAll('[data-year]').forEach(element => {
    element.textContent = String(new Date().getFullYear());
  });

  const headers = [...document.querySelectorAll('.site-header')];
  function syncHeader() {
    headers.forEach(header => header.classList.toggle('is-scrolled', window.scrollY > 0));
  }
  if (headers.length > 0) {
    window.addEventListener('scroll', syncHeader, { passive: true });
    syncHeader();
  }

  if (buttons.length === 0) return;

  function sync() {
    const theme = THEMES[root.dataset.theme] || THEMES.light;
    const dark = root.dataset.theme === 'dark';
    buttons.forEach(button => {
      button.setAttribute('aria-label', theme.label);
      button.setAttribute('aria-pressed', String(dark));
      const icon = button.querySelector('.theme-toggle-icon');
      if (icon) icon.textContent = theme.icon;
    });
  }

  function setTheme(next) {
    root.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Bộ nhớ cục bộ không dùng được thì vẫn đổi chủ đề cho phiên hiện tại.
    }
    sync();
  }

  buttons.forEach(button => {
    button.addEventListener('click', () => setTheme((THEMES[root.dataset.theme] || THEMES.light).next));
  });

  if (restoreOnHistory) {
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) return;
      let saved;
      try {
        saved = localStorage.getItem(STORAGE_KEY);
      } catch {
        return;
      }
      if (saved !== 'light' && saved !== 'dark') return;
      root.dataset.theme = saved;
      sync();
    });
  }

  sync();
  return setTheme;
}
