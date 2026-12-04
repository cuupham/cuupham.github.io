import { ButtonDirections, KeyboardDirections, SwipeDirections } from '../features/snake/direction-inputs.js';
import { bestKey } from '../features/shared/game-common.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const BOARD_SIZE = 512;
const MARGIN = 12;
const BUMP_MS = 140;
const directions = {
  up: { dx: 0, dy: -1, wall: 1, opposite: 4 },
  right: { dx: 1, dy: 0, wall: 2, opposite: 8 },
  down: { dx: 0, dy: 1, wall: 4, opposite: 1 },
  left: { dx: -1, dy: 0, wall: 8, opposite: 2 },
};
const allDirections = Object.values(directions);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const game = document.querySelector('.me-cung-game');
const board = game.querySelector('#board');
const context = board.getContext('2d');
const elapsedOutput = game.querySelector('#elapsed');
const stepsOutput = game.querySelector('#steps');
const bestOutput = game.querySelector('#best-time');
const sizeButtons = [...game.querySelectorAll('[data-size]')];
const newMazeButton = game.querySelector('#new-maze');
const directionPad = game.querySelector('.direction-pad');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const result = game.querySelector('#game-result');
const startButton = game.querySelector('#start');

const dpr = Math.min(window.devicePixelRatio || 1, 2);
board.width = board.height = Math.round(BOARD_SIZE * dpr);
const scale = board.width / BOARD_SIZE;
context.setTransform(scale, 0, 0, scale, 0, 0);

const recordKey = size => bestKey(`me-cung-${size}`);
const records = new Map();
for (const button of sizeButtons) {
  const size = Number(button.dataset.size);
  try {
    const saved = Number(localStorage.getItem(recordKey(size)));
    if (Number.isFinite(saved) && saved > 0) records.set(size, saved);
  } catch {
    // Kỷ lục vẫn được giữ trong phiên chơi.
  }
}

let size = Number(game.querySelector('[data-size][aria-pressed="true"]').dataset.size);
let state = 'ready';
let maze;
let wallPath;
let cellSize;
let playerX;
let playerY;
let steps;
let startTime;
let timer;
let bumpFrame;
let audio;

function generateMaze(size) {
  const cells = Array.from({ length: size }, () => Array(size).fill(15));
  const visited = Array.from({ length: size }, () => Array(size).fill(false));

  function carve(x, y) {
    visited[y][x] = true;
    const remaining = [...allDirections];
    while (remaining.length) {
      const index = Math.floor(Math.random() * remaining.length);
      const [{ dx, dy, wall, opposite }] = remaining.splice(index, 1);
      const nextX = x + dx;
      const nextY = y + dy;
      if (visited[nextY]?.[nextX] !== false) continue;
      cells[y][x] &= ~wall;
      cells[nextY][nextX] &= ~opposite;
      carve(nextX, nextY);
    }
  }

  carve(0, 0);
  return cells;
}

function buildWallPath() {
  const path = new Path2D();
  const span = size * cellSize;
  path.rect(MARGIN, MARGIN, span, span);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const left = MARGIN + x * cellSize;
      const top = MARGIN + y * cellSize;
      const walls = maze[y][x];
      if (y > 0 && walls & directions.up.wall) {
        path.moveTo(left, top);
        path.lineTo(left + cellSize, top);
      }
      if (x > 0 && walls & directions.left.wall) {
        path.moveTo(left, top);
        path.lineTo(left, top + cellSize);
      }
    }
  }

  return path;
}

function render(offsetX = 0, offsetY = 0, bumped = false) {
  context.fillStyle = '#102340';
  context.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);

  const markerSize = cellSize * 0.24;
  const start = MARGIN + cellSize / 2;
  context.fillStyle = '#5484b2';
  context.fillRect(start - markerSize, start - markerSize, markerSize * 2, markerSize * 2);

  const exit = MARGIN + (size - 0.5) * cellSize;
  context.beginPath();
  context.moveTo(exit, exit - markerSize * 1.45);
  context.lineTo(exit + markerSize * 1.45, exit);
  context.lineTo(exit, exit + markerSize * 1.45);
  context.lineTo(exit - markerSize * 1.45, exit);
  context.closePath();
  context.fillStyle = '#72e3bb';
  context.fill();

  context.strokeStyle = '#9cb9d7';
  context.lineWidth = 2.5;
  context.lineCap = 'round';
  context.stroke(wallPath);

  const x = MARGIN + (playerX + 0.5 + offsetX) * cellSize;
  const y = MARGIN + (playerY + 0.5 + offsetY) * cellSize;
  context.beginPath();
  context.arc(x, y, cellSize * 0.22, 0, Math.PI * 2);
  context.fillStyle = bumped ? '#ffd0e3' : '#ff82b2';
  context.fill();
}

