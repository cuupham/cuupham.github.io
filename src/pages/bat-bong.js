import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.bat-bong');
const board = game.querySelector('#board');
const deck = game.querySelector('#catch-deck');
const siteHeader = document.querySelector('.site-header');
const feedback = game.querySelector('#catch-feedback');
const { ctx: context, width, height } = setupHiDpiCanvas(board);
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const start = game.querySelector('#start');
const scoreOutput = game.querySelector('#score');
const bestOutput = game.querySelector('#best-score');
const livesOutput = game.querySelector('#lives');
const levelOutput = game.querySelector('#level');

const storageKey = 'tobirift:bat-bong:best';
const basketY = height - 51;
const basketHeight = 26;
const basketHalfWidth = 38;
const ballRadius = 12;
const basketSpeed = 370;
const levelDuration = 12;
const maxLevel = 12;
const ballTypes = {
  normal: { points: 1, fill: '#59d8c0', rim: '#b5ffed', tone: [500, 700, 0.1] },
  gold: { points: 5, fill: '#ffca62', rim: '#fff0b3', tone: [840, 1250, 0.16] },
  bomb: { points: 0, fill: '#202338', rim: '#b6bded', tone: [170, 75, 0.22] },
};

// Paint the world once. The playfield stays quiet so all three ball types
// remain easy to follow even near the sides and across the horizon.
const backdrop = paintBackdrop();

function paintBackdrop() {
  const art = document.createElement('canvas');
  art.width = width;
  art.height = height;
  const sky = art.getContext('2d');
  const wash = sky.createLinearGradient(0, 0, 0, height);
  wash.addColorStop(0, '#101f35');
  wash.addColorStop(.56, '#183644');
  wash.addColorStop(1, '#194751');
  sky.fillStyle = wash;
  sky.fillRect(0, 0, width, height);

  const air = sky.createRadialGradient(width * .52, height * .74, 1, width * .52, height * .74, width * .57);
  air.addColorStop(0, '#4c8c8a33');
  air.addColorStop(1, '#4c8c8a00');
  sky.fillStyle = air;
  sky.fillRect(0, 0, width, height);

  // Soft distant shapes use broad curves, never target-sized spots or seams.
  sky.fillStyle = '#112b3b52';
  sky.beginPath();
  sky.moveTo(0, 228);
  sky.bezierCurveTo(52, 211, 99, 243, 143, 255);
  sky.bezierCurveTo(244, 284, 341, 232, 480, 212);
  sky.lineTo(width, height);
  sky.lineTo(0, height);
  sky.closePath();
  sky.fill();

  sky.fillStyle = '#10283764';
  sky.beginPath();
  sky.moveTo(0, 278);
  sky.bezierCurveTo(77, 261, 145, 296, 214, 293);
  sky.bezierCurveTo(346, 278, 420, 287, 480, 258);
  sky.lineTo(width, height);
  sky.lineTo(0, height);
  sky.closePath();
  sky.fill();

  const floor = sky.createLinearGradient(0, height - 16, 0, height);
  floor.addColorStop(0, '#203c47');
  floor.addColorStop(1, '#142b37');
  sky.fillStyle = floor;
  sky.fillRect(0, height - 16, width, 16);
  sky.fillStyle = '#71968e38';
  sky.fillRect(0, height - 16, width, 1);
  return art;
}

const heldKeys = new Set();
const movementKeys = ['arrowleft', 'a', 'arrowright', 'd'];
let balls = [];
let basketX = width / 2;
let score = 0;
let best = readBest();
let lives = 3;
let level = 1;
let elapsed = 0;
let spawnIn = 0;
let flashUntil = 0;
let running = false;
let previousFrame;
let audio;

function readBest() {
  try {
    const value = Number(readStorageText(storageKey));
    if (Number.isSafeInteger(value) && value > 0) return value;
  } catch {}
  return 0;
}

function updateBest() {
  if (score <= best) return;
  best = Math.max(best, readBest());
  if (score > best) {
    best = score;
    try {
      writeStorageText(storageKey, String(best));
    } catch {}
  }
  bestOutput.value = best;
}

