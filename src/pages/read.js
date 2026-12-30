import { createStoryArtwork } from '../features/novel/artwork.js';
import { createChapterHighlighter, namesFromInfo, appendHighlightedText } from '../features/novel/proper-names.js?v=20261204-techniques-1';
import { PROPER_NAME_SEEDS } from '../features/novel/proper-name-seeds.js?v=20261204-techniques-1';
import { STORIES } from '../../data/stories.js';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  applySettings,
  FONT_SIZES,
  LINE_HEIGHTS,
  FONT_FAMILIES,
  READER_THEMES,
  FONT_FAMILY_LABELS,
  READER_THEME_LABELS,
} from '../features/novel/reader-settings.js?v=20261209-reader-history';
import {
  saveProgress,
  getProgress,
  markChapterRead,
  getReadChapters,
  maChuong,
} from '../features/novel/progress.js';
import { loadStoryInfo, getStoryVolumes, findVolume, storyUrl, chapterUrl, storySearchParams, formatVolumeLabel, chapterNumberFromId } from '../features/novel/story-data.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js?v=20261209-reader-theme-sync';

const setSiteTheme = initThemeToggle();

// Trì hoãn lưu vị trí sau mỗi lần cuộn.
const PROGRESS_SAVE_DELAY_MS = 500;

const params = storySearchParams('/read.html');
const storyId = params.get('story') || '';
const tapId = params.get('tap') || '';
const chuongId = params.get('chuong') || '';
const openedAt = Date.now();

// Chỉ cho ký tự an toàn trước khi dùng trong đường dẫn import.
const hopLe = (v) => /^[a-z0-9-]+$/.test(v);

const readerEl = document.querySelector('#reader');
const titleEl = document.querySelector('#chapter-title');
const eyebrowEl = document.querySelector('#chapter-eyebrow');
const progressEl = document.querySelector('#reader-progress');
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
const navBottomInner = document.querySelector('#chapter-nav-bottom-inner');

const settings = loadSettings();
const nutCaiDat = [];
// Nền đen khi site ở chế độ tối chỉ là trạng thái hiển thị.
// Không ghi đè lựa chọn đọc đã lưu khi chuyển giao diện hoặc đổi cỡ chữ.
function dongBoCaiDatDoc() {
  const toi = document.documentElement.dataset.theme === 'dark';
  const theme = toi ? 'den' : settings.theme === 'den' ? DEFAULT_SETTINGS.theme : settings.theme;
  const hienThi = { ...settings, theme };
  document.documentElement.dataset.readerTheme = theme;
  applySettings(readerEl, hienThi);
  for (const { button, khoa, giaTri } of nutCaiDat) {
    button.setAttribute('aria-pressed', String(hienThi[khoa] === giaTri));
  }
}
dongBoCaiDatDoc();
new MutationObserver(dongBoCaiDatDoc)
  .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  Object.assign(settings, loadSettings(settings));
  dongBoCaiDatDoc();
});

const story = STORIES.find((s) => s.id === storyId);
let thongTinTruyen = null;
let tap = null;
let chuongMeta = null; // { id, soChuong, tieuDe } trong info.js
let chuongData = null; // CHUONG từ file chương, nếu có
let downloadFailed = false;

if (story) {
  thongTinTruyen = await loadStoryInfo(storyId);
  downloadFailed = !thongTinTruyen && Boolean(chuongId);
}

if (thongTinTruyen) {
  tap = findVolume(thongTinTruyen, tapId);
  chuongMeta = tap ? tap.cacChuong.find((c) => c.id === chuongId) : null;
  if (chuongMeta && hopLe(storyId) && hopLe(tapId) && hopLe(chuongId)) {
    try {
      ({ CHUONG: chuongData } = await import(
        `../../data/${storyId}/${tapId}/chuong-${chuongMeta.soChuong}.js`
      ));
    } catch {
      downloadFailed = true;
    }
  }
}

const tapLabel = tap ? tap.tenTap : tapId ? formatVolumeLabel(tapId) : '';
const chuongSo = chuongMeta ? chuongMeta.soChuong : chuongId ? chapterNumberFromId(chuongId) : '';

