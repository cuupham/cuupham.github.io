import { mountLisa, watchLocalLisa } from '../features/welcome/gift/lisa-player.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const panel = document.querySelector('.rig-panel');
const canvas = panel.querySelector('canvas');
const poster = panel.querySelector('img');
const button = panel.querySelector('button');
const status = panel.querySelector('[role="status"]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const idlePoster = poster.src;
let visit;
let player;
let active = false;

function showPoster(message) {
  canvas.hidden = true;
  poster.hidden = false;
  status.textContent = message;
}

async function mount() {
  visit?.abort();
  player = undefined;
  if (reducedMotion.matches) {
    showPoster('Chế độ giảm chuyển động');
    return;
  }
  visit = new AbortController();
  const { signal } = visit;
  showPoster('Đang tải hoạt ảnh…');
  try {
    const ready = await mountLisa(canvas, signal);
    if (signal.aborted) return;
    player = ready;
    player.active.value = active;
    poster.hidden = true;
    status.textContent = '';
  } catch {
    if (!signal.aborted) showPoster('Đang dùng ảnh tĩnh');
  }
}

button.disabled = false;
button.addEventListener('click', () => {
  active = !active;
  button.setAttribute('aria-pressed', String(active));
  poster.src = active ? poster.dataset.actionSrc : idlePoster;
  if (player) player.active.value = active;
});
reducedMotion.addEventListener('change', mount);
mount();
watchLocalLisa();
