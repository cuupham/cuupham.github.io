import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.bat-bong');
const board = game.querySelector('#board');
const deck = game.querySelector('#catch-deck');
const siteHeader = document.querySelector('.site-header');
const feedback = game.querySelector('#catch-feedback');
const context = board.getContext('2d');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const start = game.querySelector('#start');
const scoreOutput = game.querySelector('#score');
const bestOutput = game.querySelector('#best-score');
const livesOutput = game.querySelector('#lives');
const levelOutput = game.querySelector('#level');
const { width, height } = board;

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

const backdrop = context.createLinearGradient(0, 0, 0, height);
backdrop.addColorStop(0, '#112b42');
backdrop.addColorStop(1, '#225e69');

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
    const value = Number(localStorage.getItem(storageKey));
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
      localStorage.setItem(storageKey, String(best));
    } catch {}
  }
  bestOutput.value = best;
}

function unlockAudio() {
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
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
  const bottom = basketY + basketHeight;
  const hit = elapsed < flashUntil;
  context.beginPath();
  context.moveTo(basketX - basketHalfWidth, basketY);
  context.lineTo(basketX + basketHalfWidth, basketY);
  context.lineTo(basketX + basketHalfWidth - 10, bottom);
  context.lineTo(basketX - basketHalfWidth + 10, bottom);
  context.closePath();
  context.fillStyle = hit ? '#ea6b79' : '#d47b62';
  context.fill();

  context.fillStyle = hit ? '#ffcad2' : '#ffe0a4';
  context.fillRect(basketX - basketHalfWidth, basketY, basketHalfWidth * 2, 6);
  context.fillStyle = hit ? '#ffc1b8' : '#ffb07a';
  for (let x = basketX - 22; x < basketX + 24; x += 10) {
    context.fillRect(x, basketY + 8, 4, 14);
  }
}

function draw() {
  context.fillStyle = backdrop;
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#a9ede522';
  for (let x = 60; x < width; x += 60) {
    context.fillRect(x, 0, 1, height - 15);
  }
  context.fillStyle = '#193d4d';
  context.fillRect(0, height - 15, width, 15);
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
