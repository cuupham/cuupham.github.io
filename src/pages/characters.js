import { STORIES } from '../../data/stories.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const params = new URLSearchParams(location.search);
const storyId = params.get('story') || '';

const titleEl = document.querySelector('#characters-title');
const notFoundEl = document.querySelector('#characters-not-found');
const contentEl = document.querySelector('#characters-content');
const gridEl = document.querySelector('#character-grid');
const timelineEl = document.querySelector('#timeline-list');
const relationEl = document.querySelector('#relation-list');
const backLink = document.querySelector('#back-to-story');

const story = STORIES.find((s) => s.id === storyId);

if (!story) {
  contentEl.hidden = true;
  notFoundEl.hidden = false;
  document.title = 'Không tìm thấy truyện — Tobirift';
} else {
  document.title = `Nhân vật — ${story.tieuDe} — Tobirift`;
  titleEl.textContent = `Nhân vật — ${story.tieuDe}`;
  backLink.href = `story.html?id=${encodeURIComponent(story.id)}`;

  let info = null;
  try {
    ({ STORY_INFO: info } = await import(`../../data/${storyId}/info.js`));
  } catch {
    info = null;
  }

  if (!info) {
    gridEl.parentElement.hidden = true;
    timelineEl.parentElement.hidden = true;
    relationEl.parentElement.hidden = true;
  } else {
    // Hồ sơ nhân vật: chỉ tên + vai trò thật trong info.js.
    for (const nv of info.nhanVat) {
      const li = document.createElement('li');
      li.className = 'character-card';
      const name = document.createElement('h2');
      name.textContent = nv.ten;
      const role = document.createElement('p');
      role.textContent = nv.vaiTro;
      li.append(name, role);
      gridEl.append(li);
    }

    // Timeline: chỉ 2 mốc thật.
    for (const moc of info.timeline) {
      const li = document.createElement('li');
      const mocEl = document.createElement('span');
      mocEl.className = 'moc';
      mocEl.textContent = moc.moc;
      const suKien = document.createElement('span');
      suKien.className = 'su-kien';
      suKien.textContent = moc.suKien;
      li.append(mocEl, suKien);
      timelineEl.append(li);
    }

    // Sơ đồ quan hệ dạng text: chỉ 3 quan hệ đã cho.
    for (const qh of info.quanHe) {
      const li = document.createElement('li');
      li.textContent = qh;
      relationEl.append(li);
    }
  }
}
