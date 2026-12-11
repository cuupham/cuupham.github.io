import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:ban-cung:best';
const SHOT_COUNT = 10;
const SPEED_STEP = 17;
const TARGET_Y = 145;
const TARGET_RINGS = [
  { radius: 44, points: 30, color: '#a23e42', label: 'Trúng vòng ngoài' },
  { radius: 28, points: 60, color: '#d3856b', label: 'Trúng vòng trong' },
  { radius: 13, points: 100, color: '#ffe19b', label: 'Trúng tâm bia' },
];

const playArea = document.querySelector('#play-area');
const canvas = document.querySelector('#range');
const game = playArea.closest('.ban-cung-game');
const siteHeader = document.querySelector('.site-header');
const hud = game.querySelector('.ban-cung-hud');
const toolbarRestart = game.querySelector('[data-game-restart]');
// Cached legacy CSS never opts into the new deliberate refit.
const deck = getComputedStyle(game).getPropertyValue('--ban-cung-deck').trim() === 'ready';
const context = canvas.getContext('2d');
const { width, height } = canvas;
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const status = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const shotsOutput = document.querySelector('#shots-left');
const bestOutput = document.querySelector('#best');

const BOW_X = width / 2;
const BOW_Y = height - 47;
const TRACK_LEFT = 54;
const TRACK_LENGTH = width - TRACK_LEFT * 2;
const background = context.createLinearGradient(0, 0, 0, height);
background.addColorStop(0, '#102d32');
background.addColorStop(.48, '#30565b');
background.addColorStop(1, '#15383b');

let round;
let best = loadBest();
let audio;

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0 && saved <= SHOT_COUNT * 100) return saved;
  } catch {}
  return 0;
}

function saveBest() {
  const saved = loadBest();
  best = Math.max(best, saved, round.score);
  if (best <= saved) return;
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}
}

function unlockAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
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
  gain.gain.setValueAtTime(.065, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function isPlaying() {
  return playArea.dataset.phase === 'playing';
}

function updateHud() {
  scoreOutput.value = round?.score ?? 0;
  shotsOutput.value = round?.shotsLeft ?? SHOT_COUNT;
  bestOutput.value = best;
}

function revealRange(control) {
  const fullscreen = document.fullscreenElement === game;
  const viewport = window.visualViewport;
  const offset = viewport?.offsetTop ?? 0;
  const top = Math.max(offset, fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom);
  const bottom = offset + (viewport?.height ?? window.innerHeight);
  const available = bottom - top;
  if (available <= 0) return;
  const bounds = control.getBoundingClientRect();
  const scroller = fullscreen ? game : window;
  let first = bounds.top;
  let last = bounds.bottom;
  if (control === canvas) {
    const hudBounds = hud.getBoundingClientRect();
    const deckTop = Math.min(first, hudBounds.top);
    const deckBottom = Math.max(last, hudBounds.bottom);
    if (deckBottom - deckTop <= available) {
      first = deckTop;
      last = deckBottom;
    } else if (bounds.height > available) {
      // In the natural large-text fallback, keep the target and bow together
      // when possible; when not, expose the interactive bow area first.
      const bow = bounds.top + bounds.height * BOW_Y / height;
      const target = bounds.top + bounds.height * TARGET_Y / height;
      const inset = Math.min(20, available / 8);
      first = bow - inset;
      last = bow + inset;
      if (last - target + inset <= available) first = target - inset;
    }
  }
  const delta = first < top ? first - top : Math.max(0, last - bottom);
  // Round towards the exposed edge so pixel scroll snapping cannot clip the control.
  if (delta) scroller.scrollBy({ top: delta < 0 ? Math.floor(delta) : Math.ceil(delta), behavior: 'instant' });
}

function startRound() {
  if (isPlaying()) return;
  unlockAudio();
  best = Math.max(best, loadBest());
  const now = performance.now();
  const offset = TRACK_LENGTH * (.25 + Math.random() * .5);
  round = {
    score: 0,
    shotsLeft: SHOT_COUNT,
    aimX: BOW_X,
    speed: 108 + Math.random() * 44,
    travel: Math.random() < .5 ? offset : 2 * TRACK_LENGTH - offset,
    travelStart: now,
    draw: null,
    arrow: null,
    impact: null,
  };
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  canvas.tabIndex = 0;
  canvas.focus({ preventScroll: true });
  status.textContent = 'Đang chơi. Giữ để kéo cung.';
  updateHud();
  paint(now);
  if (deck) revealRange(canvas);
  requestAnimationFrame(tick);
}

function finishRound() {
  const ownedFocus = [canvas, toolbarRestart].includes(document.activeElement);
  playArea.dataset.phase = 'finished';
  canvas.tabIndex = -1;
  gameStatus.textContent = 'Đã bắn hết 10 lượt!';
  summary.textContent = `Tổng điểm của bạn là ${round.score}/1000.`;
  status.textContent = `${status.textContent} ${summary.textContent}`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  if (ownedFocus) {
    restartButton.focus({ preventScroll: true });
    if (deck) requestAnimationFrame(() => {
      if (document.activeElement === restartButton) revealRange(restartButton);
    });
  }
}

function travelAt(now) {
  return (round.travel + round.speed * Math.max(0, now - round.travelStart) / 1000) % (2 * TRACK_LENGTH);
}

function targetXAt(now) {
  if (!round) return BOW_X;
  // Một chu kỳ gồm một lượt đi và một lượt về trên đường chạy của bia.
  const travel = travelAt(now);
  return TRACK_LEFT + Math.min(travel, 2 * TRACK_LENGTH - travel);
}

function chargeAt(now) {
  return Math.min(1, Math.max(0, now - round.draw.startedAt) / 650);
}

function beginDraw(pointerId = null) {
  round.draw = { pointerId, startedAt: performance.now() };
  status.textContent = 'Đang kéo cung. Thả để bắn.';
}

function releaseArrow() {
  const now = performance.now();
  const charge = chargeAt(now);
  const distance = Math.hypot(round.aimX - BOW_X, TARGET_Y - BOW_Y);
  const duration = 1000 * distance / (1000 + 800 * charge);
  round.arrow = { x: round.aimX, launchedAt: now, hitsAt: now + duration };
  round.draw = null;
  round.impact = null;
  round.shotsLeft -= 1;
  status.textContent = 'Tên đang bay…';
  updateHud();
  beep(470, 180, .12);
}

function scoreArrow() {
  const { x, hitsAt } = round.arrow;
  // Tính vị trí bia lúc tên tới đích, kể cả khi khung hình đến muộn.
  const distance = Math.abs(x - targetXAt(hitsAt));
  const ring = TARGET_RINGS.findLast(ring => distance <= ring.radius);
  const points = ring?.points ?? 0;
  round.score += points;
  round.arrow = null;
  round.impact = { x, at: hitsAt, points };
  round.travel = travelAt(hitsAt);
  round.travelStart = hitsAt;
  round.speed += SPEED_STEP;
  status.textContent = ring ? `${ring.label}, +${points} điểm.` : 'Trượt bia, 0 điểm.';
  if (points === 100) beep(640, 1060, .24);
  else if (points) beep(405, 600, .15);
  else beep(190, 90, .2);
  saveBest();
  updateHud();
  if (round.shotsLeft === 0) finishRound();
}

function tick(now) {
  if (round.arrow && now >= round.arrow.hitsAt) scoreArrow();
  paint(isPlaying() ? now : round.impact.at);
  if (isPlaying()) requestAnimationFrame(tick);
}

function circle(x, y, radius, color) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
}

function drawRange() {
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  context.fillStyle = '#23464a';
  context.beginPath();
  context.moveTo(0, 228);
  context.lineTo(88, 176);
  context.lineTo(176, 218);
  context.lineTo(291, 192);
  context.lineTo(412, 231);
  context.lineTo(555, 179);
  context.lineTo(width, 224);
  context.lineTo(width, height);
  context.lineTo(0, height);
  context.fill();

  context.fillStyle = '#16393d';
  context.fillRect(0, 294, width, height - 294);
  context.strokeStyle = '#557a79';
  context.lineWidth = 2;
  context.setLineDash([6, 8]);
  context.beginPath();
  context.moveTo(TRACK_LEFT, TARGET_Y);
  context.lineTo(width - TRACK_LEFT, TARGET_Y);
  context.stroke();
  context.setLineDash([]);
}

function drawTarget(x) {
  circle(x + 4, TARGET_Y + 7, 47, '#102d32');
  circle(x, TARGET_Y, 47, '#ffe8c5');
  for (const ring of TARGET_RINGS) circle(x, TARGET_Y, ring.radius, ring.color);
}