// ---------- Tiêu đề ----------
eyebrowEl.hidden = !story;
if (story) {
  const storyLink = document.createElement('a');
  storyLink.href = storyUrl(story.id);
  storyLink.textContent = story.tieuDe;
  eyebrowEl.append(storyLink);
  if (tapLabel) eyebrowEl.append(` · ${tapLabel}`);
  document.title = chuongMeta
    ? `${story.tieuDe} — ${tapLabel} — Chương ${chuongSo}: ${chuongMeta.tieuDe} — Tobirift`
    : tap
      ? `${story.tieuDe} — ${tapLabel} — Tobirift`
      : `${story.tieuDe} — Đọc truyện — Tobirift`;
  barTitleEl.textContent = story.tieuDe;
  document.querySelector('#ve-muc-luc').href = storyUrl(story.id);
} else {
  document.title = 'Đọc truyện — Tobirift';
  barTitleEl.textContent = 'Đọc truyện';
}

// ---------- Nội dung ----------
function hienKhungTrong() {
  let message = 'Chương chưa có nội dung thật — chờ chủ site điền.';
  if (!story) {
    titleEl.textContent = 'Chương chưa có nội dung';
    subEl.textContent = '';
  } else if (chuongMeta) {
    titleEl.textContent = `Chương ${chuongMeta.soChuong}: ${chuongMeta.tieuDe}`;
    subEl.textContent = ''; // Eyebrow already carries story + volume; avoid duplicate meta.
  } else if (chuongId) {
    titleEl.textContent = downloadFailed ? story.tieuDe : 'Không tìm thấy chương.';
    message = 'Chương được yêu cầu không có trong mục lục truyện.';
  } else {
    titleEl.textContent = tap ? `${story.tieuDe} — ${tapLabel}` : story.tieuDe;
    subEl.textContent = '';
    message = tap && tap.cacChuong.length === 0
      ? 'Tập này chưa có chương nào.'
      : 'Chưa chọn chương. Mở mục lục để chọn chương.';
  }
  const empty = document.createElement('div');
  empty.className = 'empty-chapter';
  const p = document.createElement('p');
  p.textContent = downloadFailed ? 'Không tải được chương. Vui lòng thử lại.' : message;
  empty.append(p);
  if (downloadFailed) {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'button';
    retry.textContent = 'Thử lại';
    retry.addEventListener('click', () => location.reload());
    empty.append(retry);
  }
  if (story) {
    const back = document.createElement('a');
    back.className = 'button';
    back.href = storyUrl(story.id);
    back.textContent = 'Về mục lục truyện';
    empty.append(back);
  }
  bodyEl.append(empty);
}

const hasChapterContent = Array.isArray(chuongData?.noiDung) && chuongData.noiDung.length > 0;
if (hasChapterContent) {
  titleEl.textContent = `Chương ${chuongData.soChuong}: ${chuongData.tieuDe}`;
  subEl.textContent = ''; // Eyebrow already carries story + volume; avoid duplicate meta.
  const art = chuongData.minhHoa;
  const highlight = createChapterHighlighter(chuongData.noiDung, {
    info: thongTinTruyen, chapter: chuongMeta.soChuong, namesEnabled: story.highlightProperNames === true, knownNames: [
    ...namesFromInfo(thongTinTruyen), ...(PROPER_NAME_SEEDS[storyId] ?? []),
  ] });
  if (art && art.sauDoan === 0) bodyEl.append(createStoryArtwork(art));
  for (const [index, doan] of chuongData.noiDung.entries()) {
    // Đoạn mở đầu bằng "## " là tiêu đề phụ trong chương (tên mục/địa danh),
    // hiển thị in đậm đứng riêng như trang đọc light novel mẫu.
    const laTieuDePhu = doan.startsWith('## ');
    const noiDungDoan = laTieuDePhu ? doan.slice(3) : doan;
    const p = document.createElement(laTieuDePhu ? 'h2' : 'p');
    if (highlight) appendHighlightedText(p, noiDungDoan, highlight(noiDungDoan));
    else p.textContent = noiDungDoan;
    bodyEl.append(p);
    if (art && art.sauDoan === index + 1) bodyEl.append(createStoryArtwork(art));
  }
} else {
  hienKhungTrong();
}

// Promote only images visible in the initial viewport; later scenes remain lazy.
const chapterArtwork = bodyEl.querySelector('.novel-artwork');
if (chapterArtwork && chapterArtwork.getBoundingClientRect().top < window.innerHeight) {
  const image = chapterArtwork.querySelector('img');
  if (chapterArtwork === bodyEl.firstElementChild) image.fetchPriority = 'high';
  image.loading = 'eager';
}

document.querySelector('.reader-content').setAttribute('aria-busy', 'false');

