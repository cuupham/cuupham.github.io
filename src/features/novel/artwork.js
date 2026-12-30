// Match the width of the .shell containing story headers in base.css.
export const STORY_HEADER_SIZES = 'min(86rem, calc(100vw - 2 * clamp(1rem, 4vw, 2rem)))';

export function artworkSrcset(art) {
  return [...(art.variants ?? []), art].map(({ path, width }) => `${path} ${width}w`).join(', ');
}

// Runtime metadata SSOT: STORIES.anhDauTrang / CHUONG.minhHoa.
// Reserve the same aspect ratio before loading, after errors, and before resume.
export function createStoryArtwork(art, { visible = false, lcp = false, sizes = '(max-width: 720px) 100vw, 1300px' } = {}) {
  const frame = document.createElement('figure');
  frame.className = 'novel-artwork';
  frame.style.aspectRatio = `${art.width} / ${art.height}`;
  const fallback = document.createElement('span');
  fallback.className = 'novel-artwork-fallback';
  fallback.textContent = art.alt;
  fallback.hidden = true;
  const img = document.createElement('img');
  img.alt = art.alt;
  img.width = art.width;
  img.height = art.height;
  img.loading = visible ? 'eager' : 'lazy';
  img.decoding = 'async';
  if (lcp) img.fetchPriority = 'high';
  if (art.variants?.length) {
    img.srcset = artworkSrcset(art);
    img.sizes = sizes;
  }
  img.addEventListener('error', () => {
    img.hidden = true;
    fallback.hidden = false;
    fallback.setAttribute('role', 'img');
    fallback.setAttribute('aria-label', art.alt);
  });
  frame.append(fallback, img);
  img.src = art.path;
  return frame;
}
