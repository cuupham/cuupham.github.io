import { STORIES } from '../../data/stories.js';
import {
  loadSettings,
  saveSettings,
  applySettings,
  FONT_SIZES,
  LINE_HEIGHTS,
  FONT_FAMILIES,
  READER_THEMES,
} from '../features/novel/reader-settings.js';
import {
  saveProgress,
  getProgress,
  markChapterRead,
  getReadChapters,
} from '../features/novel/progress.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';

initThemeToggle();

const params = new URLSearchParams(location.search);
const storyId = params.get('story') || '';
const tapId = params.get('tap') || '';
const chuongId = params.get('chuong') || '';

// Chỉ cho ký tự an toàn trước khi dùng trong đường dẫn import.
const hopLe = (v) => /^[a-z0-9-]+$/.test(v);

const readerEl = document.querySelector('#reader');
const titleEl = document.querySelector('#chapter-title');
const subEl = document.querySelector('#chapter-sub');
const bodyEl = document.querySelector('#chapter-body');
const barTitleEl = document.querySelector('#reader-bar-title');
const tocListEl = document.querySelector('#toc-list');
const tocSheet = document.querySelector('#toc-sheet');
const tocOverlay = document.querySelector('#toc-overlay');
const tocOpenBtn = document.querySelector('#toc-open');
const tocCloseBtn = document.querySelector('#toc-close');
const settingsBtn = document.querySelector('#settings-toggle');
const settingsPanel = document.querySelector('#reader-settings');
const navTop = document.querySelector('#chapter-nav-top');
const navBottomInner = document.querySelector('#chapter-nav-bottom-inner');

const story = STORIES.find((s) => s.id === storyId);
let info = null;
let tap = null;
let chuongMeta = null; // { id, soChuong, tieuDe } trong info.js
let chuongData = null; // CHUONG từ file chương, nếu có

if (story && hopLe(storyId) && hopLe(tapId) && hopLe(chuongId)) {
  try {
    ({ STORY_INFO: info } = await import(`../../data/${storyId}/info.js`));
  } catch {
    info = null;
  }
}

if (info) {
  tap = Object.values(info).find((v) => v && v.id === tapId && Array.isArray(v.cacChuong)) || null;
  chuongMeta = tap ? tap.cacChuong.find((c) => c.id === chuongId) : null;
  if (chuongMeta) {
    try {
      ({ CHUONG: chuongData } = await import(
        `../../data/${storyId}/${tapId}/chuong-${chuongMeta.soChuong}.js`
      ));
    } catch {
      chuongData = null; // File chương chưa tồn tại: khung trống, không bịa nội dung.
    }
  }
}

const tapLabel = tap ? tap.tenTap : tapId ? tapId.replace('tap-', 'Tập ') : '';
const chuongSo = chuongMeta ? chuongMeta.soChuong : chuongId ? chuongId.replace('chuong-', '') : '';

// ---------- Tiêu đề ----------
if (story) {
  document.title = chuongMeta
    ? `${story.tieuDe} — ${tapLabel} — Chương ${chuongSo}: ${chuongMeta.tieuDe} — Tobirift`
    : tap
      ? `${story.tieuDe} — ${tapLabel} — Tobirift`
      : `${story.tieuDe} — Đọc truyện — Tobirift`;
  barTitleEl.textContent = story.tieuDe;
  document.querySelector('#ve-muc-luc').href = `story.html?id=${encodeURIComponent(story.id)}`;
} else {
  document.title = 'Đọc truyện — Tobirift';
  barTitleEl.textContent = 'Đọc truyện';
}

// ---------- Nội dung ----------
function hienKhungTrong() {
  if (!story) {
    titleEl.textContent = 'Chương chưa có nội dung';
    subEl.textContent = '';
  } else if (chuongMeta) {
    titleEl.textContent = `${story.tieuDe} — ${tapLabel} — Chương ${chuongSo}`;
    subEl.textContent = `Chương ${chuongMeta.soChuong}: ${chuongMeta.tieuDe}`;
  } else if (tap) {
    titleEl.textContent = `${story.tieuDe} — ${tapLabel}`;
    subEl.textContent = 'Tập này chưa có chương nào.';
  } else {
    titleEl.textContent = story.tieuDe;
    subEl.textContent = 'Chưa chọn chương — mở mục lục để chọn chương.';
  }
  const empty = document.createElement('div');
  empty.className = 'empty-chapter';
  const p = document.createElement('p');
  p.textContent =
    story && !chuongMeta && !tap
      ? 'Chưa chọn chương — mở mục lục để chọn chương.'
      : 'Chương chưa có nội dung thật — chờ chủ site điền.';
  empty.append(p);
  if (story) {
    const back = document.createElement('a');
    back.className = 'button';
    back.href = `story.html?id=${encodeURIComponent(story.id)}`;
    back.textContent = 'Về mục lục truyện';
    empty.append(back);
  }
  bodyEl.append(empty);
}

