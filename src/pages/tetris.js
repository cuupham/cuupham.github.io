import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import {
  createGame, move, rotate, tick, softDrop, hardDrop, dropDistance,
  dropInterval, COLS, ROWS,
} from '../features/tetris/tetris-game.js';
import { SWIPE_MIN_PX, bestKey, readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { taoGameOverlay } from '../features/overlay/game-overlay.js';

initThemeToggle();
initReveal();

const BEST_KEY = bestKey('tetris');
const CELL_PX = 30;
// Lặp lại rơi nhanh khi giữ nút Xuống trên mobile.
const SOFT_DROP_REPEAT_MS = 60;
// Số đo vẽ ô (px) — viền bóng ma, lề ô, vệt sáng trên ô thường.
const GHOST_LINE_WIDTH = 2;
const GHOST_INSET = 2;
const CELL_INSET = 1;
const CELL_HIGHLIGHT_HEIGHT = 5;
const CELL_HIGHLIGHT = 'rgba(255, 255, 255, 0.28)';

/** Màu từng loại khối, tông xanh navy / hồng pastel của site. */
const COLORS = {
  I: '#84b7eb',
  O: '#ffc93c',
  T: '#c86dd7',
  S: '#53b8a5',
  Z: '#ff5d8f',
  J: '#5b8def',
  L: '#ffc17b',
};
const BOARD_BG = '#102340';
const GRID_LINE = '#294462';
const GHOST = 'rgba(232, 238, 247, 0.35)';

const canvas = document.getElementById('board-tetris');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('game-status');
const overlay = document.getElementById('game-overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySub = document.getElementById('overlay-sub');
const overlayButton = document.getElementById('overlay-action');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const restartButton = document.getElementById('restart');
const hardDropButton = document.getElementById('hard-drop');
const pauseButton = document.getElementById('pause-toggle');
const pad = document.getElementById('direction-pad');

canvas.width = COLS * CELL_PX;
canvas.height = ROWS * CELL_PX;

let gameState = createGame();
let best = readGameScore(BEST_KEY, Number.isFinite);
let started = false;
let paused = false;
let over = false;
let timer = null;
let touchStart = null;
let downTimer = null;

function renderBest() {
  bestEl.textContent = String(best);
}

function saveBest() {
  writeGameRecord(BEST_KEY, gameState.score, Number.isFinite);
  best = Math.max(best, gameState.score, readGameScore(BEST_KEY, Number.isFinite));
  renderBest();
}

function renderHud() {
  scoreEl.textContent = String(gameState.score);
  linesEl.textContent = String(gameState.lines);
  levelEl.textContent = String(gameState.level);
  saveBest();
}

function drawCell(x, y, color, ghost = false) {
  const px = x * CELL_PX;
  const py = y * CELL_PX;
  if (ghost) {
    ctx.strokeStyle = GHOST;
    ctx.lineWidth = GHOST_LINE_WIDTH;
    ctx.strokeRect(px + GHOST_INSET, py + GHOST_INSET, CELL_PX - GHOST_INSET * 2, CELL_PX - GHOST_INSET * 2);
    return;
  }
  ctx.fillStyle = color;
  ctx.fillRect(px + CELL_INSET, py + CELL_INSET, CELL_PX - CELL_INSET * 2, CELL_PX - CELL_INSET * 2);
  ctx.fillStyle = CELL_HIGHLIGHT;
  ctx.fillRect(px + CELL_INSET, py + CELL_INSET, CELL_PX - CELL_INSET * 2, CELL_HIGHLIGHT_HEIGHT);
}

/** Vẽ bàn chơi: nền navy, lưới mờ, khối đã cố định, bóng khối đang rơi, khối đang rơi. */
function render() {
  ctx.fillStyle = BOARD_BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = GRID_LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) {
    ctx.moveTo(c * CELL_PX + 0.5, 0);
    ctx.lineTo(c * CELL_PX + 0.5, canvas.height);
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.moveTo(0, r * CELL_PX + 0.5);
    ctx.lineTo(canvas.width, r * CELL_PX + 0.5);
  }
  ctx.stroke();

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const type = gameState.board[r][c];
      if (type) drawCell(c, r, COLORS[type]);
    }
  }

  const { current } = gameState;
  if (!current) return;
  const ghostY = current.y + dropDistance(gameState);
  for (let r = 0; r < current.shape.length; r++) {
    for (let c = 0; c < current.shape[r].length; c++) {
      if (!current.shape[r][c]) continue;
      if (ghostY !== current.y) drawCell(current.x + c, ghostY + r, null, true);
      if (current.y + r >= 0) drawCell(current.x + c, current.y + r, COLORS[current.type]);
    }
  }
}

const gameOverlay = taoGameOverlay({ overlay, title: overlayTitle, sub: overlaySub, action: overlayButton });

function stopTimer() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

function stopSoftDrop() {
  if (downTimer !== null) {
    clearInterval(downTimer);
    downTimer = null;
  }
}

function startTimer() {
  stopTimer();
  timer = setInterval(() => {
    afterAction(tick(gameState)); // Cấp có thể tăng sau khi xóa hàng.
  }, dropInterval(gameState.level));
}

