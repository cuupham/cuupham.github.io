// Bìa truyện — component dùng chung cho trang danh sách (stories.js)
// và trang chi tiết (story.js). Một chỗ duy nhất render bìa:
// div.story-cover (gradient + chữ cái fallback) bọc <img> bìa thật;
// ảnh lỗi thì gỡ <img> để lộ fallback, không bao giờ hiện ảnh vỡ.
export function taoBiaTruyen(truyen, { chiTiet = false } = {}) {
  const cover = document.createElement('div');
  cover.className = 'story-cover';
  cover.classList.add(`story-cover--${truyen.id}`);
  if (chiTiet) {
    cover.classList.add('story-cover--lon');
  }
  cover.setAttribute('aria-hidden', 'true');
  cover.textContent = truyen.tieuDe.charAt(0);

  if (truyen.bia) {
    const image = document.createElement('img');
    image.className = 'story-cover-img';
    image.alt = 'Bìa truyện ' + truyen.tieuDe;
    image.loading = chiTiet ? 'eager' : 'lazy';
    image.addEventListener('error', () => image.remove());
    image.src = truyen.bia;
    cover.append(image);
  }

  return cover;
}
