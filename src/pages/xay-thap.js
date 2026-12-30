import { bestKey, readStorageText, writeStorageText } from '../features/shared/game-common.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const WIDTH = 360;
const HEIGHT = 400;
const FLOOR = 376;
const BLOCK_HEIGHT = 22;
const DROP_GAP = 48;
const SIDE_MARGIN = 18;
const COLLAPSE_SECONDS = 0.65;
const BEST_KEY = bestKey('xay-thap');
const BASE = { x: 130, width: 100 };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const game = document.querySelector('.xay-thap-game');
const siteHeader = document.querySelector('.site-header');
const deck = game.querySelector('.tower-deck');
const feedback = game.querySelector('#tower-feedback');
const board = game.querySelector('#board');
const context = board.getContext('2d');
const score = game.querySelector('#score');
const bestScore = game.querySelector('#best-score');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const startButton = game.querySelector('#start');

let state = 'idle';
let tower = [BASE];
let block;
let direction;
let dropDistance;
let camera = 0;
let collapseTime = 0;
let flashUntil = 0;
let offcut;
let lastFrame;
let audio;
let best = 0;

try {
  best = Math.max(0, parseInt(readStorageText(BEST_KEY), 10) || 0);
} catch {
  // Kỷ lục vẫn được giữ trong phiên chơi.
}
bestScore.value = best;

const dpr = Math.min(window.devicePixelRatio || 1, 2);
board.width = WIDTH * dpr;
board.height = HEIGHT * dpr;
context.setTransform(board.width / WIDTH, 0, 0, board.height / HEIGHT, 0, 0);

