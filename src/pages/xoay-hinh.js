import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:xoay-hinh:best';
const SIZE = 3;
const TILE_SIZE = 120;
const game = document.querySelector('.xoay-hinh-game');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const board = document.querySelector('#board');
const tiles = [...board.querySelectorAll('button')];
const overlay = document.querySelector('#game-overlay');
const title = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const status = document.querySelector('#puzzle-status');
const start = document.querySelector('#start');
const shuffle = document.querySelector('#shuffle');
const movesOutput = document.querySelector('#moves');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');
const directions = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

let best = loadBest();
let initialTurns = [];
let turns = Array(tiles.length).fill(0);
let moves = 0;
let startedAt = 0;
let timer;
let audio;

function loadBest() {
  try {
    const value = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(value) && value > 0) return value;
  } catch {}
  return Infinity;
}

function drawPicture() {
  const picture = document.createElement('canvas');
  const { ctx: context, dpr } = setupHiDpiCanvas(picture, SIZE * TILE_SIZE, SIZE * TILE_SIZE);

  function shape(color, points) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.closePath();
    context.fill();
  }

  function ellipse(color, x, y, radiusX, radiusY = radiusX) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
    context.fill();
  }

  function rect(color, x, y, width, height) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }

  const sky = context.createLinearGradient(0, 0, 0, 216);
  sky.addColorStop(0, '#6bb9d8');
  sky.addColorStop(1, '#f7e2b3');
  rect(sky, 0, 0, 360, 360);

  ellipse('#ffe8a0', 226, 91, 43);
  ellipse('#ffd275', 226, 91, 35);
  ellipse('#f9f1d9', 60, 72, 54, 12);
  ellipse('#f9f1d9', 47, 63, 22, 14);
  ellipse('#f9f1d9', 74, 58, 19, 16);
  ellipse('#f9f1d9', 328, 52, 42, 9);
  ellipse('#f9f1d9', 323, 43, 18, 12);

  shape('#779c9c', [[0, 167], [47, 107], [119, 183], [174, 142], [241, 182], [314, 111], [360, 154], [360, 282], [0, 282]]);
  shape('#f3ead3', [[27, 132], [47, 107], [73, 134], [52, 128], [45, 135], [40, 128]]);
  shape('#f3ead3', [[291, 133], [314, 111], [337, 132], [315, 127], [308, 133], [304, 127]]);
  ellipse('#8aaf71', 76, 254, 230, 62);
  ellipse('#6b9c6a', 284, 275, 210, 80);
  ellipse('#477c5a', 135, 371, 282, 114);

  context.fillStyle = '#efc68a';
  context.beginPath();
  context.moveTo(159, 237);
  context.lineTo(183, 237);
  context.bezierCurveTo(166, 287, 248, 298, 288, 360);
  context.lineTo(195, 360);
  context.bezierCurveTo(210, 322, 133, 283, 159, 237);
  context.fill();

  rect('#8e4f46', 188, 139, 18, 42);
  rect('#f2ce96', 99, 175, 123, 73);
  shape('#a65348', [[83, 181], [151, 126], [237, 181]]);
  shape('#cb7257', [[90, 174], [151, 126], [173, 141], [131, 174]]);
  rect('#794f49', 153, 204, 25, 44);
  ellipse('#f5d695', 171, 227, 2.5);
  rect('#6b5353', 110, 194, 28, 29);
  rect('#8cc3ca', 114, 198, 20, 21);
  rect('#f8e7bd', 123, 198, 2, 21);
  rect('#6b5353', 192, 194, 20, 21);
  rect('#8cc3ca', 195, 197, 14, 15);

  shape('#735844', [[301, 188], [314, 184], [320, 269], [300, 269]]);
  ellipse('#3c765f', 310, 182, 38, 45);
  ellipse('#539369', 295, 172, 27, 34);
  ellipse('#68a372', 311, 155, 23, 27);
  for (const [x, y] of [[296, 157], [322, 177], [301, 196], [332, 198]]) {
    ellipse('#f0a16e', x, y, 4);
  }

  for (const [x, y, color] of [
    [19, 264, '#fff0b3'], [48, 302, '#ffd17c'], [79, 280, '#f2aa92'],
    [104, 337, '#fff0b3'], [43, 338, '#f2aa92'], [137, 301, '#ffd17c'],
    [267, 279, '#fff0b3'], [298, 314, '#f2aa92'], [337, 288, '#ffd17c'],
    [328, 344, '#fff0b3'], [16, 224, '#ffd17c'],
  ]) {
    rect('#34684e', x - 1, y, 2, 9);
    ellipse(color, x, y, 5, 3);
    ellipse(color, x, y, 3, 5);
    ellipse('#a65e49', x, y, 2);
  }

  tiles.forEach((tile, index) => {
    const canvas = tile.querySelector('canvas');
    const x = (index % SIZE) * TILE_SIZE;
    const y = Math.floor(index / SIZE) * TILE_SIZE;
    const { ctx: tileContext } = setupHiDpiCanvas(canvas, TILE_SIZE, TILE_SIZE, dpr);
    tileContext.drawImage(picture, x * dpr, y * dpr, TILE_SIZE * dpr, TILE_SIZE * dpr, 0, 0, TILE_SIZE, TILE_SIZE);
  });
}

