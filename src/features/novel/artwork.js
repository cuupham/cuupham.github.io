// Runtime metadata SSOT: STORIES.anhDauTrang / CHUONG.minhHoa.
// Reserve the same aspect ratio before loading, after errors, and before resume.
export function taoMinhHoa(art, { visible = false, lcp = false, sizes = '(max-width: 720px) 100vw, 680px' } = {}) {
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
    img.srcset = [...art.variants, {path: art.path, width: art.width}].map(v => `/${v.path} ${v.width}w`).join(', ');
    img.sizes = sizes;
  }
  img.addEventListener('error', () => {
    img.hidden = true;
    fallback.hidden = false;
    fallback.setAttribute('role', 'img');
    fallback.setAttribute('aria-label', art.alt);
  });
  frame.append(fallback, img);
  img.src = `/${art.path}`;
  return frame;
}
