/**
 * Hiện dần các khối [data-reveal] khi chúng cuộn vào khung nhìn.
 * Class .reveal chỉ được thêm bằng JS ngay trước khi observe, nên khi
 * không có JS (hoặc IntersectionObserver không hỗ trợ) nội dung vẫn hiện.
 */
const REVEAL_CLASS = 'reveal';
const VISIBLE_CLASS = 'is-visible';
const REVEAL_THRESHOLD = 0.15;
const REVEAL_ROOT_MARGIN = '0px 0px -8% 0px';

export function initReveal() {
  const targets = [...document.querySelectorAll('[data-reveal]')];
  if (targets.length === 0) return;

  if (
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    typeof IntersectionObserver === 'undefined'
  ) {
    targets.forEach(element => element.classList.add(REVEAL_CLASS, VISIBLE_CLASS));
    return;
  }

  const observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add(VISIBLE_CLASS);
        observer.unobserve(entry.target);
      });
    },
    { threshold: REVEAL_THRESHOLD, rootMargin: REVEAL_ROOT_MARGIN },
  );

  targets.forEach(element => {
    element.classList.add(REVEAL_CLASS);
    observer.observe(element);
  });
}
