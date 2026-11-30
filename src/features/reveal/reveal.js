/**
 * Hiện dần các khối [data-reveal] khi chúng cuộn vào khung nhìn.
 * Class .reveal chỉ được thêm bằng JS ngay trước khi observe, nên khi
 * không có JS (hoặc IntersectionObserver không hỗ trợ) nội dung vẫn hiện.
 */
export function initReveal() {
  const targets = [...document.querySelectorAll('[data-reveal]')];
  if (targets.length === 0) return;

  if (
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    typeof IntersectionObserver === 'undefined'
  ) {
    targets.forEach(element => element.classList.add('reveal', 'is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
  );

  targets.forEach(element => {
    element.classList.add('reveal');
    observer.observe(element);
  });
}
