import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import {
  createGame, move, rotate, tick, softDrop, hardDrop, dropDistance,
  dropInterval, COLS, ROWS,
} from '../features/tetris/tetris-game.js';

initThemeToggle();
initReveal();

const BEST_KEY = 'tobirift-tetris-best';
const SWIPE_MIN_PX = 24;
const CELL = 30;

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
const pad = document.getElementById('direction-pad');

canvas.width = COLS * CELL;
canvas.height = ROWS * CELL;

let game = createGame();
let best = 0;
let started = false;
let paused = false;
let over = false;
let timer = null;
let touchStart = null;
let downTimer = null;

try {
  best = Number(localStorage.getItem(BEST_KEY)) || 0;
} catch {
  best = 0;
}

function renderBest() {
  bestEl.textContent = String(best);
}

function saveBest() {
  if (game.score <= best) return;
  best = game.score;
  renderBest();
  try {
    localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Bộ nhớ cục bộ không dùng được thì vẫn giữ kỷ lục cho phiên hiện tại.
  }
}

function renderHud() {
  scoreEl.textContent = String(game.score);
  linesEl.textContent = String(game.lines);
  levelEl.textContent = String(game.level);
  saveBest();
}

function drawCell(x, y, color, ghost = false) {
  const px = x * CELL;
  const py = y * CELL;
  if (ghost) {
    ctx.strokeStyle = GHOST;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 2, py + 2, CELL - 4, CELL - 4);
    return;
  }
  ctx.fillStyle = color;
  ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(px + 1, py + 1, CELL - 2, 5);
}

/** Vẽ bàn chơi: nền navy, lưới mờ, khối đã cố định, bóng khối đang rơi, khối đang rơi. */
function render() {
  ctx.fillStyle = BOARD_BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = GRID_LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) {
    ctx.moveTo(c * CELL + 0.5, 0);
    ctx.lineTo(c * CELL + 0.5, canvas.height);
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.moveTo(0, r * CELL + 0.5);
    ctx.lineTo(canvas.width, r * CELL + 0.5);
  }
  ctx.stroke();

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const type = game.board[r][c];
      if (type) drawCell(c, r, COLORS[type]);
    }
  }

  const { current } = game;
  if (!current) return;
  const ghostY = current.y + dropDistance(game);
  for (let r = 0; r < current.shape.length; r++) {
    for (let c = 0; c < current.shape[r].length; c++) {
      if (!current.shape[r][c]) continue;
      if (ghostY !== current.y) drawCell(current.x + c, ghostY + r, null, true);
      if (current.y + r >= 0) drawCell(current.x + c, current.y + r, COLORS[current.type]);
    }
  }
}

function showOverlay(title, sub, buttonLabel) {
  overlayTitle.textContent = title;
  overlaySub.textContent = sub;
  overlayButton.textContent = buttonLabel;
  overlay.hidden = false;
  overlayButton.focus();
}

function hideOverlay() {
  overlay.hidden = true;
}

function stopTimer() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

function startTimer() {
  stopTimer();
  timer = setInterval(() => {
    const result = tick(game);
    renderHud();
    render();
    if (result === 'over') endGame();
    else if (result === 'locked') startTimer(); // Cấp có thể tăng sau khi xóa hàng.
  }, dropInterval(game.level));
}

function newGame() {
  game = createGame();
  over = false;
  paused = false;
  started = false;
  stopTimer();
  pad.disabled = true;
  renderHud();
  renderBest();
  render();
  hideOverlay();
  statusEl.textContent = 'Nhấn Bắt đầu để chơi Tetris.';
}

function startPlaying() {
  started = true;
  paused = false;
  pad.disabled = false;
  hideOverlay();
  startTimer();
  statusEl.textContent = 'Dùng phím mũi tên hoặc WASD để di chuyển, Space để rơi ngay, P để tạm dừng.';
}

function endGame() {
  over = true;
  started = false;
  stopTimer();
  pad.disabled = true;
  statusEl.textContent = `Hết lượt. Điểm của bạn: ${game.score}.`;
  showOverlay('Hết lượt', `Điểm của bạn: ${game.score}. Kỷ lục: ${best}.`, 'Chơi lại');
}

function togglePause() {
  if (!started || over) return;
  paused = !paused;
  if (paused) {
    stopTimer();
    pad.disabled = true;
    statusEl.textContent = 'Đã tạm dừng.';
    showOverlay('Tạm dừng', `Điểm hiện tại: ${game.score}.`, 'Tiếp tục');
  } else {
    pad.disabled = false;
    hideOverlay();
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
  if (move(game, dx)) render();
}

function doRotate() {
  if (!started || paused || over) return;
  if (rotate(game)) render();
}

function doSoftDrop() {
  if (!started || paused || over) return;
  afterAction(softDrop(game));
}

function doHardDrop() {
  if (!started || paused || over) return;
  afterAction(hardDrop(game));
}

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (!started || over) return;
  const key = event.key;
  if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
    event.preventDefault();
    doMove(-1);
  } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
    event.preventDefault();
    doMove(1);
  } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
    event.preventDefault();
    doSoftDrop();
  } else if (key === 'ArrowUp' || key === 'w' || key === 'W' || key === 'x' || key === 'X') {
    event.preventDefault();
    doRotate();
  } else if (key === ' ') {
    event.preventDefault();
    doHardDrop();
  } else if (key === 'p' || key === 'P') {
    event.preventDefault();
    togglePause();
  }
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
pad.querySelectorAll('[data-action]').forEach(button => {
  const action = button.dataset.action;
  if (action === 'down') {
    // Giữ nút Xuống để rơi nhanh liên tục.
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      doSoftDrop();
      downTimer = setInterval(doSoftDrop, 60);
    });
    const stopDown = () => {
      if (downTimer !== null) {
        clearInterval(downTimer);
        downTimer = null;
      }
    };
    button.addEventListener('pointerup', stopDown);
    button.addEventListener('pointerleave', stopDown);
    button.addEventListener('pointercancel', stopDown);
    return;
  }
  button.addEventListener('click', () => {
    if (action === 'left') doMove(-1);
    else if (action === 'right') doMove(1);
    else if (action === 'rotate') doRotate();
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

newGame();
showOverlay('Tetris', 'Xếp các khối rơi thành hàng ngang đầy để xóa hàng và ghi điểm. Đừng để khối chạm nóc.', 'Bắt đầu');