// ---------- Mục lục (drawer) ----------
const daDoc = story ? new Set(getReadChapters(story.id)) : new Set();

function flattenChapters() {
  if (!thongTinTruyen) return [];
  const list = [];
  for (const tapMuc of getStoryVolumes(thongTinTruyen)) {
    for (const chuongMuc of tapMuc.cacChuong) list.push({ tap: tapMuc, chuong: chuongMuc });
  }
  return list;
}

if (thongTinTruyen) {
  const cacTap = getStoryVolumes(thongTinTruyen);
  if (cacTap.length === 0) {
    const p = document.createElement('p');
    p.className = 'toc-empty';
    p.textContent = 'Chưa có chương nào — chờ chủ site điền nội dung thật.';
    tocListEl.append(p);
  }
  for (const tapMuc of cacTap) {
    const tapP = document.createElement('p');
    tapP.className = 'toc-tap';
    tapP.textContent = tapMuc.tenTap;
    tocListEl.append(tapP);

    const ul = document.createElement('ul');
    ul.className = 'toc-chapters';
    if (tapMuc.cacChuong.length === 0) {
      const li = document.createElement('li');
      li.className = 'toc-empty';
      li.textContent = 'Chưa có chương nào.';
      ul.append(li);
    }
    for (const chuongMuc of tapMuc.cacChuong) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = chapterUrl(story.id, tapMuc.id, chuongMuc.id);
      a.textContent = `Chương ${chuongMuc.soChuong}: ${chuongMuc.tieuDe}`;
      if (tapMuc.id === tapId && chuongMuc.id === chuongId) a.setAttribute('aria-current', 'true');
      li.append(a);
      if (daDoc.has(maChuong(tapMuc.id, chuongMuc.id))) {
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
  if (tocSheet.hidden) return;
  if (e.key === 'Escape') dongToc();
  if (e.key !== 'Tab') return;

  const links = tocListEl.querySelectorAll('a[href]');
  const end = links[links.length - 1] ?? tocCloseBtn;
  const active = document.activeElement;
  if (!tocSheet.contains(active) || active === (e.shiftKey ? tocCloseBtn : end)) {
    e.preventDefault();
    (e.shiftKey ? end : tocCloseBtn).focus();
  }
});

// ---------- Chương trước / sau (chỉ khi có chương thật kề trước/sau) ----------
const flat = flattenChapters();
const viTri = flat.findIndex((x) => x.tap.id === tapId && x.chuong.id === chuongId);
const truoc = viTri > 0 ? flat[viTri - 1] : null;
const sau = viTri >= 0 && viTri < flat.length - 1 ? flat[viTri + 1] : null;

function taoNutChuong(chuongKe, nhan) {
  const a = document.createElement('a');
  a.className = 'button';
  a.href = chapterUrl(story.id, chuongKe.tap.id, chuongKe.chuong.id);
  a.textContent = `${nhan} Chương ${chuongKe.chuong.soChuong}`;
  return a;
}

function renderNav(container) {
  if (!truoc && !sau) return;
  if (truoc) container.append(taoNutChuong(truoc, '← Trước:'));
  if (sau) {
    const nut = taoNutChuong(sau, 'Sau: →');
    if (!truoc) nut.classList.add('next-only');
    container.append(nut);
  }
}
renderNav(navBottomInner);
document.querySelector('#chapter-nav-bottom').hidden = !truoc && !sau;

// ---------- Cài đặt đọc (Aa) ----------

function taoNhomTuyChon(khoa, nhan, cacGiaTri, onChon, dinhDang) {
  const group = document.createElement('div');
  group.className = 'setting-group';
  group.setAttribute('role', 'group');
  const label = document.createElement('span');
  label.id = `reader-setting-${khoa.replace(/[A-Z]/g, (chu) => `-${chu.toLowerCase()}`)}`;
  label.textContent = nhan;
  group.setAttribute('aria-labelledby', label.id);
  const row = document.createElement('div');
  row.className = 'segmented';
  for (const giaTri of cacGiaTri) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = dinhDang ? dinhDang(giaTri) : String(giaTri);
    nutCaiDat.push({ button: btn, khoa, giaTri });
    btn.addEventListener('click', () => onChon(giaTri));
    row.append(btn);
  }
  group.append(label, row);
  return group;
}