if (chuongData && Array.isArray(chuongData.noiDung) && chuongData.noiDung.length > 0) {
  titleEl.textContent = `${story.tieuDe} — ${tapLabel} — Chương ${chuongData.soChuong}: ${chuongData.tieuDe}`;
  subEl.textContent = `${tapLabel} · Chương ${chuongData.soChuong}`;
  for (const doan of chuongData.noiDung) {
    const p = document.createElement('p');
    p.textContent = doan;
    bodyEl.append(p);
  }
} else {
  hienKhungTrong();
}

// ---------- Mục lục (drawer) ----------
const daDoc = story ? new Set(getReadChapters(story.id)) : new Set();

function flattenChapters() {
  if (!info) return [];
  const list = [];
  for (const t of Object.values(info).filter((v) => v && Array.isArray(v.cacChuong))) {
    for (const c of t.cacChuong) list.push({ tap: t, chuong: c });
  }
  return list;
}

if (info) {
  const cacTap = Object.values(info).filter((v) => v && Array.isArray(v.cacChuong));
  if (cacTap.length === 0) {
    const p = document.createElement('p');
    p.className = 'toc-empty';
    p.textContent = 'Chưa có chương nào — chờ chủ site điền nội dung thật.';
    tocListEl.append(p);
  }
  for (const t of cacTap) {
    const tapP = document.createElement('p');
    tapP.className = 'toc-tap';
    tapP.textContent = t.tenTap;
    tocListEl.append(tapP);

    const ul = document.createElement('ul');
    ul.className = 'toc-chapters';
    if (t.cacChuong.length === 0) {
      const li = document.createElement('li');
      li.className = 'toc-empty';
      li.textContent = 'Chưa có chương nào.';
      ul.append(li);
    }
    for (const c of t.cacChuong) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href =
        `read.html?story=${encodeURIComponent(story.id)}&tap=${encodeURIComponent(t.id)}&chuong=${encodeURIComponent(c.id)}`;
      a.textContent = `Chương ${c.soChuong}: ${c.tieuDe}`;
      if (t.id === tapId && c.id === chuongId) a.setAttribute('aria-current', 'true');
      li.append(a);
      if (daDoc.has(`${t.id}/${c.id}`)) {
        const mark = document.createElement('span');
        mark.className = 'da-doc';
        mark.textContent = '✓';
        li.append(mark);
      }
      ul.append(li);
    }
    tocListEl.append(ul);
  }
} else {
  const p = document.createElement('p');
  p.className = 'toc-empty';
  p.textContent = 'Không tìm thấy truyện.';
  tocListEl.append(p);
}

function moToc() {
  tocSheet.hidden = false;
  tocOverlay.hidden = false;
  tocOpenBtn.setAttribute('aria-expanded', 'true');
  tocCloseBtn.focus();
}
function dongToc() {
  tocSheet.hidden = true;
  tocOverlay.hidden = true;
  tocOpenBtn.setAttribute('aria-expanded', 'false');
  tocOpenBtn.focus();
}
tocOpenBtn.addEventListener('click', moToc);
tocCloseBtn.addEventListener('click', dongToc);
tocOverlay.addEventListener('click', dongToc);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !tocSheet.hidden) dongToc();
});

// ---------- Chương trước / sau (chỉ khi có chương thật kề trước/sau) ----------
const flat = flattenChapters();
const viTri = flat.findIndex((x) => x.tap.id === tapId && x.chuong.id === chuongId);
const truoc = viTri > 0 ? flat[viTri - 1] : null;
const sau = viTri >= 0 && viTri < flat.length - 1 ? flat[viTri + 1] : null;

function taoNutChuong(item, nhan) {
  const a = document.createElement('a');
  a.className = 'button';
  a.href =
    `read.html?story=${encodeURIComponent(story.id)}&tap=${encodeURIComponent(item.tap.id)}&chuong=${encodeURIComponent(item.chuong.id)}`;
  a.textContent = `${nhan} Chương ${item.chuong.soChuong}`;
  return a;
}

