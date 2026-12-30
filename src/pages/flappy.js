import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readStorageText, recordGamePlay, writeStorageText } from '../features/shared/game-common.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.flappy');
const deck = game.querySelector('#flappy-deck');
const siteHeader = document.querySelector('.site-header');
const board = game.querySelector('#board');
const { ctx: context, width, height } = setupHiDpiCanvas(board);
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const start = game.querySelector('#start');
const scoreOutput = game.querySelector('#score');
const bestOutput = game.querySelector('#best-score');
const soundToggle = game.querySelector('#sound-toggle');

const ground = height - 36;
const birdX = 100;
const birdRadius = 13;
const pipeWidth = 58;
const pipeSpacing = 205;
const gravity = 950;
const flapSpeed = -325;
const bestKey = 'tobirift-flappy-best';

const sky = context.createLinearGradient(0, 0, 0, ground);
sky.addColorStop(0, '#192e52');
sky.addColorStop(1, '#457a8c');

let birdY = ground / 2;
let velocity = 0;
let distance = 0;
let pipes = [];
let score = 0;
let best = readBest();
let running = false;
let frameId;
let previousFrame;
let soundEnabled = true;
let audio;

function readBest() {
  try {
    const saved = Number(readStorageText(bestKey));
    if (Number.isSafeInteger(saved) && saved > 0) return saved;
  } catch {}
  return 0;
}

function recordPoint() {
  score += 1;
  scoreOutput.value = score;
  if (score > best) {
    best = Math.max(score, readBest());
    bestOutput.value = best;
    try {
      writeStorageText(bestKey, String(best));
    } catch {}
  }
  beep(760, 0.1);
}

function beep(frequency, duration = 0.08) {
  if (!soundEnabled) return;
  try {
    const AudioContext = getAudioContextConstructor();
    if (!AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  } catch {}
}

function addPipe(x, difficulty) {
  const gap = 158 - 54 * difficulty;
  const previous = pipes.at(-1);
  const candidate = previous ? previous.center + (Math.random() * 2 - 1) * 74 : ground / 2;
  const margin = gap / 2 + 42;
  const center = Math.max(margin, Math.min(ground - margin, candidate));
  pipes.push({ x, center, top: center - gap / 2, bottom: center + gap / 2, passed: false });
}

function hitPipe(x, top, bottom) {
  const nearestX = Math.max(x, Math.min(x + pipeWidth, birdX));
  const nearestY = Math.max(top, Math.min(bottom, birdY));
  return (nearestX - birdX) ** 2 + (nearestY - birdY) ** 2 <= birdRadius ** 2;
}

function drawPipe(x, y, length, capY) {
  context.fillStyle = '#17483f';
  context.fillRect(x, y, pipeWidth, length);
  context.fillStyle = '#358e72';
  context.fillRect(x + 2, y, pipeWidth - 4, length);
  context.fillStyle = '#7be2a1';
  context.fillRect(x + 7, y, 7, length);
  context.fillRect(x, capY, pipeWidth, 13);
  context.strokeStyle = '#17483f';
  context.lineWidth = 2;
  context.strokeRect(x + 1, capY + 1, pipeWidth - 2, 11);
}

function ellipse(x, y, radiusX, radiusY, color) {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
}

function draw() {
  context.fillStyle = sky;
  context.fillRect(0, 0, width, ground);

  context.fillStyle = '#ffffff13';
  for (let i = 0; i < 4; i += 1) {
    const x = i * 140 - (distance * 0.22) % 140;
    context.beginPath();
    context.roundRect(x, 64 + (i % 2) * 42, 72, 14, 7);
    context.fill();
  }

  for (const { x, top, bottom } of pipes) {
    drawPipe(x, 0, top, top - 13);
    drawPipe(x, bottom, ground - bottom, bottom);
  }

  context.fillStyle = '#234644';
  context.fillRect(0, ground, width, height - ground);
  context.fillStyle = '#8ac690';
  context.fillRect(0, ground, width, 5);
  for (let x = -(distance % 24); x < width; x += 24) {
    context.fillRect(x, ground + 13, 12, 3);
  }

  context.save();
  context.translate(birdX, birdY);
  context.rotate(Math.max(-0.32, Math.min(0.65, velocity / 720)));
  ellipse(0, 0, birdRadius, birdRadius, '#ffd36d');
  ellipse(-5, 3, 7, 5, '#eea34d');
  ellipse(10, 2, 6, 3, '#ff9b78');
  ellipse(5, -5, 5, 5, '#fff8e7');
  ellipse(7, -5, 2, 2, '#192e52');
  context.restore();
}

function finish() {
  running = false;
  status.textContent = `Hết lượt! Bạn ghi được ${score} điểm.`;
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  if (game.contains(document.activeElement)) start.focus({ preventScroll: true });
  beep(160, 0.22);
}

function frame(timestamp) {
  frameId = undefined;
  const seconds = previousFrame === undefined ? 0 : Math.min((timestamp - previousFrame) / 1000, 1 / 30);
  previousFrame = timestamp;
  const difficulty = Math.min(distance / 14000, 1);
  const step = (128 + 100 * difficulty) * seconds;
  distance += step;

  velocity += gravity * seconds;
  birdY += velocity * seconds;
  if (birdY < birdRadius) {
    birdY = birdRadius;
    velocity = 0;
  }

  for (const pipe of pipes) pipe.x -= step;
  if (pipes[0].x + pipeWidth < 0) pipes.shift();
  const lastPipe = pipes.at(-1);
  if (lastPipe.x <= width - pipeSpacing) addPipe(lastPipe.x + pipeSpacing, difficulty);

  if (birdY + birdRadius >= ground || pipes.some(({ x, top, bottom }) =>
    hitPipe(x, 0, top) || hitPipe(x, bottom, ground),
  )) {
    birdY = Math.min(birdY, ground - birdRadius);
    draw();
    finish();
    return;
  }

  for (const pipe of pipes) {
    if (!pipe.passed && pipe.x + pipeWidth < birdX - birdRadius) {
      pipe.passed = true;
      recordPoint();
    }
  }

  draw();
  frameId = requestAnimationFrame(frame);
}

function flap() {
  velocity = flapSpeed;
  beep(470);
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0);
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  // Move the whole deck, not only the focus target, before the first flap.
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function startRound() {
  if (frameId !== undefined) cancelAnimationFrame(frameId);
  birdY = ground / 2;
  distance = 0;
  pipes = [];
  score = 0;
  previousFrame = undefined;
  scoreOutput.value = score;
  addPipe(width - 65, 0);
  running = true;
  overlay.hidden = true;
  board.focus({ preventScroll: true });
  showPlayDeck();
  flap();
  draw();
  frameId = requestAnimationFrame(frame);
}

start.addEventListener('click', startRound);
board.addEventListener('click', () => {
  if (running) flap();
});
window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code !== 'Space' && event.key !== 'ArrowUp') return;
  if (event.target.closest('a, button, input, textarea, select, [contenteditable]') &&
      (event.target !== start || event.code === 'Space')) return;
  event.preventDefault();
  if (event.repeat) return;
  if (running) {
    flap();
  } else {
    recordGamePlay(game);
    startRound();
  }
});
soundToggle.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  soundToggle.setAttribute('aria-label', soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh');
  soundToggle.textContent = soundEnabled ? '♪ Âm thanh: Bật' : '♪ Âm thanh: Tắt';
  beep(620);
});

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  if (running && (fullscreen || wasFullscreen)) requestAnimationFrame(showPlayDeck);
  wasFullscreen = fullscreen;
});

bestOutput.value = best;
addPipe(width - 65, 0);
draw();
