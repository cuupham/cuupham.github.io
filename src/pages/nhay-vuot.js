import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { bestKey, readStorageText, writeStorageText } from '../features/shared/game-common.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.nhay-vuot');
const deck = game.querySelector('.hurdle-deck');
const siteHeader = document.querySelector('.site-header');
const board = game.querySelector('#board');
const { ctx: context, width, height } = setupHiDpiCanvas(board);
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const start = game.querySelector('#start');
const scoreOutput = game.querySelector('#score');
const bestOutput = game.querySelector('#best-score');
const streakOutput = game.querySelector('#streak');

const groundY = height - 62;
const runnerX = 102;
const runnerHalfWidth = 12;
const jumpSpeed = 460;
const gravity = 1550;
const pixelsPerMeter = 16;
const landingWindow = 0.16;
const storageKey = bestKey('nhay-vuot');
const shapes = [
  { type: 'rock', width: 36, height: 25 },
  { type: 'spikes', width: 42, height: 31 },
  { type: 'barrier', width: 44, height: 36 },
];
const clouds = [
  { x: 50, y: 65, scale: 0.7 },
  { x: 272, y: 42, scale: 1 },
  { x: 520, y: 91, scale: 0.85 },
];

const sky = context.createLinearGradient(0, 0, 0, groundY);
sky.addColorStop(0, '#273e60');
sky.addColorStop(0.61, '#6086a0');
sky.addColorStop(1, '#edb38a');

let obstacles = [];
let distance = 0;
let score = 0;
let best = readBest();
let streak = 0;
let elevation = 0;
let velocity = 0;
let lastClearDistance;
let nextObstacleDistance;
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

