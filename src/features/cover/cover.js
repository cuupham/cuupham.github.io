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
  const fallback = document.createElement('span');
  fallback.setAttribute('aria-hidden', 'true');
  fallback.textContent = truyen.tieuDe.charAt(0);
  cover.append(fallback);

  if (truyen.bia) {
    const image = document.createElement('img');
    image.className = 'story-cover-img';
    image.alt = 'Bìa truyện ' + truyen.tieuDe;
    image.loading = chiTiet ? 'eager' : 'lazy';
    image.decoding = 'async';
    image.width = truyen.biaMeta?.width || 1024;
    image.height = truyen.biaMeta?.height || 1536;
    if (truyen.biaMeta?.variants) {
      // Bound discovery/detail downloads independently of screen density.
      // Full cover remains the fallback and the crawler/OG source.
      const variants = truyen.biaMeta.variants.filter(v => v.width <= (chiTiet ? 512 : 256));
      if (chiTiet && !variants.some(v => v.width === 512)) variants.push({path: truyen.bia, width: image.width});
      image.srcset = variants.map(v => `/${v.path} ${v.width}w`).join(', ');
      image.sizes = chiTiet ? 'min(18rem, 100vw - 2rem)' : '(max-width: 767px) 112px, 160px';
    }
    image.addEventListener('error', () => {
      image.hidden = true;
      fallback.removeAttribute('aria-hidden');
      fallback.setAttribute('role', 'img');
      fallback.setAttribute('aria-label', image.alt);
    });
    image.src = `/${truyen.bia}`;
    cover.append(image);
  }

  return cover;
}