function updateTile(index) {
  const tile = tiles[index];
  const angle = turns[index] * 90;
  const row = Math.floor(index / SIZE) + 1;
  const column = index % SIZE + 1;
  tile.style.setProperty('--angle', `${angle}deg`);
  tile.setAttribute('aria-label', `Ô hàng ${row}, cột ${column}, góc xoay ${angle} độ`);
}

function focusTile(index) {
  tiles.forEach((tile, position) => {
    tile.tabIndex = position === index ? 0 : -1;
  });
  tiles[index].focus({ preventScroll: true });
}

function unlockAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

function beep(pitch, endPitch, duration, delay = 0) {
  if (audio?.state !== 'running') return;
  const begins = audio.currentTime + delay;
  const ends = begins + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(pitch, begins);
  oscillator.frequency.exponentialRampToValueAtTime(endPitch, ends);
  gain.gain.setValueAtTime(.09, begins);
  gain.gain.exponentialRampToValueAtTime(.001, ends);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(begins);
  oscillator.stop(ends);
}

function updateTime() {
  const seconds = Math.floor((performance.now() - startedAt) / 1000);
  timeOutput.value = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function showBest() {
  bestOutput.value = Number.isFinite(best) ? best : '—';
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = playArea.getBoundingClientRect();
  if (top >= topEdge - .25 && bottom <= window.innerHeight + .25) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function beginGame() {
  unlockAudio();
  clearInterval(timer);
  const scramble = tiles.map(() => Math.floor(Math.random() * 4));
  if (scramble.every(turn => turn === 0)) scramble[0] = 1;
  if (scramble.every((turn, index) => turn === initialTurns[index])) {
    scramble[0] = (scramble[0] % 3) + 1;
  }
  initialTurns = scramble;
  turns = [...scramble];
  moves = 0;
  movesOutput.value = moves;
  best = Math.min(best, loadBest());
  showBest();

  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  shuffle.hidden = false;
  status.textContent = 'Đang chơi.';
  tiles.forEach((tile, index) => {
    updateTile(index);
    tile.disabled = false;
  });
  focusTile(0);
  showPlayDeck();
  startedAt = performance.now();
  updateTime();
  timer = window.setInterval(updateTime, 250);
}

function finishGame() {
  clearInterval(timer);
  updateTime();
  best = Math.min(best, loadBest(), moves);
  showBest();
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}

  beep(523, 659, .12, .1);
  beep(659, 880, .2, .23);
  playArea.dataset.phase = 'won';
  status.textContent = 'Bạn đã ghép xong bức tranh!';
  title.textContent = 'Hoàn thành!';
  summary.textContent = `${moves} lần xoay · ${timeOutput.value}`;
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  shuffle.hidden = true;
  tiles.forEach(tile => { tile.disabled = true; });
  start.focus({ preventScroll: true });
  showPlayDeck();
}

tiles.forEach((tile, index) => {
  tile.addEventListener('click', () => {
    if (playArea.dataset.phase !== 'playing') return;
    focusTile(index);
    turns[index] = (turns[index] + 1) % 4;
    moves++;
    movesOutput.value = moves;
    updateTile(index);
    beep(440, 540, .08);
    if (turns.every(turn => turn === 0)) finishGame();
  });

  tile.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    const [rowStep, columnStep] = directions[event.key];
    const row = Math.floor(index / SIZE) + rowStep;
    const column = index % SIZE + columnStep;
    if (row >= 0 && row < SIZE && column >= 0 && column < SIZE) {
      focusTile(row * SIZE + column);
    }
  });
});

start.addEventListener('click', beginGame);
shuffle.addEventListener('click', beginGame);

document.addEventListener('fullscreenchange', () => {
  if (playArea.dataset.phase !== 'ready') requestAnimationFrame(showPlayDeck);
});

drawPicture();
showBest();