function unlockAudio() {
  try {
    const AudioContext = getAudioContextConstructor();
    if (!AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch {}
}

function playTone([from, to, duration]) {
  if (audio?.state !== 'running') return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function circle(x, y, radius, color) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
}

function drawBall({ x, y, type }) {
  const { fill, rim } = ballTypes[type];
  if (type === 'bomb') {
    context.beginPath();
    context.moveTo(x + 4, y - 9);
    context.quadraticCurveTo(x + 5, y - 19, x + 12, y - 18);
    context.lineWidth = 2;
    context.strokeStyle = '#ffb479';
    context.stroke();
    circle(x + 12, y - 18, 2.5, '#ff9768');
  }

  circle(x, y, ballRadius, rim);
  circle(x, y, ballRadius - 1.5, fill);
  if (type === 'gold') {
    context.fillStyle = '#633715';
    context.font = 'bold 14px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('5', x, y + 0.5);
  } else {
    circle(x - 3, y - 4, 3, type === 'bomb' ? '#5b638b' : '#d4fff3');
  }
}

function drawBasket() {
  const x = basketX;
  const y = basketY;
  const bottom = y + basketHeight;
  const half = basketHalfWidth;
  const hit = elapsed < flashUntil;
  const clay = context.createLinearGradient(x - half, y, x + half, bottom);
  clay.addColorStop(0, hit ? '#963c50' : '#733f37');
  clay.addColorStop(.37, hit ? '#e57976' : '#bd7352');
  clay.addColorStop(.72, hit ? '#b84f61' : '#a15842');
  clay.addColorStop(1, hit ? '#763149' : '#653631');

  // The mouth still starts at basketY with the same span as the catch plane.
  context.beginPath();
  context.moveTo(x - half, y + 4);
  context.lineTo(x + half, y + 4);
  context.bezierCurveTo(x + half - 2, y + 13, x + half - 5, bottom, x + half - 12, bottom);
  context.lineTo(x - half + 12, bottom);
  context.bezierCurveTo(x - half + 5, bottom, x - half + 2, y + 13, x - half, y + 4);
  context.closePath();
  context.fillStyle = clay;
  context.fill();

  context.beginPath();
  context.moveTo(x - half + 8, bottom - 5);
  context.quadraticCurveTo(x - 4, bottom + 1, x + half - 9, bottom - 5);
  context.strokeStyle = '#311e2b55';
  context.lineWidth = 1.5;
  context.stroke();

  context.beginPath();
  context.ellipse(x, y + 4.5, half, 4.5, 0, 0, Math.PI * 2);
  context.fillStyle = hit ? '#ffc4cd' : '#f2c491';
  context.fill();
  context.beginPath();
  context.ellipse(x, y + 4.4, half - 3.2, 2.55, 0, 0, Math.PI * 2);
  context.fillStyle = hit ? '#532737' : '#38272b';
  context.fill();

  context.beginPath();
  context.moveTo(x - half + 2.8, y + 6.6);
  context.quadraticCurveTo(x, y + 11.5, x + half - 2.8, y + 6.6);
  context.strokeStyle = hit ? '#ffe5eb' : '#ffe2b5';
  context.lineWidth = 1.8;
  context.stroke();
}

function draw() {
  context.drawImage(backdrop, 0, 0);
  drawBasket();
  for (const ball of balls) drawBall(ball);
}

function clampBasket(x) {
  return Math.max(basketHalfWidth, Math.min(width - basketHalfWidth, x));
}

function touchesBasket({ x, y }) {
  const depth = Math.max(0, Math.min(basketHeight, y - basketY));
  const halfWidth = basketHalfWidth - 10 * depth / basketHeight;
  const dx = Math.max(0, Math.abs(x - basketX) - halfWidth);
  const dy = y - basketY - depth;
  return dx * dx + dy * dy <= ballRadius * ballRadius;
}

function spawnBall() {
  const roll = Math.random();
  const type = roll < 0.09 ? 'gold' : roll < 0.27 ? 'bomb' : 'normal';
  const x = ballRadius + Math.random() * (width - 2 * ballRadius);
  balls.push({ x, y: -ballRadius, type });
}

function advance(seconds) {
  elapsed += seconds;
  const nextLevel = Math.min(maxLevel, 1 + Math.floor(elapsed / levelDuration));
  if (level !== nextLevel) {
    level = nextLevel;
    levelOutput.value = level;
  }

  const left = heldKeys.has('arrowleft') || heldKeys.has('a');
  const right = heldKeys.has('arrowright') || heldKeys.has('d');
  basketX = clampBasket(basketX + (Number(right) - Number(left)) * basketSpeed * seconds);

  spawnIn -= seconds;
  if (spawnIn <= 0) {
    spawnBall();
    spawnIn += 0.9 / (1 + (level - 1) * 0.2);
  }

  const drop = (148 + (level - 1) * 24) * seconds;
  const remaining = [];
  for (const ball of balls) {
    ball.y += drop;
    if (!touchesBasket(ball)) {
      if (ball.y - ballRadius < height) remaining.push(ball);
      continue;
    }

    const { points, tone } = ballTypes[ball.type];
    playTone(tone);
    if (ball.type === 'bomb') {
      livesOutput.value = --lives;
      livesOutput.toggleAttribute('data-urgent', lives === 1);
      feedback.textContent = 'Trúng bom −1';
      flashUntil = elapsed + 0.3;
      if (lives === 0) break;
    } else {
      score += points;
      scoreOutput.value = score;
      feedback.textContent = ball.type === 'gold' ? 'Bóng vàng +5' : 'Bóng xanh +1';
      updateBest();
    }
  }
  balls = remaining;
}

function finish() {
  running = false;
  heldKeys.clear();
  status.textContent = `Hết mạng! Bạn ghi được ${score} điểm.`;
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  if (game.contains(document.activeElement)) start.focus({ preventScroll: true });
}

function frame(timestamp) {
  const seconds = Math.min((timestamp - (previousFrame ?? timestamp)) / 1000, 1 / 30);
  previousFrame = timestamp;
  advance(seconds);
  draw();
  if (lives > 0) requestAnimationFrame(frame);
  else finish();
}

function showCatchDeck() {
  const fullscreen = document.fullscreenElement === game;
  const headerBottom = fullscreen ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0);
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= headerBottom && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - headerBottom - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function startRound() {
  if (running) return;
  unlockAudio();
  heldKeys.clear();
  balls = [];
  basketX = width / 2;
  scoreOutput.value = score = 0;
  livesOutput.value = lives = 3;
  livesOutput.removeAttribute('data-urgent');
  feedback.textContent = 'Đang chơi.';
  levelOutput.value = level = 1;
  elapsed = 0;
  spawnIn = 0.25;
  flashUntil = 0;
  previousFrame = undefined;
  running = true;
  overlay.hidden = true;
  status.textContent = 'Đang chơi';
  game.focus({ preventScroll: true });
  showCatchDeck();
  draw();
  requestAnimationFrame(frame);
}

function moveToPointer(event) {
  const bounds = board.getBoundingClientRect();
  basketX = clampBasket((event.clientX - bounds.left) * width / bounds.width);
}

start.addEventListener('click', startRound);
board.addEventListener('pointerdown', event => {
  if (!running || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  game.focus({ preventScroll: true });
  board.setPointerCapture(event.pointerId);
  moveToPointer(event);
});
board.addEventListener('pointermove', event => {
  if (running && board.hasPointerCapture(event.pointerId)) moveToPointer(event);
});
game.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (!running || !movementKeys.includes(key) || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  heldKeys.add(key);
});
game.addEventListener('keyup', event => heldKeys.delete(event.key.toLowerCase()));
game.addEventListener('blur', () => heldKeys.clear());
window.addEventListener('blur', () => heldKeys.clear());

bestOutput.value = best;
draw();
