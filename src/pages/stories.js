import { STORIES, TRANG_THAI_LABEL } from '../../data/stories.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { taoBiaTruyen } from '../features/cover/cover.js';
import { loadStoryInfo, layCacTap, urlTruyen } from '../features/novel/story-data.js';

initThemeToggle();
initReveal();

const grid = document.querySelector('#story-grid');
const empty = document.querySelector('#no-result');
const loading = document.querySelector('#story-loading');
const filterTrangThai = document.querySelector('#loc-trang-thai');
const searchInput = document.querySelector('#tim-ten');

// Đếm số chương trong mục lục (metadata) của từng truyện.
async function demChuongTrongMucLuc(truyen) {
  const thongTinTruyen = await loadStoryInfo(truyen.id);
  return layCacTap(thongTinTruyen).reduce((sum, tap) => sum + tap.cacChuong.length, 0);
}

function dinhDangNgay(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function taoCard(truyen, soChuong) {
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
    `${truyen.cacTap.length} tập · ${soChuong} chương có nội dung · ` +
    `Cập nhật khung: ${dinhDangNgay(truyen.capNhat)}`;

  const link = document.createElement('a');
  link.className = 'button';
  link.href = urlTruyen(truyen.id);
  link.textContent = 'Xem chi tiết';

  cover.append(badge);
  body.append(title, genre, tomTat, meta, link);
  li.append(cover, body);
  return li;
}

const soChuongTheoTruyen = new Map();
for (const truyen of STORIES) {
  soChuongTheoTruyen.set(truyen.id, await demChuongTrongMucLuc(truyen));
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

  grid.replaceChildren(...ketQua.map((truyen) => taoCard(truyen, soChuongTheoTruyen.get(truyen.id) || 0)));
  empty.hidden = ketQua.length > 0;
}

filterTrangThai.addEventListener('change', render);
searchInput.addEventListener('input', render);
render();
