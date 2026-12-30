import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const TOTAL_THROWS = 10;
const RESULT_DURATION = 750;
const STORAGE_KEY = 'tobirift:nem-phi-tieu:best';
const RINGS = [
  { radius: 0.20, points: 100, color: '#ffd166' },
  { radius: 0.45, points: 50, color: '#ed777f' },
  { radius: 0.72, points: 25, color: '#f2eee2' },
  { radius: 1, points: 10, color: '#5cb8b0' },
];

const game = document.querySelector('.game');
const reference = game.querySelector('.nem-phi-tieu-reference');
const controls = game.querySelector('#controls');
const canvas = game.querySelector('#dartboard');
const ctx = canvas.getContext('2d');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const summary = game.querySelector('#game-summary');
const legend = game.querySelector('#ring-legend');
const restart = game.querySelector('[data-game-restart]');
const startButton = game.querySelector('#start');
const throwButton = game.querySelector('#throw');
const scoreOutput = game.querySelector('#score');
const throwsLeftOutput = game.querySelector('#throws-left');
const bullseyesOutput = game.querySelector('#bullseyes');
const bestOutput = game.querySelector('#best-score');
const result = game.querySelector('#round-result');

let best = loadBest();
let score = 0;
let throwsLeft = TOTAL_THROWS;
let bullseyes = 0;
let phase = 'ready';
let roundStartedAt = 0;
let boardPosition = 0.5;
let dartOffset = null;
let frame;
let board;
let referenceWidth;
let audio;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    return Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0;
  }
}

function updateBest() {
  const saved = loadBest();
  best = Math.max(best, saved, score);
  if (best === saved) return;
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}
}

function renderHud() {
  scoreOutput.value = score;
  throwsLeftOutput.value = throwsLeft;
  bullseyesOutput.value = bullseyes;
  bestOutput.value = best;
}

function beep(frequency, delay = 0) {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
    const start = audio.currentTime + delay;
    const end = start + 0.09;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.045, start);
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(end);
  } catch {}
}

// Sample the former canvas dimensions, independent of the visible arena.
// Uniformly project both radius and rail to keep time inside every ring intact.
function resizeBoard() {
  const available = document.fullscreenElement === game
    ? game.clientWidth
    : document.documentElement.clientWidth;
  if (available !== referenceWidth) {
    referenceWidth = available;
    reference.style.setProperty('--dart-viewport-width', `${available}px`);
  }
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const logicalWidth = reference.clientWidth;
  const logicalRadius = Math.min(reference.clientHeight * .33, logicalWidth * .18);
  const margin = logicalRadius + 8;
  const scale = Math.min(width / logicalWidth, height / (2 * margin));
  board = {
    width,
    height,
    radius: logicalRadius * scale,
    span: (logicalWidth - 2 * margin) * scale,
  };
  draw();
}

function boardGeometry() {
  return { ...board, boardX: board.width / 2 + (boardPosition - .5) * board.span };
}

