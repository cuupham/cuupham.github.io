import { STORIES } from '../../data/stories.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { loadStoryInfo, urlTruyen } from '../features/novel/story-data.js';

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
  backLink.href = urlTruyen(story.id);

  const thongTinTruyen = await loadStoryInfo(storyId);

  if (!thongTinTruyen) {
    gridEl.parentElement.hidden = true;
    timelineEl.parentElement.hidden = true;
    relationEl.parentElement.hidden = true;
  } else {
    // Hồ sơ nhân vật: chỉ tên + vai trò thật trong info.js.
    for (const nhanVat of thongTinTruyen.nhanVat) {
      const li = document.createElement('li');
      li.className = 'character-card';
      const name = document.createElement('h2');
      name.textContent = nhanVat.ten;
      const role = document.createElement('p');
      role.textContent = nhanVat.vaiTro;
      li.append(name, role);
      gridEl.append(li);
    }

    // Timeline: chỉ 2 mốc thật.
    for (const diemMoc of thongTinTruyen.timeline) {
      const li = document.createElement('li');
      const mocEl = document.createElement('span');
      mocEl.className = 'moc';
      mocEl.textContent = diemMoc.moc;
      const suKien = document.createElement('span');
      suKien.className = 'su-kien';
      suKien.textContent = diemMoc.suKien;
      li.append(mocEl, suKien);
      timelineEl.append(li);
    }

    // Sơ đồ quan hệ dạng text: chỉ 3 quan hệ đã cho.
    for (const quanHe of thongTinTruyen.quanHe) {
      const li = document.createElement('li');
      li.textContent = quanHe;
      relationEl.append(li);
    }
  }
}
