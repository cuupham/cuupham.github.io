import { taoMinhHoa } from '../features/novel/artwork.js';
import { STORIES, TRANG_THAI_LABEL } from '../../data/stories.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { taoBiaTruyen } from '../features/cover/cover.js';
import { getResume, clearProgress, isChapterRead } from '../features/novel/progress.js';
import { loadStoryInfo, layCacTap, urlNhanVat, urlDocChuong, nhanTap, nhanChuong } from '../features/novel/story-data.js';

initThemeToggle();
initReveal();

const params = new URLSearchParams(location.search);
const storyId = params.get('id') || document.body.dataset.storyId || '';

const titleEl = document.querySelector('#story-title');
const statusEl = document.querySelector('#story-status');
const introEl = document.querySelector('#story-intro');
const tapListEl = document.querySelector('#tap-list');
const notFoundEl = document.querySelector('#story-not-found');
const contentEl = document.querySelector('#story-content');
const resumeEl = document.querySelector('#resume-banner');
const charactersLink = document.querySelector('#link-nhan-vat');

const story = STORIES.find((s) => s.id === storyId);

if (!story) {
  contentEl.hidden = true;
  notFoundEl.hidden = false;
  document.title = 'Không tìm thấy truyện — Tobirift';
} else {
  if (story.anhDauTrang) {
    const header = taoMinhHoa(story.anhDauTrang, { visible: true, lcp: true, sizes: '(max-width: 1100px) 100vw, 1040px' });
    document.querySelector('#story-content').prepend(header);
  }
  document.querySelector('#story-hero').prepend(taoBiaTruyen(story, { chiTiet: true }));
  document.querySelector('#story-genre').textContent = story.theLoai;

  document.title = `${story.tieuDe} — Tobirift`;
  titleEl.textContent = story.tieuDe;
  statusEl.textContent = TRANG_THAI_LABEL[story.trangThai] || story.trangThai;
  statusEl.classList.add(`badge-${story.trangThai}`);

  const tomTat = document.createElement('p');
  tomTat.textContent = story.tomTat;
  introEl.append(tomTat);

  charactersLink.href = urlNhanVat(story.id);

  // Banner "Đọc tiếp" nếu đã từng đọc truyện này.
  const resume = getResume(story.id);
  if (resume) {
    const tapLabel = nhanTap(resume.tap);
    const chuongLabel = nhanChuong(resume.chuong);
    resumeEl.querySelector('#resume-text').textContent =
      `Bạn đang đọc dở ${tapLabel} — ${chuongLabel}.`;
    const tiepLink = resumeEl.querySelector('#resume-tiep');
    tiepLink.href = urlDocChuong(story.id, resume.tap, resume.chuong);
    tiepLink.textContent = `Đọc tiếp ${tapLabel} — ${chuongLabel}`;
    resumeEl.querySelector('#resume-dau').addEventListener('click', () => {
      clearProgress(story.id);
      resumeEl.hidden = true;
    });
    resumeEl.hidden = false;
  }

  // Danh sách tập từ info.js (chỉ tập có thật trong data).
  const thongTinTruyen = await loadStoryInfo(story.id);
  const cacTap = layCacTap(thongTinTruyen);

  const tapDau = cacTap.find((tap) => tap.cacChuong.length > 0);
  if (tapDau) {
    const docDau = document.querySelector('#link-doc-dau');
    docDau.href = urlDocChuong(story.id, tapDau.id, tapDau.cacChuong[0].id);
    docDau.hidden = false;
  }

  // Chỉ hiện dòng "chờ chủ site điền" khi truyện thật sự chưa có chương nào.
  const tongChuong = cacTap.reduce((sum, tap) => sum + tap.cacChuong.length, 0);
  if (tongChuong === 0) {
    const choDien = document.createElement('p');
    choDien.className = 'cho-dien';
    choDien.textContent = 'Nội dung chương đang chờ chủ site điền.';
    introEl.append(choDien);
  }

  if (cacTap.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-note';
    const p = document.createElement('p');
    p.textContent = 'Chưa có tập nào — chờ chủ site điền nội dung thật.';
    li.append(p);
    tapListEl.append(li);
  }

  for (const tap of cacTap) {
    const li = document.createElement('li');
    const details = document.createElement('details');
    details.className = 'tap';
    details.open = true;

    const summary = document.createElement('summary');
    summary.textContent = tap.tenTap;
    const badge = document.createElement('span');
    badge.className = `badge badge-${tap.trangThai}`;
    badge.textContent = TRANG_THAI_LABEL[tap.trangThai] || tap.trangThai;
    summary.append(badge);

    const chapterList = document.createElement('ul');
    chapterList.className = 'chapter-list';

    if (tap.cacChuong.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.className = 'chapter-empty';
      emptyLi.textContent = 'Chưa có chương nào — chờ chủ site điền nội dung thật.';
      chapterList.append(emptyLi);
    }

    for (const chuong of tap.cacChuong) {
      const chuongLi = document.createElement('li');
      const link = document.createElement('a');
      link.href = urlDocChuong(story.id, tap.id, chuong.id);
      const number = document.createElement('span');
      number.className = 'chapter-number';
      number.textContent = `Chương ${chuong.soChuong}`;
      const title = document.createElement('span');
      title.className = 'chapter-title';
      title.textContent = chuong.tieuDe;
      link.append(number, title);
      chuongLi.append(link);
      if (isChapterRead(story.id, tap.id, chuong.id)) {
        const mark = document.createElement('span');
        mark.className = 'da-doc';
        mark.textContent = '✓ Đã đọc';
        link.append(mark);
      }
      chapterList.append(chuongLi);
    }

    details.append(summary, chapterList);
    li.append(details);
    tapListEl.append(li);
  }
}
