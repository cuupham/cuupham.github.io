import { STORIES_COLLECTION } from '../features/catalog/stories-collection.js';
import { mountCollection, normalize } from '../features/catalog/engine.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
initThemeToggle();
initReveal();
const search = document.querySelector('#tim-ten');
const status = document.querySelector('#loc-trang-thai');
const genre = document.querySelector('#loc-the-loai');
const statusValues = new Set([...status.options].map(option => option.value));
// Genre options come from the registry (R3: filter with counts), sorted
// Vietnamese-style; a story without a genre never creates an option.
const genreCounts = STORIES_COLLECTION.source.reduce((counts, item) => {
  if (typeof item.theLoai === 'string' && item.theLoai) counts.set(item.theLoai, (counts.get(item.theLoai) ?? 0) + 1);
  return counts;
}, new Map());
for (const [name, count] of [...genreCounts].sort(([a], [b]) => a.localeCompare(b, 'vi'))) {
  const option = document.createElement('option');
  option.value = name;
  option.textContent = `${name} (${count})`;
  genre.append(option);
}
const genreValues = new Set([...genre.options].map(option => option.value));
// Khôi phục tìm kiếm/trạng thái/thể loại từ URL (L2-P1-13); giá trị lạ thì bỏ qua.
function restoreFromUrl(params) {
  if (params.has('q')) search.value = params.get('q');
  if (params.has('trang-thai') && statusValues.has(params.get('trang-thai'))) status.value = params.get('trang-thai');
  if (params.has('the-loai') && genreValues.has(params.get('the-loai'))) genre.value = params.get('the-loai');
}
function writeToUrl(url) {
  const q = search.value.trim();
  if (q) url.searchParams.set('q', q);
  else url.searchParams.delete('q');
  if (status.value !== 'tat-ca') url.searchParams.set('trang-thai', status.value);
  else url.searchParams.delete('trang-thai');
  if (genre.value !== 'tat-ca') url.searchParams.set('the-loai', genre.value);
  else url.searchParams.delete('the-loai');
}
restoreFromUrl(new URLSearchParams(location.search));
// A rejected mount must not leave "Đang tải…" forever (L1-P1-13): hide the
// loading note either way and show the retry message on failure.
let catalog = null;
try {
  catalog = await mountCollection(STORIES_COLLECTION, {
    empty: document.querySelector('#no-result'),
    filter: item => (status.value === 'tat-ca' || item.trangThai === status.value)
      && (genre.value === 'tat-ca' || item.theLoai === genre.value)
      && normalize(item.tieuDe).includes(normalize(search.value.trim())),
    urlState: { restore: restoreFromUrl, write: writeToUrl },
  });
} catch {
  document.querySelector('#story-error').hidden = false;
} finally {
  document.querySelector('#story-loading').hidden = true;
  document.documentElement.dataset.catalogMounted = 'true';
}
if (catalog) {
  status.addEventListener('change', catalog.update);
  genre.addEventListener('change', catalog.update);
  // Gõ tìm kiếm chỉ thay URL hiện tại (replaceState), không thêm history.
  search.addEventListener('input', () => catalog.updateReplace());
}
