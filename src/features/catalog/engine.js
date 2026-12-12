import { assertReleaseDate } from './dates.js';
const collator = new Intl.Collator('vi', { numeric: true });
export const normalize = text => text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');

export function sortedItems(config, items = config.source, order = 'newest', context = config.createRenderContext?.()) {
  for (const item of items) assertReleaseDate(config.date(item), item.id);
  const comparisons = {
    newest: (a, b) => Date.parse(config.date(b)) - Date.parse(config.date(a)),
    oldest: (a, b) => Date.parse(config.date(a)) - Date.parse(config.date(b)),
    title: (a, b) => collator.compare(a.title ?? a.tieuDe, b.title ?? b.tieuDe),
    ...config.compare,
  };
  const compare = comparisons[order] ?? comparisons.newest;
  const compareItems = context === undefined ? compare : (a, b) => compare(a, b, context);
  return [...items].sort((a, b) => compareItems(a, b) || a.id.localeCompare(b.id, 'en'));
}
export function paginate(items, pageSize, requested) {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new Error('Invalid page size');
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const numeric = Number(requested);
  const page = Math.min(pages, Math.max(1, Number.isFinite(numeric) ? Math.trunc(numeric) : 1));
  return { page, pages, total: items.length, items: items.slice((page - 1) * pageSize, page * pageSize) };
}

// Mounts keyed by list element (L2-P2-15): mounting twice on the same list
// tears the previous mount down first instead of leaving duplicate navs,
// status nodes and popstate listeners behind.
const mounts = new WeakMap();

export async function mountCollection(config, { results, empty, filter = () => true, order = () => 'newest', urlState } = {}) {
  const items = await (config.prepare?.(config.source) ?? config.source);
  // Validate ALL items, even those excluded by a filter.
  sortedItems(config, items);
  const list = document.querySelector(config.list);
  mounts.get(list)?.teardown();
  list.tabIndex = -1;
  const nav = document.createElement('nav');
  nav.className = 'catalog-pagination';
  nav.setAttribute('aria-label', `Phân trang ${config.label}`);
  list.after(nav);
  const status = results ?? document.createElement('p');
  status.classList.add('catalog-results');
  status.setAttribute('role', 'status');
  if (!results) list.before(status);
  // Khôi phục bộ lọc/tìm kiếm/sắp xếp từ URL trước lần render đầu tiên
  // (L2-P1-13): mở link phân trang ở tab mới phải giữ nguyên khung nhìn.
  urlState?.restore?.(new URLSearchParams(location.search));
  let state;
  function render({ reset = false, push = false, scroll = false } = {}) {
    const url = new URL(location.href);
    urlState?.write?.(url);
    // Optional shared snapshot for a single sort + card render, never kept
    // across changes, Back/Forward or the pageshow refresh.
    const context = config.createRenderContext?.();
    const ordered = sortedItems(config, items.filter(filter), order(), context);
    state = paginate(ordered, config.pageSize, reset ? 1 : url.searchParams.get('page'));
    url.searchParams.set('page', String(state.page));
    if (url.href !== location.href) history[push ? 'pushState' : 'replaceState'](null, '', url);
    if (config.renderItems) {
      list.replaceChildren(...config.renderItems(state.items, context));
    } else {
      list.replaceChildren(...state.items.map(item => {
        const card = context === undefined ? config.card(item) : config.card(item, context);
        card.dataset.itemId = item.id;
        return card;
      }));
    }
    const first = state.total ? (state.page - 1) * config.pageSize + 1 : 0;
    const last = Math.min(state.page * config.pageSize, state.total);
    status.textContent = state.total ? `${state.total} ${config.label} · Hiển thị ${first}–${last}` : `0 ${config.label}`;
    if (empty) empty.hidden = state.total > 0;
    nav.hidden = state.pages <= 1;
    nav.replaceChildren();
    function control(label, page, aria, disabled = false) {
      const link = document.createElement('a');
      const target = new URL(url);
      target.searchParams.set('page', String(page));
      link.textContent = label;
      link.setAttribute('aria-label', aria);
      if (disabled) {
        link.setAttribute('aria-disabled', 'true');
      } else {
        link.href = target;
        link.addEventListener('click', event => {
          if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          history.pushState(null, '', target);
          render({ scroll: true });
        });
      }
      if (page === state.page && /^\d+$/.test(label)) link.setAttribute('aria-current', 'page');
      nav.append(link);
    }
    control('Trước', state.page - 1, 'Trang trước', state.page === 1);
    // A compact window prevents overflow as collections grow.
    const numbers = [...new Set([1, state.pages, state.page - 1, state.page, state.page + 1])].filter(n => n > 0 && n <= state.pages).sort((a, b) => a - b);
    numbers.forEach((number, index) => {
      if (index && number - numbers[index - 1] > 1) {
        const gap = document.createElement('span'); gap.textContent = '…'; gap.setAttribute('aria-hidden', 'true'); nav.append(gap);
      }
      control(String(number), number, `Trang ${number}`);
    });
    control('Sau', state.page + 1, 'Trang sau', state.page === state.pages);
    if (scroll) {
      list.focus({ preventScroll: true });
      list.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  // Back/Forward khôi phục cả bộ lọc lẫn trang (L2-P1-13).
  function onPopState() {
    urlState?.restore?.(new URLSearchParams(location.search));
    render({ scroll: true });
  }
  window.addEventListener('popstate', onPopState);
  const mount = { teardown() {
    window.removeEventListener('popstate', onPopState);
    nav.remove();
    if (!results) status.remove();
  } };
  mounts.set(list, mount);
  render();
  return {
    // update: thao tác rời rạc (bấm chip, đổi sắp xếp) — ghi history mới.
    update: () => render({ reset: true, push: true }),
    // updateReplace: gõ tìm kiếm — thay URL hiện tại, không spam history.
    updateReplace: () => render({ reset: true }),
    refresh: () => render(),
    destroy: () => mount.teardown(),
    get state() { return state; },
  };
}
