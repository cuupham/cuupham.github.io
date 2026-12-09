import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { bestKey, readGameRecord, writeGameRecord } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.truot-so');
const board = game.querySelector('#board');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const start = game.querySelector('#start');
const actions = game.querySelector('.game-actions');
const shuffle = game.querySelector('#shuffle');
const replay = game.querySelector('#replay');
const scoreOutput = game.querySelector('#score');
const timeOutput = game.querySelector('#time');
const bestScoreOutput = game.querySelector('#best-score');
const bestTimeOutput = game.querySelector('#best-time');

const size = 4;
const cellCount = size * size;
const goal = Array.from({ length: cellCount }, (_, index) => (index + 1) % cellCount);
const directions = new Map([
  ['ArrowUp', [-1, 0]],
  ['ArrowDown', [1, 0]],
  ['ArrowLeft', [0, -1]],
  ['ArrowRight', [0, 1]],
]);
const storageKey = bestKey('truot-so');

let best = readBest();
let startingLayout = shuffledLayout();
let layout = startingLayout.slice();
let empty = layout.indexOf(0);
let moves = 0;
let startedAt = 0;
let timer;
let running = false;

const cells = goal.map((_, index) => {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.tabIndex = -1;
  cell.className = 'truot-so-tile';
  cell.addEventListener('click', () => moveTile(index));
  return cell;
});
board.append(...cells);

function readBest() {
  const record = readGameRecord(storageKey);
  if (Number.isSafeInteger(record?.moves) && record.moves > 0 &&
      Number.isSafeInteger(record.elapsed) && record.elapsed >= 0) {
    return record;
  }
  return { moves: Infinity, elapsed: Infinity };
}

function formatTime(elapsed) {
  const tenths = Math.floor(elapsed / 100);
  const minutes = String(Math.floor(tenths / 600)).padStart(2, '0');
  const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
  return `${minutes}:${seconds},${tenths % 10}`;
}

function renderBest() {
  bestScoreOutput.value = Number.isFinite(best.moves) ? best.moves : '—';
  bestTimeOutput.value = Number.isFinite(best.elapsed) ? formatTime(best.elapsed) : '—';
}

function neighbor(index, rowOffset, columnOffset) {
  const row = Math.floor(index / size) + rowOffset;
  const column = index % size + columnOffset;
  if (row < 0 || row >= size || column < 0 || column >= size) return -1;
  return row * size + column;
}

function neighbors(index) {
  return Array.from(directions.values(), offset => neighbor(index, ...offset))
    .filter(position => position !== -1);
}

function sameLayout(first, second) {
  return first.every((tile, index) => tile === second[index]);
}

function shuffledLayout(previousLayout = goal) {
  const tiles = goal.slice();
  let blank = cellCount - 1;
  let previousBlank = -1;

  // Đi 17 nước hợp lệ từ bàn đã giải để có lời giải và ô trống không về vị trí đích.
  // Nếu trùng bàn cũ, đi thêm hai nước không quay đầu để có bàn mới.
  for (let step = 0; step < 19; step += 1) {
    if (step === 17 && !sameLayout(tiles, previousLayout)) break;
    const choices = neighbors(blank).filter(position => position !== previousBlank);
    const next = choices[Math.floor(Math.random() * choices.length)];
    tiles[blank] = tiles[next];
    tiles[next] = 0;
    previousBlank = blank;
    blank = next;
  }
  return tiles;
}

function renderBoard() {
  const movable = neighbors(empty);
  cells.forEach((cell, index) => {
    const tile = layout[index];
    cell.textContent = tile || '';
    cell.disabled = tile === 0;
    cell.setAttribute('aria-disabled', String(!movable.includes(index)));
    if (tile === 0) cell.setAttribute('aria-hidden', 'true');
    else cell.removeAttribute('aria-hidden');
  });
}

function renderTime() {
  timeOutput.value = formatTime(performance.now() - startedAt);
}

function startRound() {
  clearInterval(timer);
  layout = startingLayout.slice();
  empty = layout.indexOf(0);
  moves = 0;
  startedAt = performance.now();
  running = true;
  scoreOutput.value = moves;
  timeOutput.value = formatTime(0);
  renderBoard();
  overlay.hidden = true;
  actions.hidden = false;
  replay.hidden = false;
  board.inert = false;
  board.focus({ preventScroll: true });
  timer = setInterval(renderTime, 100);
}

function finishRound() {
  const elapsed = Math.floor(performance.now() - startedAt);
  running = false;
  clearInterval(timer);
  timeOutput.value = formatTime(elapsed);

  const saved = readBest();
  best = {
    moves: Math.min(best.moves, saved.moves, moves),
    elapsed: Math.min(best.elapsed, saved.elapsed, elapsed),
  };
  writeGameRecord(storageKey, best);
  renderBest();

  board.inert = true;
  replay.hidden = true;
  status.textContent = `Bạn thắng! ${moves} bước trong ${timeOutput.value}.`;
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  start.focus({ preventScroll: true });
}

function moveTile(index) {
  if (!running || !neighbors(empty).includes(index)) return;
  layout[empty] = layout[index];
  layout[index] = 0;
  empty = index;
  moves += 1;
  scoreOutput.value = moves;
  board.focus({ preventScroll: true });
  renderBoard();
  if (sameLayout(layout, goal)) finishRound();
}

start.addEventListener('click', startRound);
replay.addEventListener('click', startRound);
shuffle.addEventListener('click', () => {
  startingLayout = shuffledLayout(startingLayout);
  startRound();
});
board.addEventListener('keydown', event => {
  if (!running || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = directions.get(event.key);
  if (!direction) return;
  event.preventDefault();
  const [row, column] = direction;
  moveTile(neighbor(empty, -row, -column));
});

renderBest();
renderBoard();
status.textContent = 'Xếp 1–15, chừa ô trống ở góc dưới phải.';
start.disabled = false;
