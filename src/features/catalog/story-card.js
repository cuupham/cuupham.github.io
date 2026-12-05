import { TRANG_THAI_LABEL } from '../../../data/stories.js';
import { taoBiaTruyen } from '../cover/cover.js';
import { urlTruyen } from '../novel/story-data.js';

import { releaseTime } from './dates.js';
function dinhDangNgay(iso) {
  // capNhat may be a bare date ("2026-12-04") or a full ISO timestamp
  // with offset ("2026-12-05T06:21:09+07:00"); the label shows the date only.
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function storyCard(truyen) {
  const li = document.createElement('li');
  li.className = 'card story-card';

  const cover = document.createElement('div');
  cover.className = 'story-card-cover';
  cover.append(taoBiaTruyen(truyen));

  const body = document.createElement('div');
  body.className = 'story-card-body';

  const badge = document.createElement('span');
  badge.className = `badge badge-${truyen.trangThai}`;
  badge.textContent = TRANG_THAI_LABEL[truyen.trangThai] || truyen.trangThai;

  const title = document.createElement('h2');
  title.textContent = truyen.tieuDe;

  const genre = document.createElement('span');
  genre.className = 'genre-chip';
  genre.textContent = truyen.theLoai;

  const tomTat = document.createElement('p');
  tomTat.className = 'tom-tat';
  tomTat.textContent = truyen.tomTat;

  const meta = document.createElement('p');
  meta.className = 'story-meta';
  meta.textContent =
    `${truyen.cacTap.length} tập · ${truyen.soChuong} chương có nội dung · ` +
    `Cập nhật khung: ${dinhDangNgay(truyen.capNhat)}`;

  const link = document.createElement('a');
  link.className = 'button';
  link.href = urlTruyen(truyen.id);
  link.textContent = 'Xem chi tiết';

  cover.append(badge);
  body.append(title, genre, releaseTime(truyen.releasedAt), tomTat, meta, link);
  li.append(cover, body);
  return li;
}

