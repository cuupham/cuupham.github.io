import { mountCollection, normalize } from './engine.js?v=a11a8bee11a8';
import { CATEGORY_PARAM } from './category-url.js';
// Category/search/sort controls use collection metadata and share the same lifecycle.

// Mounts keyed by controls element (L2-P2-15): mounting twice on the same
// page returns the existing catalog instead of adding a second set of
// search/sort/pageshow listeners.
const mountedLibraries = new WeakMap();
const matchWords = text => normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const wordsStartWith = (words, terms) => terms.every(term => words.some(word => word.startsWith(term)));

function indexLibrary(config) {
  if (!config.searchText) return null;
  return config.source.map(item => ({
    item,
    names: matchWords(`${item.title} ${item.id}`),
    details: matchWords(config.searchText(item)),
  }));
}

export async function mountLibrary(config, { controls, search, sort, filters, results, empty, resetControls = [], revealSelectedCategory = false, onFilterChange }) {
  // A page can load a library script without library markup (404.html loads
  // articles.js): with no list or controls there is nothing to mount, so
  // return instead of throwing on the missing elements.
  if (!document.querySelector(config.list) || !controls || !search || !sort || !filters) return null;
  if (mountedLibraries.has(controls)) return mountedLibraries.get(controls);
  const defaultSort = sort.value;
  const [activeReset] = resetControls;
  const sortValues = new Set([...sort.options].map(option => option.value));
  const counts = new Map([['', config.source.length]]);
  for (const { category: id } of config.source) {
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const options = [{ id: '', label: 'Tất cả' }, ...(config.categoryOptions ??
    [...counts.keys()].filter(Boolean).map(id => ({ id, label: id })))];
  const categories = new Set(options.map(({ id }) => id));
  // Historic links can have a selected cohort without advertising an extra
  // category in the current navigation.
  const legacyChip = config.selectCategory ? document.createElement('button') : null;
  if (legacyChip) legacyChip.type = 'button';
  const searchIndex = indexLibrary(config);
  let category = '';
  let query = '';
  let matches = null;
  const inCategory = item => config.matchesCategory
    ? config.matchesCategory(item, category)
    : !category || item.category === category;
  // Khôi phục bộ lọc/tìm kiếm/sắp xếp từ URL (L2-P1-13). Giá trị lạ thì bỏ
  // qua để không kẹt ở một khung nhìn trống.
  function restoreFromUrl(params) {
    search.value = params.get('q') ?? '';
    const requestedCategory = params.get(CATEGORY_PARAM);
    const canonicalCategory = config.categoryAliases?.get(requestedCategory) ?? requestedCategory;
    category = config.selectCategory
      ? config.selectCategory(canonicalCategory)
      : categories.has(canonicalCategory) ? canonicalCategory : '';
    const requestedSort = params.get('sort');
    sort.value = sortValues.has(requestedSort) ? requestedSort : defaultSort;
    syncControls();
  }
  function writeToUrl(url) {
    const q = search.value.trim();
    if (q) url.searchParams.set('q', q);
    else url.searchParams.delete('q');
    if (category) url.searchParams.set(CATEGORY_PARAM, category);
    else url.searchParams.delete(CATEGORY_PARAM);
    if (sort.value !== defaultSort) url.searchParams.set('sort', sort.value);
    else url.searchParams.delete('sort');
  }
  function revealCategory() {
    if (!revealSelectedCategory || filters.scrollWidth <= filters.clientWidth) return;
    const selected = filters.querySelector('[aria-pressed="true"]');
    if (!selected) return;
    const bounds = filters.getBoundingClientRect();
    const chip = selected.getBoundingClientRect();
    // Scroll this rail only, never move the document or steal focus.
    if (chip.left < bounds.left) filters.scrollLeft += chip.left - bounds.left;
    else if (chip.right > bounds.right) filters.scrollLeft += chip.right - bounds.right;
  }
  function syncControls() {
    query = normalize(search.value).trim();
    if (searchIndex) {
      const terms = matchWords(query);
      const entries = searchIndex.filter(({ item }) => inCategory(item));
      const direct = entries.filter(({ names }) => wordsStartWith(names, terms));
      // Preserve predictable title/slug lookups. Only search descriptions as
      // a fallback so a specific game isn't buried among unrelated matches.
      matches = terms.length ? new Set((direct.length ? direct : entries.filter(({ names, details }) =>
        wordsStartWith([...names, ...details], terms))).map(({ item }) => item.id)) : null;
    }
    const legacy = Boolean(legacyChip && category && !categories.has(category));
    const categoryCount = legacy ? config.source.filter(inCategory).length : counts.get(category) ?? 0;
    if (legacy) {
      legacyChip.dataset.category = category;
      legacyChip.textContent = category + ' (danh mục cũ · ' + categoryCount + ')';
      if (!legacyChip.isConnected) filters.append(legacyChip);
    } else {
      legacyChip?.remove();
    }
    if (activeReset) activeReset.hidden = !(search.value.trim() || category || sort.value !== defaultSort);
    for (const chip of filters.children) {
      chip.setAttribute('aria-pressed', String(chip.dataset.category === category));
    }
    onFilterChange?.({ category, categoryCount, query });
    revealCategory();
  }
  restoreFromUrl(new URLSearchParams(location.search));
  const catalog = await mountCollection(config, {
    results,
    empty,
    filter: item => inCategory(item) && (searchIndex
      ? !matches || matches.has(item.id)
      : query.split(/\s+/).every(term =>
        normalize(`${item.title} ${item.id.replaceAll('-', ' ')} ${item.excerpt ?? ''}`).includes(term))),
    order: () => sort.value,
    urlState: { restore: restoreFromUrl, write: writeToUrl },
  });
  legacyChip?.addEventListener('click', () => catalog.update());
  filters.replaceChildren();
  for (const { id, label } of options) {
    const count = counts.get(id) ?? 0;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.category = id;
    button.textContent = `${label} (${count})`;
    button.addEventListener('click', () => {
      category = id;
      syncControls();
      catalog.update();
    });
    filters.append(button);
  }
  // Gõ tìm kiếm chỉ thay URL hiện tại (replaceState), không thêm history.
  search.addEventListener('input', () => {
    syncControls();
    catalog.updateReplace();
  });
  sort.addEventListener('change', () => {
    syncControls();
    catalog.update();
  });
  for (const control of resetControls) {
    control?.addEventListener('click', () => {
      search.value = '';
      category = '';
      sort.value = defaultSort;
      syncControls();
      catalog.update();
      search.focus();
    });
  }
  window.addEventListener('pageshow', event => { if (event.persisted) catalog.refresh(); });
  controls.hidden = false;
  syncControls();
  mountedLibraries.set(controls, catalog);
  return catalog;
}
