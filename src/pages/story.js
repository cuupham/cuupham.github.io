import { restoreLibraryReturn } from '../features/catalog/return-link.js';
import { STORY_HEADER_SIZES, createStoryArtwork } from '../features/novel/artwork.js';
import { STORIES, TRANG_THAI_LABEL } from '../../data/stories.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js?v=20261209-story-theme-restore';
import { initReveal } from '../features/reveal/reveal.js';
import { createStoryCover } from '../features/cover/cover.js';
import { genreToneClass } from '../features/catalog/genre-tone.js';
import { getResume, clearProgress, getReadChapters, maChuong } from '../features/novel/progress.js';
import { loadStoryInfo, getStoryVolumes, findVolume, storyUrl, charactersUrl, chapterUrl, storySearchParams, formatVolumeLabel, formatChapterLabel } from '../features/novel/story-data.js';

initThemeToggle({ restoreOnHistory: true });
initReveal();

const params = storySearchParams('/story.html');
const staticStoryId = document.body.dataset.storyId;
const storyId = staticStoryId || params.get('id') || '';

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
  restoreLibraryReturn(contentEl.querySelector('.back-link[href="/truyen/"]'));
  if (story.anhDauTrang) {
    const header = createStoryArtwork(story.anhDauTrang, { visible: true, lcp: true, sizes: STORY_HEADER_SIZES });
    document.querySelector('#story-content').prepend(header);
  }
  document.querySelector('#story-hero').prepend(createStoryCover(story, { chiTiet: true }));
  const genreEl = document.querySelector('#story-genre');
  genreEl.textContent = story.theLoai;
  genreEl.classList.add(genreToneClass(story.theLoai));

  document.title = `${story.tieuDe} — Tobirift`;
  if (!staticStoryId) {
    // Generated story pages supply crawler metadata. Legacy query URLs keep working
    // and declare their corresponding static page as canonical.
    const ogURL = document.querySelector('meta[property="og:url"]');
    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = new URL(storyUrl(story.id), ogURL.content).href;
    document.head.append(canonical);

    const metadata = {
      'og:url': canonical.href,
      'og:title': document.title,
      'og:description': story.tomTat,
    };
    // Text-only serials have no artwork metadata. Remove template defaults too.
    for (const property of ['og:image', 'og:image:width', 'og:image:height']) {
      document.querySelector(`meta[property="${property}"]`)?.remove();
    }
    if (story.bia) {
      metadata['og:image'] = new URL(story.bia, canonical.href).href;
      if (story.biaMeta?.width) metadata['og:image:width'] = story.biaMeta.width;
      if (story.biaMeta?.height) metadata['og:image:height'] = story.biaMeta.height;
    }
    for (const [property, content] of Object.entries(metadata)) {
      let meta = document.querySelector(`meta[property="${property}"]`);
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('property', property);
        document.head.append(meta);
      }
      meta.content = content;
    }
    document.querySelector('meta[name="description"]').content = story.tomTat;
  }
  titleEl.textContent = story.tieuDe;
  statusEl.textContent = TRANG_THAI_LABEL[story.trangThai] || story.trangThai;
  statusEl.classList.add(`badge-${story.trangThai}`);

  const tomTat = document.createElement('p');
  tomTat.textContent = story.tomTat;
  introEl.append(tomTat);

  charactersLink.href = charactersUrl(story.id);

  // Danh sách tập từ info.js (chỉ tập có thật trong data).
  const thongTinTruyen = await loadStoryInfo(story.id);
  if (!thongTinTruyen) {
    const item = document.createElement('li');
    item.className = 'empty-note';
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    message.textContent = 'Không tải được mục lục. Vui lòng thử lại.';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'button';
    retry.textContent = 'Thử lại';
    retry.addEventListener('click', () => location.reload());
    item.append(message, retry);
    tapListEl.append(item);
  } else {
    const cacTap = getStoryVolumes(thongTinTruyen);
    const readChapters = new Set(getReadChapters(story.id));
    const tapDau = cacTap.find((tap) => tap.cacChuong.length > 0);
    const docDau = document.querySelector('#link-doc-dau');
    if (tapDau) {
      docDau.href = chapterUrl(story.id, tapDau.id, tapDau.cacChuong[0].id);
      docDau.hidden = false;
    }

    // Banner "Đọc tiếp" nếu chương đã lưu vẫn còn trong truyện.
    const resume = getResume(story.id);
    if (resume && findVolume(thongTinTruyen, resume.tap)?.cacChuong.some(chuong => chuong.id === resume.chuong)) {
      const tapLabel = formatVolumeLabel(resume.tap);
      const chuongLabel = formatChapterLabel(resume.chuong);
      resumeEl.querySelector('#resume-text').textContent =
        `Bạn đang đọc dở ${tapLabel} — ${chuongLabel}.`;
      const tiepLink = resumeEl.querySelector('#resume-tiep');
      tiepLink.href = chapterUrl(story.id, resume.tap, resume.chuong);
      tiepLink.textContent = `Đọc tiếp ${tapLabel} — ${chuongLabel}`;
      resumeEl.querySelector('#resume-dau').addEventListener('click', () => {
        clearProgress(story.id);
        location.assign(docDau.href);
      });
      resumeEl.hidden = false;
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
        link.href = chapterUrl(story.id, tap.id, chuong.id);
        const number = document.createElement('span');
        number.className = 'chapter-number';
        number.textContent = `Chương ${chuong.soChuong}`;
        const title = document.createElement('span');
        title.className = 'chapter-title';
        title.textContent = chuong.tieuDe;
        link.append(number, title);
        chuongLi.append(link);
        if (readChapters.has(maChuong(tap.id, chuong.id))) {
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
}
