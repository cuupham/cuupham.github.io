/**
 * Hiện dần các khối [data-reveal] khi chúng cuộn vào khung nhìn.
 * Class .reveal chỉ được thêm bằng JS ngay trước khi observe, nên khi
 * không có JS (hoặc IntersectionObserver không hỗ trợ) nội dung vẫn hiện.
 */
const REVEAL_CLASS = 'reveal';
const VISIBLE_CLASS = 'is-visible';
// Threshold 0: a tall [data-reveal] target (e.g. the /bai-viet/ main, ~7900px
// with 75+ articles) never reaches a higher threshold — only ~10% of it fits
// in the viewport, and scrolling does not change that ratio — so it would
// stay at opacity 0 forever. Any visible sliver is enough to reveal it.
const REVEAL_THRESHOLD = 0;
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