function syncControls() {
  pad.disabled = hardDropButton.disabled = !started || paused || over;
  pauseButton.disabled = !started || over;
  pauseButton.textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
}

function newGame() {
  gameState = createGame();
  over = false;
  paused = false;
  started = false;
  stopTimer();
  stopSoftDrop();
  syncControls();
  renderHud();
  renderBest();
  render();
  gameOverlay.hide();
  statusEl.textContent = 'Nhấn Bắt đầu để chơi Tetris.';
}

function startPlaying() {
  started = true;
  paused = false;
  syncControls();
  gameOverlay.hide();
  canvas.focus({ preventScroll: true });
  startTimer();
  statusEl.textContent = 'Dùng phím mũi tên hoặc WASD để di chuyển, Space để rơi ngay, P để tạm dừng.';
}

function endGame() {
  over = true;
  started = false;
  stopTimer();
  stopSoftDrop();
  syncControls();
  statusEl.textContent = `Hết lượt. Điểm của bạn: ${gameState.score}.`;
  gameOverlay.show('Hết lượt', `Điểm của bạn: ${gameState.score}. Kỷ lục: ${best}.`, 'Chơi lại');
}

function togglePause() {
  if (!started || over) return;
  paused = !paused;
  syncControls();
  if (paused) {
    stopTimer();
    stopSoftDrop();
    statusEl.textContent = 'Đã tạm dừng.';
    gameOverlay.show('Tạm dừng', `Điểm hiện tại: ${gameState.score}.`, 'Tiếp tục');
  } else {
    gameOverlay.hide();
    canvas.focus({ preventScroll: true });
    startTimer();
    statusEl.textContent = 'Tiếp tục chơi — dùng phím mũi tên hoặc WASD để di chuyển.';
  }
}

function afterAction(result) {
  renderHud();
  render();
  if (result === 'over') endGame();
  else if (result === 'locked') startTimer();
}

function doMove(dx) {
  if (!started || paused || over) return;
  if (move(gameState, dx)) render();
}

function doRotate() {
  if (!started || paused || over) return;
  if (rotate(gameState)) render();
}

function doSoftDrop() {
  if (!started || paused || over) return;
  afterAction(softDrop(gameState));
}

function doHardDrop() {
  if (!started || paused || over) return;
  hardDrop(gameState);
  afterAction(gameState.over ? 'over' : 'locked');
}

// Phím đã thường hóa: tra cứu bằng event.key.toLowerCase().
const KEY_ACTIONS = {
  arrowleft: () => doMove(-1),
  a: () => doMove(-1),
  arrowright: () => doMove(1),
  d: () => doMove(1),
  arrowdown: doSoftDrop,
  s: doSoftDrop,
  arrowup: doRotate,
  w: doRotate,
  x: doRotate,
  ' ': doHardDrop,
  p: togglePause,
};

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (!started || over) return;
  const action = KEY_ACTIONS[event.key.toLowerCase()];
  if (!action || event.defaultPrevented) return;
  if (action === togglePause) {
    if (event.repeat || (event.target !== canvas && !overlay.contains(event.target) && event.target !== pauseButton)) return;
  } else if (paused || event.target !== canvas) return;
  event.preventDefault();
  action();
});

/* Vuốt trên bàn chơi: trái/phải/xuống; chạm nhanh để xoay. */
canvas.addEventListener('touchstart', event => {
  touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });

canvas.addEventListener('touchend', event => {
  if (!touchStart) return;
  const dx = event.changedTouches[0].clientX - touchStart.x;
  const dy = event.changedTouches[0].clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) {
    doRotate();
    return;
  }
  if (Math.abs(dx) > Math.abs(dy)) {
    doMove(dx > 0 ? 1 : -1);
  } else if (dy > 0) {
    doSoftDrop();
  } else {
    doRotate();
  }
}, { passive: true });

/* Nút bấm trên màn hình cho mobile, theo mẫu direction-pad của game rắn. */
const PAD_ACTIONS = {
  left: () => doMove(-1),
  right: () => doMove(1),
  rotate: doRotate,
};

pad.querySelectorAll('[data-action]').forEach(button => {
  const action = button.dataset.action;
  if (action === 'down') {
    // Giữ nút Xuống để rơi nhanh liên tục.
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      if (!started || paused || over || downTimer !== null) return;
      doSoftDrop();
      if (started && !paused && !over) downTimer = setInterval(doSoftDrop, SOFT_DROP_REPEAT_MS);
    });
    button.addEventListener('pointerup', stopSoftDrop);
    button.addEventListener('pointerleave', stopSoftDrop);
    button.addEventListener('pointercancel', stopSoftDrop);
    return;
  }
  button.addEventListener('click', () => {
    PAD_ACTIONS[action]?.();
  });
});

overlayButton.addEventListener('click', () => {
  if (paused) {
    togglePause();
    return;
  }
  newGame();
  startPlaying();
});

restartButton.addEventListener('click', () => {
  newGame();
  startPlaying();
});

hardDropButton.addEventListener('click', doHardDrop);
pauseButton.addEventListener('click', togglePause);

newGame();
gameOverlay.show('Tetris', 'Xếp các khối rơi thành hàng ngang đầy để xóa hàng và ghi điểm. Đừng để khối chạm nóc.', 'Bắt đầu');
