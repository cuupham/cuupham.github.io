import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const levels = {
  de: { rows: 9, columns: 9, mines: 10 },
  vua: { rows: 16, columns: 16, mines: 40 },
  kho: { rows: 16, columns: 30, mines: 99 },
};

const directions = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

const game = document.querySelector('.do-min');
const board = game.querySelector('#board');
const boardScroller = board.parentElement;
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const start = game.querySelector('#start');
const flagCount = game.querySelector('#mine-count');
const timer = game.querySelector('#timer');
const bestTime = game.querySelector('#best-time');
const soundToggle = game.querySelector('#sound-toggle');
const levelButtons = game.querySelectorAll('[data-level]');
const inputButtons = game.querySelectorAll('[data-mine-action]');
const records = new Map();

let level = 'de';
let inputMode = 'reveal';
let cells = [];
let cursor = 0;
let flags = 0;
let safeRemaining = 0;
let startedAt = null;
let timerId;
let touchPress;
let suppressClick = false;
let soundEnabled = true;
let audio;

const panNav = document.createElement('div');
panNav.className = 'mine-board-nav';
panNav.setAttribute('role', 'group');
panNav.setAttribute('aria-label', 'Cuộn bàn dò mìn');
panNav.hidden = true;
const visibleColumns = document.createElement('span');
visibleColumns.setAttribute('aria-live', 'polite');

function makePanButton(label, symbol, direction) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = symbol;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-controls', board.id);
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    const step = columnStep();
    const columnsPerPan = Math.max(1, Math.floor(boardScroller.clientWidth / step) - 1);
    boardScroller.scrollLeft = (Math.round(boardScroller.scrollLeft / step) + direction * columnsPerPan) * step;
  });
  return button;
}

const panLeft = makePanButton('Xem các cột bên trái', '←', -1);
const panRight = makePanButton('Xem các cột bên phải', '→', 1);
panNav.append(panLeft, visibleColumns, panRight);
boardScroller.parentElement.before(panNav);

function columnStep() {
  return cells[1].button.offsetLeft - cells[0].button.offsetLeft;
}

function updatePanNav() {
  const { clientWidth, scrollWidth, scrollLeft } = boardScroller;
  const travel = scrollWidth - clientWidth;
  panNav.hidden = travel <= 0;
  if (panNav.hidden) return;

  const step = columnStep();
  const total = levels[level].columns;
  const { offsetLeft: inset, offsetWidth: cellWidth } = cells[0].button;
  const first = Math.max(1, Math.ceil((scrollLeft - inset) / step) + 1);
  const last = Math.min(total, Math.floor((scrollLeft + clientWidth - inset - cellWidth) / step) + 1);
  const label = `Cột ${first}–${last} / ${total} · Vuốt để cuộn bàn`;
  if (visibleColumns.textContent !== label) visibleColumns.textContent = label;
  panLeft.setAttribute('aria-disabled', String(scrollLeft <= 0));
  panRight.setAttribute('aria-disabled', String(scrollLeft >= travel - 1));
}

boardScroller.addEventListener('scroll', updatePanNav, { passive: true });
const boardResize = new ResizeObserver(updatePanNav);
boardResize.observe(boardScroller);
boardResize.observe(board);

