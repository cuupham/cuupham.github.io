import { ButtonDirections, KeyboardDirections, SwipeDirections } from '../features/snake/direction-inputs.js';
import { bestKey, readStorageText, writeStorageText } from '../features/shared/game-common.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const BOARD_SIZE = 512;
const MARGIN = 12;
const BUMP_MS = 140;
const STEP_MS = 100;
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
const terrain = document.createElement('canvas');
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
    const saved = Number(readStorageText(recordKey(size)));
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
let motionFrame;
let bumpEnd;
let facing = 1;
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

function paint(target, path, fill, stroke, weight = 2.2) {
  if (fill) {
    target.fillStyle = fill;
    target.fill(path);
  }
  if (stroke) {
    target.strokeStyle = stroke;
    target.lineWidth = weight;
    target.stroke(path);
  }
}

const landmark = {
  stone: new Path2D('M-26-14L0-27L26-14V16L0 27L-26 16Z'),
  stoneLine: new Path2D('M-16 6L0-6L16 6M0-6V15'),
  gate: new Path2D('M-27 24V-3Q-25-24 0-30Q25-24 27-3V24Z'),
  arch: new Path2D('M-17 23V-2Q-14-15 0-19Q14-15 17-2V23Z'),
  gateLine: new Path2D('M-31 25H31M-20-18L0-30L20-18'),
};

function drawBoardArt() {
  terrain.width = board.width;
  terrain.height = board.height;
  const ground = terrain.getContext('2d');
  ground.setTransform(scale, 0, 0, scale, 0, 0);
  ground.lineCap = ground.lineJoin = 'round';

  ground.fillStyle = '#102d39';
  ground.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);
  const light = ground.createLinearGradient(0, 0, BOARD_SIZE, BOARD_SIZE);
  light.addColorStop(0, '#234f58');
  light.addColorStop(.5, '#193e49');
  light.addColorStop(1, '#204952');
  const span = size * cellSize;
  ground.fillStyle = light;
  ground.fillRect(MARGIN, MARGIN, span, span);

  for (let y = 0; y < size; y += 1) {
    for (let x = (y + 1) % 2; x < size; x += 2) {
      ground.fillStyle = '#9ec9ad09';
      ground.fillRect(MARGIN + x * cellSize, MARGIN + y * cellSize, cellSize, cellSize);
    }
  }

  const start = MARGIN + cellSize / 2;
  const exit = BOARD_SIZE - start;
  ground.save();
  ground.translate(start, start);
  ground.scale(cellSize / 100, cellSize / 100);
  paint(ground, landmark.stone, '#577f83', '#204652', 4);
  paint(ground, landmark.stoneLine, null, '#abd0c3', 2.6);
  ground.restore();

  ground.save();
  ground.translate(exit, exit);
  ground.scale(cellSize / 100, cellSize / 100);
  paint(ground, landmark.gate, '#e4aa56', '#483d3b', 5);
  paint(ground, landmark.arch, '#a96144', '#fff0ad', 3);
  paint(ground, landmark.gateLine, null, '#f7cd80', 4);
  ground.restore();

  // The same topology is stroked once per maze, never during a walk or bump.
  ground.strokeStyle = '#112f3c';
  ground.lineWidth = 5;
  ground.stroke(wallPath);
  ground.strokeStyle = '#9ccabc';
  ground.lineWidth = 2.8;
  ground.stroke(wallPath);

  // Quiet embossed dashes outside the entrance and exit paths.
  ground.fillStyle = '#5d8c8b';
  for (let x = 31; x < BOARD_SIZE - 30; x += 28) {
    ground.fillRect(x, 5, 8, 1.5);
    ground.fillRect(x, BOARD_SIZE - 6.5, 8, 1.5);
  }
}

const ink = '#382c3d';
const walker = {
  shadow: new Path2D('M-24 26Q0 16 24 26Q21 34 0 34Q-21 34-24 26Z'),
  cloak: new Path2D('M-7-5Q-15 0-14 10L-18 23Q-7 30 8 24L13 18L10 0Z'),
  light: new Path2D('M-9 0L-11 17Q-4 21 2 18L2 4Z'),
  head: new Path2D('M-16-19Q-15-32-1-33Q12-33 17-23Q20-8 6-5Q-5-2-12-8Z'),
  hair: new Path2D('M-15-23Q-12-34 0-34Q12-33 17-23L12-16L7-23L3-16L-2-21L-9-13L-15-18Z'),
  scarf: new Path2D('M-12-9L-6-5L10-7L11-2L-3 1L-17 7L-11-1Z'),
  face: new Path2D('M-7-16v2m11-3v2'),
  arm: new Path2D('M9 1Q15 8 21 1'),
  lanternHandle: new Path2D('M19-3Q23-9 27-3'),
  lantern: new Path2D('M19-4H27L30 2L28 11H18L16 2Z'),
  flame: new Path2D('M21 3Q22-1 25-1Q27 3 25 7H21Z'),
  tiny: new Path2D('M-15-30H15L30-15V15L15 30H-15L-30 15V-15Z'),
  tinyGlint: new Path2D('M-13-13L-8-18H7'),
};

