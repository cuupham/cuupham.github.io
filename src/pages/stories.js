import { STORIES, TRANG_THAI_LABEL } from '../../data/stories.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const grid = document.querySelector('#story-grid');
const empty = document.querySelector('#no-result');
const loading = document.querySelector('#story-loading');
const filterTrangThai = document.querySelector('#loc-trang-thai');
const searchInput = document.querySelector('#tim-ten');

// Đếm số chương có nội dung thật từ info.js của từng truyện.
async function demChuong(truyen) {
  try {
    const { STORY_INFO } = await import(`../../data/${truyen.id}/info.js`);
    return Object.values(STORY_INFO)
      .filter((v) => v && Array.isArray(v.cacChuong))
      .reduce((sum, tap) => sum + tap.cacChuong.length, 0);
  } catch {
    return 0;
  }
}

function dinhDangNgay(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function taoCard(truyen, soChuong) {
  const li = document.createElement('li');
  li.className = 'story-card';

  const cover = document.createElement('div');
  cover.className = 'story-cover';
  cover.classList.add(`story-cover--${truyen.id}`);
  cover.setAttribute('aria-hidden', 'true');
  cover.textContent = truyen.tieuDe.charAt(0);

  const body = document.createElement('div');
  body.className = 'story-card-body';

  const badge = document.createElement('span');
  badge.className = `badge badge-${truyen.trangThai}`;
  badge.textContent = TRANG_THAI_LABEL[truyen.trangThai] || truyen.trangThai;

  const title = document.createElement('h2');
  title.textContent = truyen.tieuDe;

  const tomTat = document.createElement('p');
  tomTat.className = 'tom-tat';
  tomTat.textContent = truyen.tomTat;

  const meta = document.createElement('p');
  meta.className = 'story-meta';
  meta.textContent =
    `${truyen.cacTap.length} tập · ${soChuong} chương có nội dung · ` +
    `Cập nhật khung: ${dinhDangNgay(truyen.capNhat)}`;

  const link = document.createElement('a');
  link.className = 'button';
  link.href = `story.html?id=${encodeURIComponent(truyen.id)}`;
  link.textContent = 'Xem chi tiết';
  // Chưa có chương nào có nội dung nên không có nút "Đọc từ đầu".

  body.append(badge, title, tomTat, meta, link);
  li.append(cover, body);
  return li;
}

const counts = new Map();
for (const truyen of STORIES) {
  counts.set(truyen.id, await demChuong(truyen));
}

function render() {
  loading.hidden = true;
  const tuKhoa = searchInput.value.trim().toLowerCase();
  const trangThai = filterTrangThai.value;
  const ketQua = STORIES.filter((truyen) => {
    const hopTrangThai = trangThai === 'tat-ca' || truyen.trangThai === trangThai;
    const hopTen = !tuKhoa || truyen.tieuDe.toLowerCase().includes(tuKhoa);
    return hopTrangThai && hopTen;
  });

  grid.replaceChildren(...ketQua.map((truyen) => taoCard(truyen, counts.get(truyen.id) || 0)));
  empty.hidden = ketQua.length > 0;
}

filterTrangThai.addEventListener('change', render);
searchInput.addEventListener('input', render);
render();
