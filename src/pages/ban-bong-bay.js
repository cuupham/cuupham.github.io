import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:ban-bong-bay:best';
const ROUND_MS = 60000;
const MAX_LIVES = 3;
const BALLOON_POINTS = 10;
const BURST_MS = 220;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const COLORS = ['#ff6888', '#49d8ca', '#ffca59', '#bb9cff', '#6cb6ff'];
const ARROWS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const board = document.querySelector('#board');
const { ctx, width, height } = setupHiDpiCanvas(board);
const game = document.querySelector('.ban-bong-bay-game');
const deck = document.querySelector('.balloon-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const roundStatus = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const timeOutput = document.querySelector('#time');
const livesOutput = document.querySelector('#lives');
const bestOutput = document.querySelector('#best');

let targets = [];
let bursts = [];
let score = 0;
let lives = MAX_LIVES;
let best = loadBest();
let playing = false;
let deadline;
let lastFrame;
let nextSpawn;
let frameId;
let pointer;
let keyboardAim;
let audio;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest() {
  const saved = loadBest();
  best = Math.max(best, saved, score);
  if (best > saved) {
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
  }
}

function updateHud() {
  scoreOutput.value = String(score);
  livesOutput.value = String(lives);
  bestOutput.value = String(best);
}

function openAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(from, to, duration) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
  const end = start + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.setValueAtTime(.06, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function random(min, max) {
  return min + Math.random() * (max - min);
}

function spawnTarget(bomb) {
  const radiusX = bomb ? 23 : random(23, 29);
  const radiusY = bomb ? radiusX : radiusX * 1.19;
  const sway = random(7, 20);
  const margin = radiusX + sway + 2;
  const originX = random(margin, width - margin);
  targets.push({
    bomb, radiusX, radiusY, sway, originX,
    x: originX,
    y: height + radiusY,
    speed: random(82, 128),
    phase: random(0, Math.PI * 2),
    color: bomb ? '#ff9b6c' : COLORS[Math.floor(random(0, COLORS.length))],
  });
}

function ellipse(x, y, radiusX, radiusY, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawTarget({ bomb, x, y, radiusX, radiusY, color }) {
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (bomb) {
    ctx.strokeStyle = '#ffbe73';
    ctx.moveTo(x + 4, y - radiusY + 4);
    ctx.quadraticCurveTo(x + 8, y - radiusY - 15, x + 19, y - radiusY - 11);
    ctx.stroke();
    ellipse(x + 20, y - radiusY - 11, 4, 4, '#ffbe73');
    ellipse(x, y, radiusX, radiusY, '#121320');
    ctx.strokeStyle = '#d4ddf6';
    ctx.stroke();
    ellipse(x - 8, y - 9, 5, 4, '#59617a');
  } else {
    ctx.strokeStyle = '#e9edff';
    ctx.moveTo(x, y + radiusY);
    ctx.quadraticCurveTo(x - 9, y + radiusY + 13, x + 3, y + radiusY + 27);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + radiusY - 2);
    ctx.lineTo(x - 5, y + radiusY + 6);
    ctx.lineTo(x + 5, y + radiusY + 6);
    ctx.fill();
    ellipse(x, y, radiusX, radiusY, color);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1a2345';
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#fff9eb';
    ctx.stroke();
    ellipse(x - radiusX * .32, y - radiusY * .4, radiusX * .21, radiusY * .19, '#fff9ebaa');
  }
}

function draw(now) {
  ctx.clearRect(0, 0, width, height);
  for (const target of targets) drawTarget(target);
  for (const { x, y, color, bomb, until } of bursts) {
    const remaining = Math.max(0, (until - now) / BURST_MS);
    const staticCue = reducedMotion.matches;
    const radius = staticCue ? 21 : 14 + 27 * (1 - remaining);
    ctx.save();
    ctx.globalAlpha = staticCue ? 1 : Math.min(1, remaining * 2);
    ctx.beginPath();
    if (bomb) {
      // A broken angular mark reads differently even without the color.
      ctx.moveTo(x - radius, y - radius * .45);
      ctx.lineTo(x - radius * .56, y - radius);
      ctx.lineTo(x - radius * .2, y - radius * .62);
      ctx.moveTo(x + radius * .2, y + radius * .62);
      ctx.lineTo(x + radius * .56, y + radius);
      ctx.lineTo(x + radius, y + radius * .45);
    } else {
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();

    const label = bomb ? '−1 mạng' : `+${BALLOON_POINTS}`;
    const inset = bomb ? 63 : 31;
    const labelX = Math.max(inset, Math.min(width - inset, x));
    const labelY = Math.max(22, Math.min(height - 22, y - 27));
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#19263d';
    ctx.fillStyle = '#fff9eb';
    ctx.strokeText(label, labelX, labelY);
    ctx.fillText(label, labelX, labelY);
    ctx.restore();
  }
  if (keyboardAim) {
    const { x, y } = keyboardAim;
    ctx.beginPath();
    ctx.moveTo(x - 11, y);
    ctx.lineTo(x + 11, y);
    ctx.moveTo(x, y - 11);
    ctx.lineTo(x, y + 11);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#19263d';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }
}

function checkClock(now) {
  const remaining = Math.max(0, deadline - now);
  const label = `${Math.ceil(remaining / 1000)} giây`;
  if (timeOutput.value !== label) timeOutput.value = label;
  if (remaining === 0) finishRound(true);
  return remaining > 0;
}

function animate() {
  const now = performance.now();
  if (!checkClock(now)) return;
  const progress = 1 - (deadline - now) / ROUND_MS;
  const elapsed = Math.min((now - lastFrame) / 1000, .05);
  lastFrame = now;

  for (const target of targets) {
    target.y -= target.speed * (1 + progress) * elapsed;
    target.x = target.originX + target.sway * Math.sin(now / 570 + target.phase);
  }
  targets = targets.filter(target => target.y + target.radiusY + 27 > 0);
  bursts = bursts.filter(burst => burst.until > now);
  if (now >= nextSpawn) {
    spawnTarget(Math.random() < .2);
    nextSpawn = now + 560 - progress * 355;
  }

  draw(now);
  frameId = requestAnimationFrame(animate);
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

function startRound() {
  if (playing) return;
  openAudio();
  targets = [];
  bursts = [];
  keyboardAim = undefined;
  score = 0;
  lives = MAX_LIVES;
  updateBest();
  updateHud();
  timeOutput.value = '60 giây';

  playing = true;
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  board.tabIndex = 0;
  board.focus({ preventScroll: true });
  roundStatus.textContent = 'Bắn bóng bay và tránh bom!';
  showPlayDeck();

  lastFrame = performance.now();
  deadline = lastFrame + ROUND_MS;
  nextSpawn = lastFrame + 560;
  spawnTarget(false);
  draw(lastFrame);
  frameId = requestAnimationFrame(animate);
}

function finishRound(timedOut) {
  playing = false;
  cancelAnimationFrame(frameId);
  if (bursts.length) {
    bursts = [];
    draw(performance.now());
  }
  if (timedOut) beep(460, 145, .43);

  playArea.dataset.phase = 'finished';
  board.tabIndex = -1;
  status.textContent = timedOut ? 'Hết giờ!' : 'Bạn đã hết mạng!';
  summary.textContent = `Bạn ghi được ${score} điểm.`;
  roundStatus.textContent = `${status.textContent} ${summary.textContent}`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  restartButton.focus({ preventScroll: true });
}

function boardPoint({ clientX, clientY }) {
  const bounds = board.getBoundingClientRect();
  return {
    x: (clientX - bounds.left) * width / bounds.width,
    y: (clientY - bounds.top) * height / bounds.height,
  };
}

function shoot({ x, y }) {
  if (!playing) return;
  const now = performance.now();
  if (!checkClock(now) || x < 0 || x > width || y < 0 || y > height) return;

  const index = targets.findLastIndex(target =>
    Math.hypot((x - target.x) / target.radiusX, (y - target.y) / target.radiusY) <= 1
  );
  if (index === -1) return;

  const [target] = targets.splice(index, 1);
  bursts.push({ x: target.x, y: target.y, color: target.color, bomb: target.bomb, until: now + BURST_MS });
  openAudio();
  if (target.bomb) {
    lives -= 1;
    beep(220, 92, .26);
    roundStatus.textContent = `Trúng bom · Còn ${lives} mạng.`;
  } else {
    score += BALLOON_POINTS;
    updateBest();
    beep(620, 1050, .13);
    roundStatus.textContent = `Trúng bóng · +${BALLOON_POINTS} điểm.`;
  }

  updateHud();
  draw(now);
  if (lives === 0) finishRound(false);
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
document.addEventListener('fullscreenchange', () => {
  if (playing) requestAnimationFrame(showPlayDeck);
});

function trackPointer(event) {
  if (event.pointerType === 'touch') return;
  pointer = { clientX: event.clientX, clientY: event.clientY };
  keyboardAim = undefined;
}

board.addEventListener('pointerenter', trackPointer);
board.addEventListener('pointermove', trackPointer);
board.addEventListener('pointerleave', () => { pointer = undefined; });
board.addEventListener('click', event => {
  if (!playing) return;
  board.focus({ preventScroll: true });
  keyboardAim = undefined;
  shoot(boardPoint(event));
});
board.addEventListener('keydown', event => {
  if (!playing) return;
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) {
      const aim = keyboardAim ?? (pointer && boardPoint(pointer));
      if (aim) shoot(aim);
    }
  } else if (Object.hasOwn(ARROWS, event.key)) {
    event.preventDefault();
    const [dx, dy] = ARROWS[event.key];
    const { x, y } = keyboardAim ?? { x: width / 2, y: height / 2 };
    keyboardAim = {
      x: Math.max(0, Math.min(width, x + dx * 12)),
      y: Math.max(0, Math.min(height, y + dy * 12)),
    };
  }
});

updateHud();