function beep(frequency, duration = 0.08) {
  if (!soundEnabled) return;
  try {
    const AudioContext = getAudioContextConstructor();
    if (!AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  } catch {
    // Trình duyệt có thể không cho phép phát âm thanh.
  }
}

function recordKey() {
  return `tobirift-do-min-best-${level}`;
}

function readBest() {
  if (!records.has(level)) {
    let best = null;
    try {
      const saved = readStorageText(recordKey());
      const seconds = Number(saved);
      if (saved !== null && Number.isSafeInteger(seconds) && seconds > 0) best = seconds;
    } catch {}
    records.set(level, best);
  }
  return records.get(level);
}

function secondsLabel(seconds) {
  return `${seconds} giây`;
}

function updateBest() {
  const best = readBest();
  bestTime.value = best === null ? '—' : secondsLabel(best);
}

function updateTimer() {
  const seconds = Math.floor((performance.now() - startedAt) / 1000);
  const label = secondsLabel(seconds);
  if (timer.value !== label) timer.value = label;
  return seconds;
}

function updateFlagCount() {
  flagCount.value = flags + '/' + levels[level].mines;
}

function resetBoard() {
  clearInterval(timerId);
  cancelTouchPress();
  startedAt = null;
  suppressClick = false;
  cursor = 0;
  flags = 0;

  const { rows, columns, mines } = levels[level];
  safeRemaining = rows * columns - mines;
  game.dataset.difficulty = level;
  board.style.setProperty('--columns', columns);
  board.inert = true;
  updateFlagCount();
  timer.value = secondsLabel(0);
  updateBest();

  const fragment = document.createDocumentFragment();
  cells = Array.from({ length: rows * columns }, (_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mine-cell';
    button.dataset.cell = index;
    button.tabIndex = index === 0 ? 0 : -1;
    const row = Math.floor(index / columns);
    const column = index % columns;
    const cell = {
      button, row, column, mine: false, adjacent: 0, state: 'hidden',
    };
    renderCell(cell, 'hidden');
    fragment.append(button);
    return cell;
  });
  board.replaceChildren(fragment);
  boardScroller.scrollTo(0, 0);
  updatePanNav();
}

function renderCell(cell, state) {
  const { button, row, column, adjacent } = cell;
  const position = `Hàng ${row + 1}, cột ${column + 1}`;
  cell.state = state;
  button.dataset.state = state;

  const appearances = {
    hidden: ['', 'chưa mở'],
    flag: ['⚑', 'đã cắm cờ'],
    open: adjacent === 0 ? ['', 'ô trống'] : [adjacent, `${adjacent} mìn lân cận`],
    mine: ['✹', 'có mìn'],
    wrong: ['×', 'cắm cờ nhầm'],
  };
  const [symbol, label] = appearances[state];
  button.textContent = symbol;
  button.setAttribute('aria-label', `${position}, ${label}`);
}

function neighbors({ row, column }) {
  const { rows, columns } = levels[level];
  const adjacent = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r += 1) {
    for (let c = Math.max(0, column - 1); c <= Math.min(columns - 1, column + 1); c += 1) {
      if (r !== row || c !== column) adjacent.push(cells[r * columns + c]);
    }
  }
  return adjacent;
}

function placeMines(firstCell) {
  const safe = new Set([firstCell, ...neighbors(firstCell)]);
  const candidates = cells.filter(cell => !safe.has(cell));
  for (let index = 0; index < levels[level].mines; index += 1) {
    const choice = index + Math.floor(Math.random() * (candidates.length - index));
    [candidates[index], candidates[choice]] = [candidates[choice], candidates[index]];
    const mine = candidates[index];
    mine.mine = true;
    neighbors(mine).forEach(cell => { cell.adjacent += 1; });
  }
}

function setCursor(index) {
  cells[cursor].button.tabIndex = -1;
  cursor = index;
  cells[cursor].button.tabIndex = 0;
}

function focusArrowTarget(button) {
  if (level === 'de') {
    button.focus();
    return;
  }
  button.focus({ preventScroll: true });
  if (document.activeElement !== button ||
      (boardScroller.scrollWidth <= boardScroller.clientWidth &&
       boardScroller.scrollHeight <= boardScroller.clientHeight)) return;

  // Native focus can leave a dense tile partly clipped. Move only the inner
  // viewport by the smallest whole-pixel delta that exposes the target.
  const tile = button.getBoundingClientRect();
  const frame = boardScroller.getBoundingClientRect();
  // Keep the existing board inset so the rounded panel does not mask the focus ring.
  const inset = Number.parseFloat(getComputedStyle(board).paddingLeft) || 0;
  const x = frame.left + boardScroller.clientLeft;
  const y = frame.top + boardScroller.clientTop;
  const right = Math.min(frame.right, x + boardScroller.clientWidth) - inset;
  const bottom = Math.min(frame.bottom, y + boardScroller.clientHeight) - inset;
  const left = tile.left < x + inset ? Math.floor(tile.left - x - inset) :
    Math.ceil(Math.max(0, tile.right - right));
  const top = tile.top < y + inset ? Math.floor(tile.top - y - inset) :
    Math.ceil(Math.max(0, tile.bottom - bottom));
  if (left || top) boardScroller.scrollBy({ left, top, behavior: 'instant' });
}