function capNhatCaiDat(patch) {
  // Chỉ sửa lựa chọn vừa bấm, kể cả khi tab này giữ bản cài đặt cũ.
  Object.assign(settings, loadSettings(settings), patch);
  saveSettings(settings);
  dongBoCaiDatDoc();
}

function chonNenDoc(theme) {
  const nenToi = theme === 'den';
  const giaoDien = nenToi ? 'dark' : 'light';
  if (document.documentElement.dataset.theme !== giaoDien) setSiteTheme(giaoDien);
  // Chế độ tối lưu ở cài đặt giao diện; giữ lại nền sáng lần trước.
  if (nenToi) {
    Object.assign(settings, loadSettings(settings));
    dongBoCaiDatDoc();
  }
  else capNhatCaiDat({ theme });
}

settingsPanel.append(
  taoNhomTuyChon('fontSize', 'Cỡ chữ', FONT_SIZES, (v) => capNhatCaiDat({ fontSize: v }), (v) => `${v}px`),
  taoNhomTuyChon('lineHeight', 'Giãn dòng', LINE_HEIGHTS, (v) => capNhatCaiDat({ lineHeight: v })),
  taoNhomTuyChon('fontFamily', 'Font chữ', FONT_FAMILIES, (v) => capNhatCaiDat({ fontFamily: v }), (v) => FONT_FAMILY_LABELS[v]),
  taoNhomTuyChon('theme', 'Nền đọc', READER_THEMES, chonNenDoc, (v) => READER_THEME_LABELS[v]),
);
const nenDocHint = document.createElement('p');
nenDocHint.className = 'reader-theme-hint';
nenDocHint.textContent = 'Trắng và Sepia dùng giao diện sáng. Đen dùng giao diện tối.';
settingsPanel.append(nenDocHint);
dongBoCaiDatDoc();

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
if (hasChapterContent) {
  const capNhatTienDo = () => {
    const chapter = bodyEl.getBoundingClientRect();
    const nav = navBottomInner.parentElement.getBoundingClientRect();
    const paneEnd = nav.height > 0 && nav.bottom > 0
      ? Math.max(0, Math.min(innerHeight, nav.top)) : innerHeight;
    const fraction = chapter.height > 0 ? (paneEnd - chapter.top) / chapter.height : 0;
    progressEl.style.width = `${Math.max(0, Math.min(1, fraction)) * 100}%`;
    return chapter.bottom <= paneEnd + 1;
  };
  capNhatTienDo();
  window.addEventListener('resize', capNhatTienDo);
  let saveTimer = null;
  let daDanhDau = false;
  let updatedAt = openedAt;
  let hasScrolled = false;
  let restoredScrollY = null;
  const luu = () => {
    saveProgress(story.id, { tap: tapId, chuong: chuongId, scrollY: window.scrollY, updatedAt });
  };
  window.addEventListener('scroll', () => {
    const ganCuoi = capNhatTienDo();
    // Cuộn khôi phục chỉ cập nhật thanh tiến độ, không tính là lượt đọc mới.
    const isRestoreScroll = restoredScrollY === window.scrollY;
    restoredScrollY = null;
    if (isRestoreScroll) return;
    hasScrolled = true;
    updatedAt = Date.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(luu, PROGRESS_SAVE_DELAY_MS);
    if (ganCuoi && !daDanhDau) {
      daDanhDau = true;
      markChapterRead(story.id, tapId, chuongId);
    }
  }, { passive: true });

  // Mở lại: tự cuộn tới vị trí đã lưu.
  const saved = getProgress(story.id);
  if (saved && saved.tap === tapId && saved.chuong === chuongId && saved.scrollY > 0) {
    const initialScrollY = window.scrollY;
    document.fonts.ready.then(() => requestAnimationFrame(() => {
      // Trong lúc chờ font, người đọc có thể đã cuộn tới chỗ khác.
      if (hasScrolled || window.scrollY !== initialScrollY) return;
      window.scrollTo({ top: saved.scrollY, left: 0, behavior: 'instant' });
      if (window.scrollY !== initialScrollY) restoredScrollY = window.scrollY;
      capNhatTienDo();
    }));
  }
  window.addEventListener('pagehide', () => {
    clearTimeout(saveTimer);
    const current = getProgress(story.id);
    // Một tab chưa cuộn không được đẩy lùi chương đã lưu.
    if (!hasScrolled && current &&
        flat.findIndex(({ tap, chuong }) => tap.id === current.tap && chuong.id === current.chuong) > viTri) return;
    luu();
  });
}
