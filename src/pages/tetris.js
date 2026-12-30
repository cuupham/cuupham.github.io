import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import {
  createGame, move, rotate, tick, softDrop, hardDrop, dropDistance,
  dropInterval, COLS, ROWS,
} from '../features/tetris/tetris-game.js';
import { SWIPE_MIN_PX, bestKey, readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { createGameOverlay } from '../features/overlay/game-overlay.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';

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
const GHOST = 'rgba(232, 238, 247, 0.65)';

const canvas = document.getElementById('board-tetris');
const BOARD_WIDTH = COLS * CELL_PX;
const BOARD_HEIGHT = ROWS * CELL_PX;
const { ctx } = setupHiDpiCanvas(canvas, BOARD_WIDTH, BOARD_HEIGHT);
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
const pad = document.getElementById('direction-pad');
const modeSelect = document.getElementById('tetris-mode');
const pauseButton = document.getElementById('tetris-pause');

let gameState = createGame();
let best = readGameScore(BEST_KEY, Number.isFinite);
let started = false;
let paused = false;
let over = false;
let timer = null;
let touchStart = null;
let downTimer = null;
let practice = false;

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
  if (!practice && gameState.score > best) saveBest();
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
  ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
  ctx.strokeStyle = GRID_LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) {
    ctx.moveTo(c * CELL_PX + 0.5, 0);
    ctx.lineTo(c * CELL_PX + 0.5, BOARD_HEIGHT);
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.moveTo(0, r * CELL_PX + 0.5);
    ctx.lineTo(BOARD_WIDTH, r * CELL_PX + 0.5);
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

const gameOverlay = createGameOverlay({ overlay, title: overlayTitle, sub: overlaySub, action: overlayButton });

function stopSoftDrop() {
  if (downTimer !== null) {
    clearInterval(downTimer);
    downTimer = null;
  }
}

function updateControls() {
  pad.disabled = !started || paused || over;
  hardDropButton.disabled = pad.disabled;
  pauseButton.disabled = !started || over;
  pauseButton.textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
  if (pad.disabled) stopSoftDrop();
}

function stopTimer() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

function startTimer() {
  stopTimer();
  if (practice || !started || paused || over) return;
  timer = setInterval(() => {
    afterAction(tick(gameState)); // Cấp có thể tăng sau khi xóa hàng.
  }, dropInterval(gameState.level));
}

function newGame() {
  practice = modeSelect.value === 'practice';
  gameState = createGame();
  over = false;
  paused = false;
  started = false;
  stopTimer();
  updateControls();
  renderHud();
  renderBest();
  render();
  gameOverlay.hide();
  statusEl.textContent = 'Nhấn Bắt đầu để chơi Tetris.';
}

function startPlaying() {
  started = true;
  paused = false;
  updateControls();
  gameOverlay.hide();
  canvas.focus({ preventScroll: true });
  startTimer();
  statusEl.textContent = practice
    ? 'Luyện tập: khối chỉ rơi khi bạn điều khiển. Không lưu kỷ lục.'
    : 'Cổ điển: khối rơi nhanh dần theo cấp. Dùng các nút hoặc bàn phím để điều khiển.';
}

function endGame() {
  over = true;
  started = false;
  stopTimer();
  updateControls();
  statusEl.textContent = `Hết lượt. Điểm của bạn: ${gameState.score}.`;
  const recordMessage = practice ? 'Ván luyện không ghi kỷ lục.' : `Kỷ lục: ${best}.`;
  overlay.dataset.gameState = 'result';
  gameOverlay.show('Hết lượt', `Điểm của bạn: ${gameState.score}. ${recordMessage}`, 'Chơi lại');
}

function togglePause() {
  if (!started || over) return;
  paused = !paused;
  if (paused) {
    stopTimer();
    updateControls();
    statusEl.textContent = 'Đã tạm dừng.';
    overlay.dataset.gameState = 'interstitial';
    gameOverlay.show('Tạm dừng', `Điểm hiện tại: ${gameState.score}.`, 'Tiếp tục');
  } else {
    updateControls();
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
  const key = event.key.toLowerCase();
  // Native button activation can also repeat. When a drop ends the game,
  // the same held key must not activate the newly focused result button.
  if (event.repeat && (
    (event.target === hardDropButton && key === 'enter') ||
    (over && event.target === overlayButton && (key === 'enter' || key === ' '))
  )) {
    event.preventDefault();
    return;
  }
  if (!started || over) return;
  const action = KEY_ACTIONS[key];
  if (!action) return;
  // Only the focused board owns gameplay keys. P also works on the
  // two controls that explicitly pause or resume.
  const onPauseControl = event.target === pauseButton || (paused && event.target === overlayButton);
  if (event.target !== canvas && !(key === 'p' && onPauseControl)) return;
  if (event.repeat && key === 'p') return;
  event.preventDefault();
  if (event.repeat && action === doHardDrop) return;
  action();
});

/* Vuốt trên bàn chơi: trái/phải/xuống; chạm nhanh để xoay. */
canvas.addEventListener('touchstart', event => {
  touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });

canvas.addEventListener('touchcancel', () => { touchStart = null; });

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
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      stopSoftDrop();
      doSoftDrop();
      if (!pad.disabled) downTimer = setInterval(doSoftDrop, SOFT_DROP_REPEAT_MS);
    });
    button.addEventListener('pointerup', stopSoftDrop);
    button.addEventListener('pointerleave', stopSoftDrop);
    button.addEventListener('pointercancel', stopSoftDrop);
    button.addEventListener('click', event => {
      if (event.detail === 0) doSoftDrop();
    });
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
window.addEventListener('blur', stopSoftDrop);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && started && !paused && !over) togglePause();
});

newGame();
gameOverlay.show('Tetris', 'Xếp các khối rơi thành hàng ngang đầy để xóa hàng và ghi điểm. Đừng để khối chạm nóc.', 'Bắt đầu', null, { focus: false });