function drawDart(tipX, tipY, radius) {
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(-Math.PI / 5);
  ctx.strokeStyle = '#0a1527';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(radius * 0.78, 0);
  ctx.stroke();
  ctx.strokeStyle = '#fff5d6';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(radius * 0.59, 0);
  ctx.lineTo(radius * 0.77, -6);
  ctx.lineTo(radius * 0.95, -6);
  ctx.lineTo(radius * 0.87, 0);
  ctx.lineTo(radius * 0.95, 6);
  ctx.lineTo(radius * 0.77, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function draw() {
  const { width, height, radius, boardX } = boardGeometry();
  const aimX = width / 2;
  const aimY = height / 2;
  const dpr = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  ctx.strokeStyle = '#496275';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, aimY);
  ctx.lineTo(width, aimY);
  ctx.moveTo(aimX, 0);
  ctx.lineTo(aimX, height);
  ctx.stroke();

  for (let index = RINGS.length - 1; index >= 0; index -= 1) {
    const ring = RINGS[index];
    ctx.beginPath();
    ctx.arc(boardX, aimY, radius * ring.radius, 0, Math.PI * 2);
    ctx.fillStyle = ring.color;
    ctx.fill();
    ctx.strokeStyle = '#15273a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(aimX - 13, aimY);
  ctx.lineTo(aimX + 13, aimY);
  ctx.moveTo(aimX, aimY - 13);
  ctx.lineTo(aimX, aimY + 13);
  ctx.strokeStyle = '#122138';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (dartOffset !== null) drawDart(boardX + dartOffset * radius, aimY, radius);
}

function animate(now) {
  const completedThrows = TOTAL_THROWS - throwsLeft;
  const speed = 0.38 + completedThrows * 0.058;
  const travel = (Math.max(0, now - roundStartedAt) / 1000 * speed) % 2;
  const progress = travel <= 1 ? travel : 2 - travel;
  boardPosition = completedThrows % 2 === 0 ? progress : 1 - progress;
  draw();
  frame = requestAnimationFrame(animate);
}

function startRound() {
  phase = 'playing';
  dartOffset = null;
  throwButton.removeAttribute('aria-disabled');
  roundStartedAt = performance.now();
  animate(roundStartedAt);
}

function endGame() {
  phase = 'finished';
  const focusWasOnGame = [throwButton, restart].includes(document.activeElement);
  status.textContent = 'Đã ném đủ 10 lượt!';
  summary.textContent = `Tổng điểm: ${score} · Trúng tâm: ${bullseyes}`;
  startButton.textContent = 'Chơi lại';
  controls.hidden = true;
  restart.hidden = true;
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (focusWasOnGame) startButton.focus({ preventScroll: true });
}

function throwDart() {
  if (phase !== 'playing') return;
  phase = 'result';
  cancelAnimationFrame(frame);
  throwButton.setAttribute('aria-disabled', 'true');

  const { width, radius, boardX } = boardGeometry();
  const offset = (width / 2 - boardX) / radius;
  const ring = RINGS.find(({ radius }) => Math.abs(offset) <= radius);
  const points = ring?.points ?? 0;
  dartOffset = ring ? offset : null;
  score += points;
  throwsLeft -= 1;
  if (points === 100) bullseyes += 1;
  updateBest();
  renderHud();
  draw();

  const outcome = points === 100 ? 'Trúng tâm' : points ? 'Trúng bia' : 'Trượt';
  result.dataset.outcome = points === 100 ? 'bullseye' : points ? 'hit' : 'miss';
  result.textContent = `${outcome} · ${points} điểm`;
  beep(420);
  if (points) beep(points === 100 ? 880 : 620, 0.1);

  setTimeout(() => {
    if (throwsLeft > 0) startRound();
    else endGame();
  }, RESULT_DURATION);
}

startButton.addEventListener('click', () => {
  if (phase !== 'ready' && phase !== 'finished') return;
  const active = document.activeElement;
  score = 0;
  throwsLeft = TOTAL_THROWS;
  bullseyes = 0;
  best = Math.max(best, loadBest());
  renderHud();
  result.dataset.outcome = 'aim';
  result.textContent = 'Canh bia qua tâm ngắm!';
  overlay.hidden = true;
  overlay.dataset.gameState = 'running';
  controls.hidden = false;
  restart.hidden = false;
  if (active === document.body || game.contains(active)) throwButton.focus({ preventScroll: true });
  startRound();
});

throwButton.addEventListener('click', throwDart);
canvas.addEventListener('click', () => {
  if (phase !== 'playing' && phase !== 'result') return;
  throwButton.focus({ preventScroll: true });
  if (phase === 'playing') throwDart();
});
game.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
  if (event.target === startButton && event.repeat && ['Space', 'Enter'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.target !== throwButton || event.code !== 'Space') return;
  event.preventDefault();
  if (!event.repeat) throwDart();
});

legend.replaceChildren(...RINGS.map((ring, index) => {
  const item = document.createElement('li');
  item.style.setProperty('--ring-paint', ring.color);
  item.textContent = index === 0 ? `Tâm ${ring.points}` : ring.points;
  return item;
}));
const observer = new ResizeObserver(resizeBoard);
observer.observe(canvas);
observer.observe(reference);
observer.observe(document.documentElement);
document.addEventListener('fullscreenchange', resizeBoard);
resizeBoard();
renderHud();