function drawWalker(offsetX, offsetY, bumped, stride) {
  const x = MARGIN + (playerX + .5 + offsetX) * cellSize;
  const y = MARGIN + (playerY + .5 + offsetY) * cellSize;
  context.save();
  context.translate(x, y);
  context.scale(cellSize / 100, cellSize / 100);
  context.lineCap = context.lineJoin = 'round';
  const coat = bumped ? '#fbb597' : '#ee8e80';

  if (size === 25) {
    // A pink silhouette, not a second gold glint. Its edge clears the wall
    // stroke even at the peak of a blocked step.
    paint(context, walker.tiny, bumped ? '#ffc1dc' : '#ffa2ce', '#5f2548', 4);
    paint(context, walker.tinyGlint, null, '#fff1f4', 5);
    context.restore();
    return;
  }

  paint(context, walker.shadow, '#1028398c');
  context.rotate(facing * stride * .085);
  context.fillStyle = ink;
  context.fillRect(-11, 18 - 3 * stride, 7, 10);
  context.fillRect(2, 18 + 3 * stride, 7, 10);
  paint(context, walker.cloak, coat, ink, 3.5);
  paint(context, walker.light, '#ffb697');
  paint(context, walker.arm, null, ink, 4);
  paint(context, walker.lanternHandle, null, ink, 3);
  paint(context, walker.lantern, '#ffcb6b', ink, 3);
  paint(context, walker.flame, '#fff5c4');
  paint(context, walker.head, '#ffe0b5', ink, 3.5);
  paint(context, walker.hair, '#59404d', ink, 1.7);
  paint(context, walker.face, null, ink, 3.2);
  paint(context, walker.scarf, '#a34e58', ink, 1.8);
  context.restore();
}

function render(offsetX = 0, offsetY = 0, bumped = false, stride = 0) {
  context.drawImage(terrain, 0, 0, BOARD_SIZE, BOARD_SIZE);
  drawWalker(offsetX, offsetY, bumped, stride);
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
  stopMotion();
  size = nextSize;
  steps = 0;
  startTime = undefined;
  playerX = 0;
  playerY = 0;
  facing = 1;
  cellSize = (BOARD_SIZE - 2 * MARGIN) / size;
  maze = generateMaze(size);
  wallPath = buildWallPath();
  drawBoardArt();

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
    const AudioContext = getAudioContextConstructor();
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
  overlay.dataset.gameState = 'playing';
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
    const saved = Number(readStorageText(recordKey(size)));
    if (Number.isFinite(saved) && saved > 0) records.set(size, saved);
  } catch {
    // Kỷ lục vẫn được giữ trong phiên chơi.
  }
  if (!records.has(size) || elapsed < records.get(size)) {
    records.set(size, elapsed);
    try {
      writeStorageText(recordKey(size), String(elapsed));
    } catch {
      // Kỷ lục vẫn được giữ trong phiên chơi.
    }
  }
  updateRecord();

  state = 'won';
  overlay.dataset.gameState = 'result';
  directionPad.disabled = true;
  status.textContent = 'Bạn đã tìm được lối ra!';
  result.textContent = `Thời gian ${formatTime(elapsed)} · ${steps} bước`;
  startButton.textContent = 'Mê cung mới';
  startButton.setAttribute('aria-describedby', 'game-status game-result');
  overlay.hidden = false;
  startButton.focus({ preventScroll: true });
  beep();
}

function stopMotion() {
  cancelAnimationFrame(motionFrame);
  clearTimeout(bumpEnd);
}

function showMove(dx, dy, now, bumped) {
  if (reducedMotion.matches) {
    render(0, 0, bumped);
    if (bumped) bumpEnd = setTimeout(render, BUMP_MS);
    return;
  }
  const duration = bumped ? BUMP_MS : STEP_MS;
  // A legal step is already committed. The destination cell owns its animation;
  // a blocked step only leans from the current center, never through a wall.
  function animate(frameTime) {
    const progress = Math.max(0, Math.min(1, (frameTime - now) / duration));
    const impulse = Math.sin(progress * Math.PI);
    const offset = bumped ? impulse * .105 : impulse * .065;
    const stride = bumped ? 0 : impulse * (steps % 2 === 0 ? -1 : 1);
    render(dx * offset, dy * offset, bumped && progress < 1, stride);
    if (progress < 1) motionFrame = requestAnimationFrame(animate);
  }
  render(0, 0, bumped);
  motionFrame = requestAnimationFrame(animate);
}

function move(direction) {
  if (state !== 'playing') return false;
  const { dx, dy, wall } = directions[direction];
  const now = performance.now();
  stopMotion();
  if (maze[playerY][playerX] & wall) {
    showMove(dx, dy, now, true);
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
  if (dx) facing = dx;
  if (playerX === size - 1 && playerY === size - 1) {
    render();
    finish(now);
  } else showMove(dx, dy, now, false);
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

overlay.dataset.gameState = 'opening';
resetMaze(size);
