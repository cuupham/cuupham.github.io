import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { newGame as createBoard, slide, spawnTile, hasTileAtLeast, canMove, SIZE } from '../features/game-2048/game-2048.js';
import { SWIPE_MIN_PX, bestKey, readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { taoGameOverlay } from '../features/overlay/game-overlay.js';

initThemeToggle();
initReveal();

const BEST_KEY = bestKey('2048');
// Ô cần đạt để thắng.
const WIN_TILE_VALUE = 2048;

const tilesLayer = document.getElementById('tiles-2048');
const statusEl = document.getElementById('game-status');
const overlay = document.getElementById('game-overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySub = document.getElementById('overlay-sub');
const overlayButton = document.getElementById('overlay-action');
const overlaySecondary = document.getElementById('overlay-secondary');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const restartButton = document.getElementById('restart');
const boardEl = document.getElementById('board-2048');

let board = createBoard();
let score = 0;
let best = readGameScore(BEST_KEY, Number.isFinite);
let started = false;
let won = false;
let awaitingContinue = false;
let over = false;
let tileElements = new Map();
let touchStart = null;

function renderBest() {
  bestEl.textContent = String(best);
}

function saveBest() {
  writeGameRecord(BEST_KEY, score, Number.isFinite);
  best = Math.max(best, score, readGameScore(BEST_KEY, Number.isFinite));
  renderBest();
}

const gameOverlay = taoGameOverlay({ overlay, title: overlayTitle, sub: overlaySub, action: overlayButton, secondary: overlaySecondary });

/** Vẽ lại các ô: mỗi ô giữ nguyên phần tử DOM theo id để trượt mượt. */
function render(newIds = new Set(), mergedIds = new Set()) {
  const seen = new Set();
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const tile = board[r][c];
      if (!tile) continue;
      seen.add(tile.id);
      let element = tileElements.get(tile.id);
      if (!element) {
        element = document.createElement('div');
        element.className = 'tile-2048';
        element.innerHTML = '<div class="tile-2048-inner"></div>';
        tilesLayer.appendChild(element);
        tileElements.set(tile.id, element);
      }
      element.dataset.value = String(tile.value);
      element.style.transform = `translate(${c * 100}%, ${r * 100}%)`;
      element.querySelector('.tile-2048-inner').textContent = String(tile.value);
      element.classList.toggle('is-new', newIds.has(tile.id));
      element.classList.toggle('is-merged', mergedIds.has(tile.id));
    }
  }
  for (const [id, element] of tileElements) {
    if (!seen.has(id)) {
      element.remove();
      tileElements.delete(id);
    }
  }
}

function newGame() {
  board = createBoard();
  score = 0;
  won = false;
  awaitingContinue = false;
  over = false;
  started = false;
  tileElements.clear();
  tilesLayer.innerHTML = '';
  scoreEl.textContent = '0';
  renderBest();
  render();
  gameOverlay.hide();
  statusEl.textContent = 'Nhấn Bắt đầu, rồi dùng phím mũi tên hoặc vuốt để trượt các ô.';
}

function move(direction) {
  if (!started || over || awaitingContinue) return;
  const result = slide(board, direction);
  if (!result.moved) return;
  board = result.board;
  score += result.gained;
  scoreEl.textContent = String(score);
  saveBest();
  const spawned = spawnTile(board);
  render(
    new Set(spawned ? [spawned.tile.id] : []),
    new Set(result.merged),
  );
  const hasMoves = canMove(board);
  if (!won && hasTileAtLeast(board, WIN_TILE_VALUE)) {
    won = true;
    awaitingContinue = hasMoves;
    over = !hasMoves;
    statusEl.textContent = hasMoves ? `Bạn đã đạt ${WIN_TILE_VALUE}!` : `Bạn đã đạt ${WIN_TILE_VALUE} và hết nước đi.`;
    showPhase('end', 'Bạn thắng!', `Bạn đã ghép được ô ${WIN_TILE_VALUE} với ${score} điểm.`, 'Chơi lại', hasMoves ? 'Chơi tiếp' : null);
    return;
  }
  if (!hasMoves) {
    over = true;
    statusEl.textContent = `Hết nước đi. Điểm của bạn: ${score}.`;
    showPhase('end', 'Hết nước đi!', `Điểm của bạn: ${score}.`, 'Chơi lại');
  }
}

// Key đã thường hóa: tra cứu bằng event.key.toLowerCase().
const KEY_DIRECTIONS = {
  arrowleft: 'left', arrowright: 'right', arrowup: 'up', arrowdown: 'down',
  a: 'left', d: 'right', w: 'up', s: 'down',
};

boardEl.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
  const direction = KEY_DIRECTIONS[event.key.toLowerCase()];
  if (!direction) return;
  if (!started || over || awaitingContinue) return;
  event.preventDefault();
  move(direction);
});

boardEl.addEventListener('touchstart', event => {
  touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });

boardEl.addEventListener('touchend', event => {
  if (!touchStart) return;
  const dx = event.changedTouches[0].clientX - touchStart.x;
  const dy = event.changedTouches[0].clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) return;
  const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  move(direction);
}, { passive: true });

boardEl.addEventListener('touchcancel', () => { touchStart = null; });

function showPhase(phase, ...args) {
  overlay.dataset.overlayPhase = phase;
  gameOverlay.show(...args);
}

overlayButton.addEventListener('click', () => {
  newGame();
  startPlaying();
});

overlaySecondary.addEventListener('click', () => {
  if (!awaitingContinue) return;
  awaitingContinue = false;
  gameOverlay.hide();
  boardEl.focus({ preventScroll: true });
  statusEl.textContent = 'Chơi tiếp — ghép lên cao hơn nữa.';
});

restartButton.addEventListener('click', () => {
  newGame();
  startPlaying();
});

function startPlaying() {
  started = true;
  boardEl.focus({ preventScroll: true });
  statusEl.textContent = 'Dùng phím mũi tên, WASD hoặc vuốt để trượt các ô.';
}

newGame();
showPhase('opening', '2048', `Trượt các ô để ghép hai số giống nhau thành số lớn hơn. Đạt ${WIN_TILE_VALUE} để thắng.`, 'Bắt đầu');
