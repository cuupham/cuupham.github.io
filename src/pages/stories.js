import { COLLECTIONS } from '../features/catalog/collections.js';
import { mountCollection, normalize } from '../features/catalog/engine.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
initThemeToggle();
initReveal();
const search = document.querySelector('#tim-ten');
const status = document.querySelector('#loc-trang-thai');
const statusValues = new Set([...status.options].map(option => option.value));
// Khôi phục tìm kiếm/trạng thái từ URL (L2-P1-13); giá trị lạ thì bỏ qua.
function restoreFromUrl(params) {
  if (params.has('q')) search.value = params.get('q');
  if (params.has('trang-thai') && statusValues.has(params.get('trang-thai'))) status.value = params.get('trang-thai');
}
function writeToUrl(url) {
  const q = search.value.trim();
  if (q) url.searchParams.set('q', q);
  else url.searchParams.delete('q');
  if (status.value !== 'tat-ca') url.searchParams.set('trang-thai', status.value);
  else url.searchParams.delete('trang-thai');
}
restoreFromUrl(new URLSearchParams(location.search));
const catalog = await mountCollection(COLLECTIONS.stories, {
  empty: document.querySelector('#no-result'),
  filter: item => (status.value === 'tat-ca' || item.trangThai === status.value)
    && normalize(item.tieuDe).includes(normalize(search.value.trim())),
  urlState: { restore: restoreFromUrl, write: writeToUrl },
});
document.querySelector('#story-loading').hidden = true;
status.addEventListener('change', catalog.update);
// Gõ tìm kiếm chỉ thay URL hiện tại (replaceState), không thêm history.
search.addEventListener('input', () => catalog.updateReplace());
