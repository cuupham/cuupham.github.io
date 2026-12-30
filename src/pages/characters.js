import { STORIES } from '../../data/stories.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { loadStoryInfo, storyUrl, charactersUrl, storySearchParams } from '../features/novel/story-data.js';
import { parseRelation } from '../features/novel/relations.js';

initThemeToggle();
initReveal();

const params = storySearchParams('/characters.html');
const storyId = params.get('story') || '';

const storyTitleEl = document.querySelector('#characters-story-title');
const genreEl = document.querySelector('#characters-genre');
const notFoundEl = document.querySelector('#characters-not-found');
const contentEl = document.querySelector('#characters-content');
const gridEl = document.querySelector('#character-grid');
const timelineEl = document.querySelector('#timeline-list');
const backLink = document.querySelector('#back-to-story');
const spoilerToggle = document.querySelector('#character-spoiler-toggle');
const spoilerContent = document.querySelector('#character-spoilers');
const spoilerDisclosure = document.querySelector('.spoiler-disclosure');
const statusEl = document.querySelector('#characters-status');

spoilerToggle.addEventListener('click', () => {
  const reveal = spoilerContent.hidden;
  spoilerContent.hidden = !reveal;
  spoilerToggle.setAttribute('aria-expanded', String(reveal));
  spoilerToggle.textContent = reveal
    ? 'Ẩn hồ sơ, quan hệ và dòng thời gian'
    : 'Xem hồ sơ, quan hệ và dòng thời gian (có spoiler)';
});

const story = STORIES.find((s) => s.id === storyId);

if (!story) {
  contentEl.hidden = true;
  statusEl.hidden = true;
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
    link.href = charactersUrl(item.id);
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
  backLink.href = storyUrl(story.id);

  const thongTinTruyen = await loadStoryInfo(storyId);

  if (!thongTinTruyen) {
    // Không tải được dữ liệu: giấu khung spoiler trống, báo lỗi ngay cạnh
    // đường về truyện để người đọc không phải mở một khung rỗng.
    spoilerDisclosure.hidden = true;
    document.querySelector('#spoiler-warning').hidden = true;
    statusEl.textContent = 'Không tải được hồ sơ nhân vật. Vui lòng thử lại sau.';
  } else {
    const characters = thongTinTruyen.nhanVat ?? [];
    const timeline = thongTinTruyen.timeline ?? [];
    const relations = (thongTinTruyen.quanHe ?? []).map((relation) =>
      parseRelation(relation, characters, storyId));
    if (characters.length === 0 && timeline.length === 0) {
      spoilerDisclosure.hidden = true;
      statusEl.textContent = 'Truyện này chưa có hồ sơ nhân vật.';
    } else {
      // Chỉ mở nút spoiler khi đã có nội dung thật để mở.
      spoilerToggle.disabled = false;
      statusEl.hidden = true;
      gridEl.parentElement.hidden = characters.length === 0;
      timelineEl.parentElement.hidden = timeline.length === 0;

      // Hồ sơ và chip quan hệ chỉ lấy nội dung thật trong info.js.
      for (const nhanVat of characters) {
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
          if (!relation.members.some(({ character }) => character === nhanVat)) continue;
          for (const { name, character, plainLabel } of relation.members) {
            if (character === nhanVat || (!character && !plainLabel)) continue;
            const chip = document.createElement('li');
            chip.className = 'relation-chip';
            chip.textContent = relation.label ? name + ' — ' + relation.label : name;
            chips.append(chip);
          }
        }
        if (chips.childElementCount) li.append(chips);
        gridEl.append(li);
      }

      // Giữ nguyên các mốc và sự kiện trong dữ liệu.
      for (const milestone of timeline) {
        const li = document.createElement('li');
        const mocEl = document.createElement('span');
        mocEl.className = 'moc';
        mocEl.textContent = milestone.moc;
        const suKien = document.createElement('span');
        suKien.className = 'su-kien';
        suKien.textContent = milestone.suKien;
        li.append(mocEl, suKien);
        timelineEl.append(li);
      }
    }
  }
}
