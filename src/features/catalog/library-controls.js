import { mountCollection, normalize } from './engine.js';
// Category/search/sort controls use collection metadata and share the same lifecycle.
export async function mountLibrary(config, { controls, search, sort, filters, results }) {
  // A page can load a library script without library markup (404.html loads
  // articles.js): with no list or controls there is nothing to mount, so
  // return instead of throwing on the missing elements.
  if (!document.querySelector(config.list) || !controls || !search || !sort || !filters) return null;
  let category = '';
  const catalog = await mountCollection(config, {
    results,
    filter: item => (!category || item.category === category)
      && normalize(search.value).trim().split(/\s+/).every(term =>
        normalize(`${item.title} ${item.id.replaceAll('-', ' ')} ${item.excerpt ?? ''}`).includes(term)),
    order: () => sort.value,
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
      for (const chip of filters.children) chip.setAttribute('aria-pressed', String(chip === button));
      catalog.update();
    });
    filters.append(button);
  }
  search.addEventListener('input', catalog.update);
  sort.addEventListener('change', catalog.update);
  window.addEventListener('pageshow', event => { if (event.persisted) catalog.refresh(); });
  controls.hidden = false;
  return catalog;
}