function revealCell(cell) {
  if (board.inert || cell.state !== 'hidden') return;
  if (startedAt === null) {
    placeMines(cell);
    startedAt = performance.now();
    timerId = setInterval(updateTimer, 250);
  }

  if (cell.mine) {
    finish(false);
    return;
  }

  const pending = [cell];
  while (pending.length) {
    const next = pending.pop();
    if (next.state !== 'hidden') continue;
    renderCell(next, 'open');
    safeRemaining -= 1;
    if (next.adjacent === 0) pending.push(...neighbors(next));
  }

  if (safeRemaining === 0) {
    finish(true);
  } else {
    beep(550);
  }
}

function toggleFlag(cell) {
  if (board.inert || (cell.state !== 'flag' && cell.state !== 'hidden')) return;
  const add = cell.state === 'hidden';
  renderCell(cell, add ? 'flag' : 'hidden');
  flags += add ? 1 : -1;
  updateFlagCount();
  beep(add ? 740 : 420);
}

function finish(won) {
  clearInterval(timerId);
  cancelTouchPress();
  const seconds = updateTimer();

  if (won) {
    const time = Math.max(1, seconds);
    timer.value = secondsLabel(time);
    // Đọc lại kỷ lục đã lưu trước khi so sánh: một tab cũ không được ghi đè
    // kỷ lục tốt hơn mà tab khác đã lưu sau khi tab này tải (L2-P1-12).
    records.delete(level);
    const best = readBest();
    if (best === null || time < best) {
      records.set(level, time);
      try {
        writeStorageText(recordKey(), String(time));
      } catch {}
      updateBest();
    }
    cells.filter(cell => cell.mine).forEach(cell => renderCell(cell, 'flag'));
    flags = levels[level].mines;
    updateFlagCount();
    status.textContent = `Bạn thắng! Hoàn thành trong ${secondsLabel(time)}.`;
  } else {
    cells.forEach(cell => {
      if (cell.mine && cell.state !== 'flag') renderCell(cell, 'mine');
      if (!cell.mine && cell.state === 'flag') renderCell(cell, 'wrong');
    });
    status.textContent = 'Bạn đã mở trúng mìn!';
  }

  board.inert = true;
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  start.focus();
  beep(won ? 880 : 150, 0.25);
}

function getCell(event) {
  const button = event.target.closest('.mine-cell');
  return button ? cells[Number(button.dataset.cell)] : null;
}

function cancelTouchPress() {
  if (!touchPress) return;
  clearTimeout(touchPress.timeout);
  touchPress = null;
}

levelButtons.forEach(button => {
  button.addEventListener('click', () => {
    if (level === button.dataset.level) return;
    level = button.dataset.level;
    levelButtons.forEach(option => {
      option.setAttribute('aria-pressed', String(option === button));
    });
    resetBoard();
    status.textContent = 'Sẵn sàng dò mìn?';
    start.textContent = 'Bắt đầu';
    overlay.hidden = false;
  });
});

start.addEventListener('click', () => {
  resetBoard();
  overlay.hidden = true;
  board.inert = false;
  cells[0].button.focus();
  beep(620);
});

soundToggle.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  soundToggle.textContent = soundEnabled ? '♪ Âm thanh: Bật' : '♪ Âm thanh: Tắt';
  beep(620);
});

