const STORAGE_KEY = 'tobirift-theme';

/**
 * Gắn nút chuyển giao diện sáng/tối (.theme-toggle) và điền năm hiện tại
 * vào các <span data-year> trong footer.
 * Chủ đề đang dùng nằm ở document.documentElement.dataset.theme, được đặt
 * sớm bởi đoạn script inline trong <head> để chống FOUC.
 */
export function initThemeToggle() {
  const root = document.documentElement;
  const buttons = [...document.querySelectorAll('.theme-toggle')];

  document.querySelectorAll('[data-year]').forEach(element => {
    element.textContent = String(new Date().getFullYear());
  });

  if (buttons.length === 0) return;

  function sync() {
    const dark = root.dataset.theme === 'dark';
    buttons.forEach(button => {
      button.setAttribute('aria-label', dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối');
      button.setAttribute('aria-pressed', String(dark));
      const icon = button.querySelector('.theme-toggle-icon');
      if (icon) icon.textContent = dark ? '☀' : '☾';
    });
  }

  buttons.forEach(button => {
    button.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Bộ nhớ cục bộ không dùng được thì vẫn đổi chủ đề cho phiên hiện tại.
      }
      sync();
    });
  });

  sync();
}
