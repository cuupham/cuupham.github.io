import { STORIES } from '../../data/stories.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { loadStoryInfo, urlTruyen } from '../features/novel/story-data.js';

initThemeToggle();
initReveal();

const params = new URLSearchParams(location.search);
const storyId = params.get('story') || '';

const storyTitleEl = document.querySelector('#characters-story-title');
const genreEl = document.querySelector('#characters-genre');
const notFoundEl = document.querySelector('#characters-not-found');
const contentEl = document.querySelector('#characters-content');
const gridEl = document.querySelector('#character-grid');
const timelineEl = document.querySelector('#timeline-list');
const backLink = document.querySelector('#back-to-story');

const story = STORIES.find((s) => s.id === storyId);

if (!story) {
  contentEl.hidden = true;
  notFoundEl.hidden = false;
  document.title = 'Không tìm thấy truyện — Tobirift';
  // Không có ?story=: mời chọn truyện ngay trên trang thay vì để trang trống.
  if (!storyId) {
    document.querySelector('#characters-not-found-title').textContent = 'Chọn truyện để xem nhân vật';
    document.title = 'Nhân vật — Tobirift';
  }
  const pickerEl = document.querySelector('#characters-story-picker');
  for (const item of STORIES) {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = `characters.html?story=${item.id}`;
    const title = document.createElement('span');
    title.className = 'chapter-title';
    title.textContent = item.tieuDe;
    const genre = document.createElement('span');
    genre.className = 'chapter-number';
    genre.textContent = item.theLoai;
    link.append(title, genre);
    li.append(link);
    pickerEl.append(li);
  }
} else {
  document.title = `Nhân vật — ${story.tieuDe} — Tobirift`;
  storyTitleEl.textContent = story.tieuDe;
  genreEl.textContent = story.theLoai;
  backLink.href = urlTruyen(story.id);

  const thongTinTruyen = await loadStoryInfo(storyId);

  if (!thongTinTruyen) {
    gridEl.parentElement.hidden = true;
    timelineEl.parentElement.hidden = true;
  } else {
    const findCharacter = (name) =>
      thongTinTruyen.nhanVat.find((character) => character.ten === name) ||
      thongTinTruyen.nhanVat.find((character) => character.ten.endsWith(' ' + name));
    const relations = thongTinTruyen.quanHe.map((relation) => {
      const [left, right] = relation.split(' — ');
      const labelIndex = right.indexOf(': ');
      const rightName = labelIndex === -1 ? right : right.slice(0, labelIndex);
      return {
        left,
        right: rightName,
        label: labelIndex === -1 ? '' : right.slice(labelIndex + 2),
        leftCharacter: findCharacter(left),
        rightCharacter: findCharacter(rightName),
      };
    });

    // Hồ sơ và chip quan hệ chỉ lấy nội dung thật trong info.js.
    for (const nhanVat of thongTinTruyen.nhanVat) {
      const li = document.createElement('li');
      li.className = 'character-card';
      const avatar = document.createElement('span');
      avatar.className = `character-avatar story-cover--${story.id}`;
      avatar.textContent = nhanVat.ten.charAt(0);
      avatar.setAttribute('aria-hidden', 'true');
      const text = document.createElement('div');
      const name = document.createElement('h3');
      name.textContent = nhanVat.ten;
      const role = document.createElement('p');
      role.textContent = nhanVat.vaiTro;
      text.append(name, role);
      li.append(avatar, text);

      const chips = document.createElement('ul');
      chips.className = 'relation-chips';
      for (const relation of relations) {
        const others = [];
        if (relation.leftCharacter === nhanVat) others.push(relation.right);
        if (relation.rightCharacter === nhanVat) others.push(relation.left);
        for (const other of others) {
          const chip = document.createElement('li');
          chip.className = 'relation-chip';
          chip.textContent = relation.label ? other + ' — ' + relation.label : other;
          chips.append(chip);
        }
      }
      if (chips.childElementCount) li.append(chips);
      gridEl.append(li);
    }

    // Giữ nguyên các mốc và sự kiện trong dữ liệu.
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
  }
}