function unlockAudio() {
  try {
    const AudioContext = getAudioContextConstructor();
    if (!AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {
    // Vẫn chơi được khi trình duyệt không phát âm thanh.
  }
}

function beep(frequency, duration) {
  if (audio?.state !== 'running') return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function spawnBlock() {
  const { width } = tower.at(-1);
  direction = tower.length % 2 === 1 ? 1 : -1;
  block = { x: direction === 1 ? SIDE_MARGIN : WIDTH - SIDE_MARGIN - width, width };
  dropDistance = 0;
  state = 'swinging';
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function start() {
  unlockAudio();
  tower = [BASE];
  camera = 0;
  flashUntil = 0;
  offcut = undefined;
  score.value = 0;
  overlay.hidden = true;
  feedback.textContent = 'Canh theo khung nét đứt.';
  game.focus({ preventScroll: true });
  showPlayDeck();
  spawnBlock();
  lastFrame = performance.now();
  render(lastFrame);
  requestAnimationFrame(frame);
}

function drop() {
  if (state !== 'swinging') return;
  unlockAudio();
  beep(600, 0.08);
  state = 'dropping';
}

function land(now) {
  const top = tower.at(-1);
  const left = Math.max(top.x, block.x);
  const right = Math.min(top.x + top.width, block.x + block.width);
  if (right <= left) {
    state = 'collapsing';
    collapseTime = 0;
    beep(150, 0.23);
    return;
  }

  const perfect = Math.abs(top.x - block.x) <= Math.min(3, block.width * 0.1);
  if (!perfect) {
    const x = block.x < left ? block.x : right;
    offcut = { x, width: block.width - (right - left), level: tower.length, born: now };
  }
  tower.push(perfect ? top : { x: left, width: right - left });
  flashUntil = perfect ? now + 220 : 0;
  const height = tower.length - 1;
  score.value = height;
  feedback.textContent = perfect ? 'Khớp chuẩn · +1 tầng.' : 'Phần nhô đã cắt · +1 tầng.';
  if (height > best) {
    best = height;
    bestScore.value = best;
    try {
      writeStorageText(BEST_KEY, String(best));
    } catch {
      // Kỷ lục vẫn được giữ trong phiên chơi.
    }
  }
  spawnBlock();
}

function finish() {
  state = 'over';
  feedback.textContent = 'Ván đã kết thúc.';
  status.textContent = `Tháp đổ! Bạn đã xếp được ${tower.length - 1} khối.`;
  startButton.textContent = 'Chơi lại';
  overlay.hidden = false;
  if (document.activeElement === game) startButton.focus({ preventScroll: true });
}

function blockY(level) {
  return FLOOR - (level + 1) * BLOCK_HEIGHT + camera;
}

function drawBlock({ x, width }, y, level, lit = false) {
  const hue = (176 + level * 9) % 360;
  context.fillStyle = `hsl(${hue} 65% ${lit ? 78 : 51}%)`;
  context.fillRect(x, y, width, BLOCK_HEIGHT - 1);
  context.fillStyle = 'rgb(255 255 255 / .25)';
  context.fillRect(x, y, width, 3);
  context.fillStyle = 'rgb(0 0 0 / .2)';
  context.fillRect(x, y + BLOCK_HEIGHT - 4, width, 3);
}

function render(now) {
  context.clearRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = '#294462';
  context.fillRect(SIDE_MARGIN, FLOOR + camera, WIDTH - 2 * SIDE_MARGIN, 2);

  if (state === 'over') return;
  const collapsing = state === 'collapsing';
  const progress = collapseTime / COLLAPSE_SECONDS;
  const firstLevel = Math.max(0, Math.floor((FLOOR + camera - HEIGHT) / BLOCK_HEIGHT));

  for (let level = firstLevel; level < tower.length; level += 1) {
    const piece = tower[level];
    const y = blockY(level);
    const lit = level === tower.length - 1 && now < flashUntil;
    if (collapsing) {
      const drift = reducedMotion.matches ? 0 : (level % 2 === 0 ? -1 : 1);
      context.save();
      context.translate(piece.x + piece.width / 2 + drift * progress * 54, y + progress ** 2 * HEIGHT);
      context.rotate(drift * progress * (0.35 + (level % 3) * 0.24));
      drawBlock({ x: -piece.width / 2, width: piece.width }, 0, level);
      context.restore();
    } else {
      drawBlock(piece, y, level, lit);
    }
  }

  if (offcut) {
    const age = (now - offcut.born) / 1000;
    const y = blockY(offcut.level) + 640 * age ** 2;
    if (y < HEIGHT) drawBlock(offcut, y, offcut.level);
    else offcut = undefined;
  }

  if (!block) return;
  const landingY = blockY(tower.length);
  if (state === 'swinging') {
    const top = tower.at(-1);
    context.lineWidth = 2;
    context.strokeStyle = '#d2fff1';
    context.setLineDash([5, 4]);
    context.strokeRect(top.x, landingY, top.width, BLOCK_HEIGHT - 1);
    context.setLineDash([]);
    context.lineWidth = 1;
  }
  const collapseDrop = collapsing ? progress ** 2 * HEIGHT : 0;
  drawBlock(block, landingY - DROP_GAP + dropDistance + collapseDrop, tower.length);
}

function frame(now) {
  const dt = Math.max(0, Math.min((now - lastFrame) / 1000, 0.05));
  lastFrame = now;

  if (state === 'swinging') {
    const height = tower.length - 1;
    const speed = Math.min(145 + height * 15, 410);
    const rightEdge = WIDTH - SIDE_MARGIN - block.width;
    block.x += speed * direction * dt;
    if (block.x < SIDE_MARGIN || block.x > rightEdge) {
      direction *= -1;
      const edge = Math.min(rightEdge, Math.max(SIDE_MARGIN, block.x));
      block.x = 2 * edge - block.x;
    }
  } else if (state === 'dropping') {
    dropDistance = Math.min(DROP_GAP, dropDistance + 340 * dt);
    if (dropDistance === DROP_GAP) land(now);
  } else if (state === 'collapsing') {
    collapseTime += dt;
    if (collapseTime >= COLLAPSE_SECONDS) finish();
  }

  if (state !== 'collapsing' && state !== 'over') {
    // Giữ đỉnh tháp trong khung khi các tầng bên dưới trượt khỏi màn hình.
    const target = Math.max(0, 206 - (FLOOR - tower.length * BLOCK_HEIGHT));
    camera = Math.min(target, camera + 180 * dt);
  }

  render(now);
  if (state !== 'over') requestAnimationFrame(frame);
}

startButton.addEventListener('click', start);
board.addEventListener('click', drop);
document.addEventListener('fullscreenchange', () => {
  if (state !== 'idle') requestAnimationFrame(showPlayDeck);
});
window.addEventListener('keydown', event => {
  if (event.code !== 'Space' || (state !== 'swinging' && state !== 'dropping')) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target.closest('button, a, input, textarea, select, [contenteditable]')) return;
  event.preventDefault();
  if (!event.repeat) drop();
});

render(0);