function renderNav(container, isBottom) {
  if (!truoc && !sau) return;
  if (truoc) container.append(taoNutChuong(truoc, '← Trước:'));
  if (sau) {
    const nut = taoNutChuong(sau, 'Sau: →');
    if (!truoc) nut.classList.add('next-only');
    container.append(nut);
  }
}
renderNav(navTop, false);
renderNav(navBottomInner, true);
if (!truoc && !sau) {
  navTop.hidden = true;
  document.querySelector('#chapter-nav-bottom').hidden = true;
}

// ---------- Cài đặt đọc (Aa) ----------
const settings = loadSettings();
// Chưa từng lưu cài đặt đọc: theo giao diện chung (đang tối → nền đọc đen).
let daLuuCaiDat = false;
try {
  daLuuCaiDat = localStorage.getItem('tobirift:settings') !== null;
} catch {
  // Bỏ qua.
}
if (!daLuuCaiDat && document.documentElement.dataset.theme === 'dark') {
  settings.theme = 'den';
}
applySettings(readerEl, settings);

function taoNhomTuyChon(nhan, cacGiaTri, giaTriHienTai, onChon, dinhDang) {
  const group = document.createElement('div');
  group.className = 'setting-group';
  const label = document.createElement('span');
  label.textContent = nhan;
  const row = document.createElement('div');
  row.className = 'segmented';
  for (const giaTri of cacGiaTri) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = dinhDang ? dinhDang(giaTri) : String(giaTri);
    btn.setAttribute('aria-pressed', String(giaTri === giaTriHienTai));
    btn.addEventListener('click', () => {
      onChon(giaTri);
      row.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      btn.setAttribute('aria-pressed', 'true');
    });
    row.append(btn);
  }
  group.append(label, row);
  return group;
}

function capNhatCaiDat(patch) {
  Object.assign(settings, patch);
  saveSettings(settings);
  applySettings(readerEl, settings);
}

settingsPanel.append(
  taoNhomTuyChon('Cỡ chữ', FONT_SIZES, settings.fontSize, (v) => capNhatCaiDat({ fontSize: v }), (v) => `${v}px`),
  taoNhomTuyChon('Giãn dòng', LINE_HEIGHTS, settings.lineHeight, (v) => capNhatCaiDat({ lineHeight: v })),
  taoNhomTuyChon('Font chữ', FONT_FAMILIES, settings.fontFamily, (v) => capNhatCaiDat({ fontFamily: v }), (v) => (v === 'serif' ? 'Serif' : 'Sans')),
  taoNhomTuyChon('Nền đọc', READER_THEMES, settings.theme, (v) => capNhatCaiDat({ theme: v }), (v) => ({ trang: 'Trắng', sepia: 'Sepia', den: 'Đen' })[v]),
);

settingsBtn.addEventListener('click', () => {
  const mo = settingsPanel.hidden;
  settingsPanel.hidden = !mo;
  settingsBtn.setAttribute('aria-expanded', String(mo));
});
document.addEventListener('click', (e) => {
  if (!settingsPanel.hidden && !settingsPanel.contains(e.target) && e.target !== settingsBtn) {
    settingsPanel.hidden = true;
    settingsBtn.setAttribute('aria-expanded', 'false');
  }
});

// ---------- Tiến độ: lưu vị trí cuộn, đánh dấu đã đọc khi đọc tới cuối ----------
if (story && chuongData) {
  let saveTimer = null;
  let daDanhDau = false;
  const luu = () => {
    saveProgress(story.id, { tap: tapId, chuong: chuongId, scrollY: window.scrollY });
  };
  window.addEventListener('scroll', () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(luu, 500);
    const ganCuoi = window.innerHeight + window.scrollY >= document.body.scrollHeight - 120;
    if (ganCuoi && !daDanhDau) {
      daDanhDau = true;
      markChapterRead(story.id, tapId, chuongId);
    }
  }, { passive: true });

  // Mở lại: tự cuộn tới vị trí đã lưu.
  const saved = getProgress(story.id);
  if (saved && saved.tap === tapId && saved.chuong === chuongId && saved.scrollY > 0) {
    requestAnimationFrame(() => window.scrollTo(0, saved.scrollY));
  }
  window.addEventListener('pagehide', luu);
}