function drawBow(aimX, charge) {
  context.save();
  context.translate(BOW_X, BOW_Y);
  context.rotate(Math.atan2(aimX - BOW_X, BOW_Y - TARGET_Y));
  context.beginPath();
  context.moveTo(-36, 0);
  context.lineTo(0, 4 + charge * 18);
  context.lineTo(36, 0);
  context.strokeStyle = '#fff1d3';
  context.lineWidth = 2;
  context.stroke();
  context.beginPath();
  context.moveTo(-36, 0);
  context.quadraticCurveTo(0, -(30 + charge * 12), 36, 0);
  context.strokeStyle = '#e1a27d';
  context.lineWidth = 6;
  context.lineCap = 'round';
  context.stroke();
  context.restore();
}

function drawArrow(x, y, aimX) {
  context.save();
  context.translate(x, y);
  context.rotate(Math.atan2(aimX - BOW_X, BOW_Y - TARGET_Y));
  context.strokeStyle = '#fff1d3';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(0, 33);
  context.stroke();
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(-5, 11);
  context.lineTo(5, 11);
  context.closePath();
  context.fillStyle = '#fff1d3';
  context.fill();
  context.restore();
}

function drawAim(x) {
  context.strokeStyle = '#fff1d3';
  context.lineWidth = 2;
  context.setLineDash([3, 8]);
  context.beginPath();
  context.moveTo(BOW_X, BOW_Y - 12);
  context.lineTo(x, TARGET_Y);
  context.stroke();
  context.setLineDash([]);
  context.beginPath();
  context.arc(x, TARGET_Y, 8, 0, Math.PI * 2);
  context.stroke();
}

function paint(now) {
  const aimX = round?.aimX ?? BOW_X;
  const charge = round?.draw ? chargeAt(now) : 0;
  drawRange();
  drawTarget(targetXAt(now));
  if (round?.draw) {
    drawAim(aimX);
    const angle = Math.atan2(aimX - BOW_X, BOW_Y - TARGET_Y);
    const tip = 29 - charge * 17;
    drawArrow(BOW_X + Math.sin(angle) * tip, BOW_Y - Math.cos(angle) * tip, aimX);
  }
  drawBow(aimX, charge);

  if (round?.arrow) {
    const { x, launchedAt, hitsAt } = round.arrow;
    const progress = Math.max(0, (now - launchedAt) / (hitsAt - launchedAt));
    drawArrow(BOW_X + (x - BOW_X) * progress, BOW_Y + (TARGET_Y - BOW_Y) * progress, x);
  }
  if (round?.impact && now - round.impact.at < 480) {
    const { x, points } = round.impact;
    circle(x, TARGET_Y, 5, points ? '#102d32' : '#fff1d3');
    circle(x, TARGET_Y, 2, points ? '#fff1d3' : '#102d32');
  }
}

function aimWithPointer(event) {
  const bounds = canvas.getBoundingClientRect();
  round.aimX = Math.max(0, Math.min(width, (event.clientX - bounds.left) * width / bounds.width));
}

function cancelDraw() {
  if (!round?.draw) return;
  const { pointerId } = round.draw;
  round.draw = null;
  if (pointerId !== null && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
  status.textContent = 'Đã hạ cung. Giữ để kéo lại.';
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);

if (deck) document.addEventListener('fullscreenchange', () => {
  const control = document.activeElement;
  if ((isPlaying() && control === canvas) || control === restartButton) revealRange(control);
});

canvas.addEventListener('keydown', event => {
  if (!isPlaying() || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat && !round.draw && !round.arrow) beginDraw();
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    if (round.arrow || (round.draw && round.draw.pointerId !== null)) return;
    const movement = event.key === 'ArrowLeft' ? -12 : 12;
    round.aimX = Math.max(0, Math.min(width, round.aimX + movement));
  }
});

canvas.addEventListener('keyup', event => {
  if (event.code !== 'Space' || round?.draw?.pointerId !== null) return;
  if (event.altKey || event.ctrlKey || event.metaKey) {
    cancelDraw();
    return;
  }
  event.preventDefault();
  releaseArrow();
});

canvas.addEventListener('pointerdown', event => {
  if (!isPlaying() || round.arrow || round.draw || event.button !== 0) return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(event.pointerId);
  aimWithPointer(event);
  beginDraw(event.pointerId);
});

canvas.addEventListener('pointermove', event => {
  if (round?.draw?.pointerId === event.pointerId) aimWithPointer(event);
});

canvas.addEventListener('pointerup', event => {
  if (round?.draw?.pointerId !== event.pointerId || event.button !== 0) return;
  aimWithPointer(event);
  releaseArrow();
});

canvas.addEventListener('lostpointercapture', event => {
  if (round?.draw?.pointerId === event.pointerId) cancelDraw();
});

canvas.addEventListener('blur', cancelDraw);
window.addEventListener('blur', cancelDraw);

updateHud();
paint(0);