function formatTime(milliseconds) {
  const tenths = Math.floor(milliseconds / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
  return `${minutes}:${seconds},${tenths % 10}`;
}

function updateRecord() {
  bestOutput.value = records.has(size) ? formatTime(records.get(size)) : '—';
}

function resetMaze(nextSize) {
  clearInterval(timer);
  cancelAnimationFrame(bumpFrame);
  size = nextSize;
  steps = 0;
  startTime = undefined;
  playerX = 0;
  playerY = 0;
  cellSize = (BOARD_SIZE - 2 * MARGIN) / size;
  maze = generateMaze(size);
  wallPath = buildWallPath();

  for (const button of sizeButtons) {
    button.setAttribute('aria-pressed', Number(button.dataset.size) === size);
  }
  elapsedOutput.value = formatTime(0);
  stepsOutput.value = steps;
  updateRecord();
  render();
}

function unlockAudio() {
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {
    // Vẫn chơi được khi trình duyệt không phát âm thanh.
  }
}

function beep() {
  if (audio?.state !== 'running') return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.value = 660;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.12, now + 0.015);
  gain.gain.linearRampToValueAtTime(0, now + 0.2);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.2);
}

function play() {
  unlockAudio();
  state = 'playing';
  overlay.hidden = true;
  directionPad.disabled = false;
  game.focus({ preventScroll: true });
}

function newMaze(nextSize) {
  resetMaze(nextSize);
  play();
}

function finish(now) {
  clearInterval(timer);
  const elapsed = Math.max(1, Math.round(now - startTime));
  elapsedOutput.value = formatTime(elapsed);
  // Đọc lại kỷ lục đã lưu trước khi so sánh: một tab cũ không được ghi đè
  // kỷ lục tốt hơn mà tab khác đã lưu sau khi tab này tải (L2-P1-12).
  try {
    const saved = Number(localStorage.getItem(recordKey(size)));
    if (Number.isFinite(saved) && saved > 0) records.set(size, saved);
  } catch {
    // Kỷ lục vẫn được giữ trong phiên chơi.
  }
  if (!records.has(size) || elapsed < records.get(size)) {
    records.set(size, elapsed);
    updateRecord();
    try {
      localStorage.setItem(recordKey(size), String(elapsed));
    } catch {
      // Kỷ lục vẫn được giữ trong phiên chơi.
    }
  }

  state = 'won';
  directionPad.disabled = true;
  status.textContent = 'Bạn đã tìm được lối ra!';
  result.textContent = `Thời gian ${formatTime(elapsed)} · ${steps} bước`;
  startButton.textContent = 'Mê cung mới';
  startButton.setAttribute('aria-describedby', 'game-status game-result');
  overlay.hidden = false;
  startButton.focus({ preventScroll: true });
  beep();
}

function bump(dx, dy, now) {
  function animate(frameTime) {
    const progress = Math.max(0, Math.min(1, (frameTime - now) / BUMP_MS));
    const offset = reducedMotion.matches ? 0 : Math.sin(progress * Math.PI) * 0.16;
    render(dx * offset, dy * offset, progress < 1);
    if (progress < 1) bumpFrame = requestAnimationFrame(animate);
  }

  bumpFrame = requestAnimationFrame(animate);
}

function move(direction) {
  if (state !== 'playing') return false;
  const { dx, dy, wall } = directions[direction];
  const now = performance.now();
  cancelAnimationFrame(bumpFrame);
  if (maze[playerY][playerX] & wall) {
    bump(dx, dy, now);
    return true;
  }

  if (startTime === undefined) {
    startTime = now;
    timer = setInterval(() => {
      elapsedOutput.value = formatTime(performance.now() - startTime);
    }, 100);
  }
  playerX += dx;
  playerY += dy;
  steps += 1;
  stepsOutput.value = steps;
  render();
  if (playerX === size - 1 && playerY === size - 1) finish(now);
  return true;
}

[
  new KeyboardDirections(game),
  new ButtonDirections(directionPad.querySelectorAll('[data-direction]')),
  new SwipeDirections(board),
].forEach(input => input.connect(move));

board.addEventListener('pointerdown', () => {
  if (state === 'playing') game.focus({ preventScroll: true });
});
startButton.addEventListener('click', () => {
  if (state === 'won') newMaze(size);
  else play();
});
newMazeButton.addEventListener('click', () => newMaze(size));
sizeButtons.forEach(button => {
  button.addEventListener('click', () => newMaze(Number(button.dataset.size)));
});

resetMaze(size);
