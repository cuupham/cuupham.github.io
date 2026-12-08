import { mountCollection, normalize } from './engine.js';
// Category/search/sort controls use collection metadata and share the same lifecycle.

// Mounts keyed by controls element (L2-P2-15): mounting twice on the same
// page returns the existing catalog instead of adding a second set of
// search/sort/pageshow listeners.
const mountedLibraries = new WeakMap();

export async function mountLibrary(config, { controls, search, sort, filters, results }) {
  // A page can load a library script without library markup (404.html loads
  // articles.js): with no list or controls there is nothing to mount, so
  // return instead of throwing on the missing elements.
  if (!document.querySelector(config.list) || !controls || !search || !sort || !filters) return null;
  if (mountedLibraries.has(controls)) return mountedLibraries.get(controls);
  const sortOptions = [...sort.options];
  const sortValues = new Set(sortOptions.map(option => option.value));
  const defaultSort = (sortOptions.find(option => option.defaultSelected) ?? sortOptions[0])?.value ?? '';
  const categories = new Set(config.source.map(item => item.category).filter(Boolean));
  let category = '';
  // Khôi phục bộ lọc/tìm kiếm/sắp xếp từ URL (L2-P1-13). Giá trị lạ thì bỏ
  // qua để không kẹt ở một khung nhìn trống.
  function restoreFromUrl(params) {
    const savedCategory = params.get('cat');
    const savedSort = params.get('sort');
    search.value = params.get('q') ?? '';
    category = categories.has(savedCategory) ? savedCategory : '';
    sort.value = sortValues.has(savedSort) ? savedSort : defaultSort;
    syncChips();
  }
  function writeToUrl(url) {
    const q = search.value.trim();
    if (q) url.searchParams.set('q', q);
    else url.searchParams.delete('q');
    if (category) url.searchParams.set('cat', category);
    else url.searchParams.delete('cat');
    if (sort.value !== defaultSort) url.searchParams.set('sort', sort.value);
    else url.searchParams.delete('sort');
  }
  function syncChips() {
    for (const chip of filters.children) {
      chip.setAttribute('aria-pressed', String(chip.dataset.category === category));
    }
  }
  restoreFromUrl(new URLSearchParams(location.search));
  const catalog = await mountCollection(config, {
    results,
    filter: item => {
      if (category && item.category !== category) return false;
      const terms = normalize(search.value).trim().split(/\s+/);
      const searchable = normalize([item.title, item.id.replaceAll('-', ' '), item.excerpt].join(' '));
      // Descriptions match from a word boundary: in Vietnamese, “rắn” must
      // not match the middle of “tránh” after accent folding.
      const descriptionWords = normalize(item.description ?? '').split(/[^\p{L}\p{N}]+/u);
      return terms.every(term => searchable.includes(term)
        || descriptionWords.some(word => word.startsWith(term)));
    },
    order: () => sort.value,
    urlState: { restore: restoreFromUrl, write: writeToUrl },
  });
  const counts = new Map([['', config.source.length]]);
  for (const { category: name } of config.source) counts.set(name, (counts.get(name) ?? 0) + 1);
  filters.replaceChildren();
  for (const [name, count] of counts) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.category = name;
    button.setAttribute('aria-pressed', String(name === category));
    button.textContent = `${name || 'Tất cả'} (${count})`;
    button.addEventListener('click', () => {
      category = name;
      syncChips();
      catalog.update();
    });
    filters.append(button);
  }
  // Gõ tìm kiếm chỉ thay URL hiện tại (replaceState), không thêm history.
  search.addEventListener('input', () => catalog.updateReplace());
  sort.addEventListener('change', catalog.update);
  window.addEventListener('pageshow', event => { if (event.persisted) catalog.refresh(); });
  controls.hidden = false;
  mountedLibraries.set(controls, catalog);
  return catalog;
}
