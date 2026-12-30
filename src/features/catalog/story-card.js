import { TRANG_THAI_LABEL } from '../../../data/stories.js';
import { createStoryCover } from '../cover/cover.js';
import { storyUrl } from '../novel/story-data.js';

import { releaseTime } from './dates.js';
import { genreToneClass } from './genre-tone.js';
export function storyCard(truyen) {
  const li = document.createElement('li');
  li.className = 'card story-card';

  const cover = document.createElement('div');
  cover.className = 'story-card-cover';
  cover.append(createStoryCover(truyen));

  const body = document.createElement('div');
  body.className = 'story-card-body';

  const badge = document.createElement('span');
  badge.className = `badge badge-${truyen.trangThai}`;
  badge.textContent = TRANG_THAI_LABEL[truyen.trangThai] || truyen.trangThai;

  const title = document.createElement('h2');
  const link = document.createElement('a');
  link.className = 'story-card-link';
  link.href = storyUrl(truyen.id);
  link.textContent = truyen.tieuDe;
  title.append(link);

  const genre = document.createElement('span');
  genre.className = `genre-chip ${genreToneClass(truyen.theLoai)}`;
  genre.textContent = truyen.theLoai;

  const tomTat = document.createElement('p');
  tomTat.className = 'tom-tat';
  tomTat.textContent = truyen.tomTat;

  const meta = document.createElement('p');
  meta.className = 'story-meta';
  meta.textContent = `${truyen.soChuong} chương`;

  const release = releaseTime(truyen.releasedAt);
  // Discovery needs a day, not a minute; preserve the full source in datetime.
  release.textContent = release.textContent.split(' · ')[0];
  const footer = document.createElement('div');
  footer.className = 'story-card-facts';
  footer.append(meta, release);

  cover.append(badge);
  body.append(title, genre, tomTat, footer);
  li.append(cover, body);
  return li;
}

