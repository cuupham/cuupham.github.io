import { COLLECTIONS } from '../features/catalog/collections.js';
import { mountCollection, normalize } from '../features/catalog/engine.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
initThemeToggle();
initReveal();
const search = document.querySelector('#tim-ten');
const status = document.querySelector('#loc-trang-thai');
const catalog = await mountCollection(COLLECTIONS.stories, {
  empty: document.querySelector('#no-result'),
  filter: item => (status.value === 'tat-ca' || item.trangThai === status.value)
    && normalize(item.tieuDe).includes(normalize(search.value.trim())),
});
document.querySelector('#story-loading').hidden = true;
status.addEventListener('change', catalog.update);
search.addEventListener('input', catalog.update);