board.addEventListener('focusin', event => {
  const cell = getCell(event);
  if (cell) setCursor(Number(cell.button.dataset.cell));
});

const cellActions = { reveal: revealCell, flag: toggleFlag };

for (const button of inputButtons) {
  button.addEventListener('click', () => {
    const mode = button.dataset.mineAction;
    if (!Object.hasOwn(cellActions, mode)) return;
    inputMode = mode;
    for (const option of inputButtons) {
      option.setAttribute('aria-pressed', String(option === button));
    }
  });
}

board.addEventListener('click', event => {
  const cell = getCell(event);
  if (cell && !(suppressClick && event.detail > 0)) cellActions[inputMode](cell);
});

board.addEventListener('contextmenu', event => {
  const cell = getCell(event);
  if (!cell) return;
  event.preventDefault();
  if (event.pointerType !== 'touch' && !touchPress && !suppressClick) toggleFlag(cell);
});

board.addEventListener('keydown', event => {
  // Leave browser and system shortcuts (such as Ctrl+F) alone.
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const cell = getCell(event);
  if (!cell) return;

  if (event.key.toLowerCase() === 'f') {
    event.preventDefault();
    if (!event.repeat) toggleFlag(cell);
    return;
  }

  if (!Object.hasOwn(directions, event.key)) return;
  event.preventDefault();
  const [rowStep, columnStep] = directions[event.key];
  const { rows, columns } = levels[level];
  const row = cell.row + rowStep;
  const column = cell.column + columnStep;
  if (row >= 0 && row < rows && column >= 0 && column < columns) {
    focusArrowTarget(cells[row * columns + column].button);
  }
});

board.addEventListener('pointerdown', event => {
  if (!event.isPrimary) return;
  cancelTouchPress();
  suppressClick = false;
  const cell = getCell(event);
  if (!cell || event.pointerType !== 'touch') return;

  touchPress = {
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    timeout: setTimeout(() => {
      suppressClick = true;
      toggleFlag(cell);
    }, 500),
  };
});

board.addEventListener('pointermove', event => {
  if (touchPress?.pointerId !== event.pointerId) return;
  if (Math.hypot(event.clientX - touchPress.x, event.clientY - touchPress.y) > 10) {
    suppressClick = true;
    cancelTouchPress();
  }
});

for (const eventName of ['pointerup', 'pointercancel']) {
  board.addEventListener(eventName, event => {
    if (touchPress?.pointerId === event.pointerId) cancelTouchPress();
  });
}

resetBoard();
start.disabled = false;

function setupCompactGuide() {
  const guide = game.querySelector('#game-guide');
  const link = game.querySelector('.game-guide-link');
  const dialog = document.createElement('dialog');
  if (!guide || !link || typeof dialog.showModal !== 'function') return;

  const tight = matchMedia('(max-width: 55.99rem), (max-height: 44rem)');
  const place = document.createComment('inline guide');
  guide.before(place);
  dialog.className = 'mine-guide-dialog';
  dialog.setAttribute('aria-labelledby', 'game-guide-heading');
  dialog.innerHTML = '<form method="dialog"><button type="submit" class="button" autofocus>Đóng</button></form>';
  game.append(dialog);

  const sync = () => {
    if (!tight.matches && dialog.open) dialog.close();
    game.toggleAttribute('data-compact-guide', tight.matches);
    if (tight.matches) link.setAttribute('aria-haspopup', 'dialog');
    else link.removeAttribute('aria-haspopup');
  };
  tight.addEventListener('change', sync);
  sync();

  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!tight.matches) {
      const { top, bottom } = guide.getBoundingClientRect();
      const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
      if (top >= Math.max(0, header) && bottom <= innerHeight + .5) {
        guide.focus({ preventScroll: true });
        return;
      }
    }
    dialog.prepend(guide);
    dialog.showModal();
  });
  dialog.addEventListener('close', () => place.after(guide));
}
document.addEventListener('DOMContentLoaded', setupCompactGuide, { once: true });