function unlockAudio() {
  try {
    const AudioContext = getAudioContextConstructor();
    if (!AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {}
}

function playTone(from, to, duration) {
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

function ellipse(x, y, radiusX, radiusY, color) {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
}

function drawScenery() {
  context.fillStyle = sky;
  context.fillRect(0, 0, width, groundY);
  ellipse(500, 72, 38, 38, '#ffedb1');

  const cloudSpan = width + 160;
  for (const { x, y, scale } of clouds) {
    const movingX = (x + cloudSpan - (distance * 0.13) % cloudSpan) % cloudSpan - 80;
    const color = '#f8e5d0';
    ellipse(movingX, y, 35 * scale, 8 * scale, color);
    ellipse(movingX - 7 * scale, y - 7 * scale, 17 * scale, 12 * scale, color);
    ellipse(movingX + 12 * scale, y - 4 * scale, 15 * scale, 9 * scale, color);
  }

  context.fillStyle = '#8e554a';
  context.fillRect(0, groundY, width, height - groundY);
  context.fillStyle = '#ffdaa4';
  context.fillRect(0, groundY, width, 5);
  context.fillStyle = '#b8785c';
  for (let x = -(distance % 72); x < width; x += 72) {
    context.fillRect(x, groundY + 17, 18, 3);
    context.fillRect(x + 27, groundY + 38, 10, 3);
  }
}

function drawRunner() {
  const stride = elevation > 0 ? 7 : Math.sin(distance / 10) * 12;
  ellipse(runnerX, groundY - 2, 17 - elevation / 8, 3, '#593f4c66');

  context.save();
  context.translate(runnerX, groundY - elevation);
  context.lineWidth = 6;
  context.lineCap = 'round';
  context.strokeStyle = '#252e48';
  context.beginPath();
  context.moveTo(-3, -20);
  context.lineTo(-stride, -3 - Math.max(0, stride / 2));
  context.moveTo(4, -20);
  context.lineTo(stride, -3 - Math.max(0, -stride / 2));
  context.stroke();

  context.fillStyle = '#56d2c5';
  context.fillRect(-8, -39, 18, 22);
  context.fillStyle = '#ffe0a9';
  context.fillRect(-13, -36, 12, 5);
  ellipse(5, -48, 11, 10, '#ffe0a9');
  ellipse(10, -49, 2, 2, '#252e48');
  context.restore();
}

function drawObstacle({ x, width: obstacleWidth, height: obstacleHeight, type }) {
  const top = groundY - obstacleHeight;
  if (type === 'barrier') {
    context.fillStyle = '#48374d';
    context.fillRect(x + 4, top, 6, obstacleHeight);
    context.fillRect(x + obstacleWidth - 10, top, 6, obstacleHeight);
    context.fillStyle = '#bd5546';
    context.fillRect(x, top, obstacleWidth, 15);
    context.fillStyle = '#ffe0a9';
    context.fillRect(x + 7, top + 4, obstacleWidth - 14, 4);
    return;
  }

  context.beginPath();
  context.moveTo(x, groundY);
  if (type === 'spikes') {
    context.lineTo(x + obstacleWidth / 4, top + 4);
    context.lineTo(x + obstacleWidth / 2, groundY);
    context.lineTo(x + obstacleWidth * 0.75, top);
  } else {
    context.lineTo(x + 5, top + 8);
    context.lineTo(x + 16, top);
    context.lineTo(x + obstacleWidth - 6, top + 5);
  }
  context.lineTo(x + obstacleWidth, groundY);
  context.closePath();
  context.fillStyle = type === 'spikes' ? '#43304b' : '#725067';
  context.fill();
}

function draw() {
  drawScenery();
  for (const obstacle of obstacles) drawObstacle(obstacle);
  drawRunner();
}

function jump() {
  if (!running || elevation > 0 || velocity > 0) return;
  velocity = jumpSpeed;
  playTone(490, 740, 0.11);
}

function finish() {
  running = false;
  best = Math.max(best, readBest());
  if (score > best) {
    best = score;
    try {
      writeStorageText(storageKey, String(best));
    } catch {}
  }
  bestOutput.value = `${best} m`;
  playTone(190, 95, 0.24);
  status.textContent = `Va chạm! Bạn đã chạy ${score} m.`;
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  if (game.contains(document.activeElement)) start.focus({ preventScroll: true });
}

function advance(seconds) {
  const speed = 235 + Math.min(distance / 32, 290);
  const step = speed * seconds;
  distance += step;

  const wasAirborne = elevation > 0;
  if (wasAirborne || velocity > 0) {
    elevation = Math.max(0, elevation + (velocity - gravity * seconds / 2) * seconds);
    velocity = elevation > 0 ? velocity - gravity * seconds : 0;
  }

  for (const obstacle of obstacles) {
    const previousRight = obstacle.x + obstacle.width - 4;
    obstacle.x -= step;
    const right = previousRight - step;
    if (obstacle.x + 4 < runnerX + runnerHalfWidth && right > runnerX - runnerHalfWidth &&
        elevation < obstacle.height - 2) {
      return false;
    }
    if (previousRight > runnerX - runnerHalfWidth && right <= runnerX - runnerHalfWidth) {
      lastClearDistance = distance;
    }
  }

  if (wasAirborne && elevation === 0 && lastClearDistance !== undefined) {
    const gap = distance - lastClearDistance;
    streak = gap <= speed * landingWindow ? streak + 1 : 0;
    streakOutput.value = streak;
    lastClearDistance = undefined;
  }

  const first = obstacles[0];
  if (first && first.x + first.width < 0) obstacles.shift();
  if (distance >= nextObstacleDistance) {
    const shape = shapes[Math.floor(Math.random() * shapes.length)];
    obstacles.push({ ...shape, x: width });
    nextObstacleDistance = distance + shape.width + speed * (1.05 + Math.random() * 0.45);
  }
  return true;
}

function frame(timestamp) {
  const seconds = Math.min((timestamp - (previousFrame ?? timestamp)) / 1000, 1 / 30);
  previousFrame = timestamp;
  // Small steps keep obstacle crossings consistent at higher speeds.
  const steps = Math.ceil(seconds * 120);
  let clear = true;
  for (let i = 0; i < steps && clear; i += 1) clear = advance(seconds / steps);

  const nextScore = Math.floor(distance / pixelsPerMeter);
  if (nextScore !== score) {
    score = nextScore;
    scoreOutput.value = `${score} m`;
  }

  draw();
  if (clear) requestAnimationFrame(frame);
  else finish();
}

function fitPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  // Prefer the HUD and top of the course when the entire deck cannot fit.
  const scroll = {
    top: Math.min(top - topEdge, Math.max(0, bottom - innerHeight)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function startRound() {
  if (running) return;
  unlockAudio();
  obstacles = [{ ...shapes[0], x: width - 120 }];
  nextObstacleDistance = 206;
  distance = 0;
  score = 0;
  streak = 0;
  elevation = 0;
  velocity = 0;
  lastClearDistance = undefined;
  previousFrame = undefined;
  running = true;
  scoreOutput.value = '0 m';
  streakOutput.value = 0;
  overlay.hidden = true;
  game.focus({ preventScroll: true });
  fitPlayDeck();
  draw();
  requestAnimationFrame(frame);
}

start.addEventListener('click', startRound);
board.addEventListener('click', jump);
document.addEventListener('fullscreenchange', () => {
  if (running) requestAnimationFrame(fitPlayDeck);
});
game.addEventListener('keydown', event => {
  if (!running || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target.closest('button, a')) return;
  if (event.code !== 'Space' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  if (!event.repeat) jump();
});

bestOutput.value = `${best} m`;
draw();
