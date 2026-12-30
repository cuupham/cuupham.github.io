import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readStorageText, recordGamePlay, writeStorageText } from '../features/shared/game-common.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const SIZE = 15;
const CENTER = Math.floor(SIZE / 2);
const MIDDLE_CELL = CENTER * SIZE + CENTER;
const PLAYER = 'X';
const COMPUTER = 'O';
const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]];
const ARROWS = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};
const LINE_SCORES = [[0, 0, 0], [0, 1, 3], [0, 5, 30], [0, 45, 220], [0, 800, 2400]];
const LOOKAHEAD_MOVES = 8;
const STATS_KEY = 'tobirift-co-caro-stats';
const RESULTS = {
  wins: { message: 'Bạn thắng!', frequency: 784 },
  losses: { message: 'Máy thắng!', frequency: 294 },
  draws: { message: 'Ván cờ hòa!', frequency: 440 },
};

const board = Array(SIZE * SIZE).fill(null);
const moves = [];
const cells = [];
let difficulty = 'easy';
let selected = MIDDLE_CELL;
let computerTimer = null;
let winningCells = [];
let stats = loadStats();
let lastResult = null;
let audio = null;
let soundEnabled = true;

const game = document.querySelector('.co-caro');
const boardElement = game.querySelector('#board');
const boardScroller = game.querySelector('.co-caro-board-scroll');
const turn = game.querySelector('#turn');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const restartButton = game.querySelector('#restart');
const undoButton = game.querySelector('#undo');
const soundButton = game.querySelector('#sound-toggle');
const difficultyButtons = game.querySelectorAll('[data-difficulty]');
const scoreOutputs = {
  wins: game.querySelector('#wins'),
  losses: game.querySelector('#losses'),
  draws: game.querySelector('#draws'),
  bestStreak: game.querySelector('#best-streak'),
};

function loadStats(fallback) {
  const defaults = { wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 };
  try {
    const saved = JSON.parse(readStorageText(STATS_KEY));
    for (const key of Object.keys(defaults)) {
      const value = saved?.[key];
      if (Number.isSafeInteger(value) && value >= 0) defaults[key] = value;
    }
  } catch {
    return fallback ?? defaults;
  }
  return defaults;
}

function renderStats() {
  for (const [key, output] of Object.entries(scoreOutputs)) output.value = stats[key];
}

function saveStats(update) {
  stats = update(loadStats(stats));
  renderStats();
  try {
    writeStorageText(STATS_KEY, JSON.stringify(stats));
  } catch {}
}

function beep(frequency, duration = 0.08) {
  if (!soundEnabled) return;
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
    const start = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.065, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  } catch {}
}

function inBoard(row, column) {
  return row >= 0 && row < SIZE && column >= 0 && column < SIZE;
}

function stoneAt(row, column) {
  if (inBoard(row, column)) return board[row * SIZE + column];
}

function countStones(row, column, dr, dc, stone) {
  let length = 0;
  while (stoneAt(row + (length + 1) * dr, column + (length + 1) * dc) === stone) {
    length++;
  }
  return length;
}

// Evaluate the lines that would pass through index if stone were placed there.
function inspectMove(index, stone) {
  const row = Math.floor(index / SIZE);
  const column = index % SIZE;
  let score = 0;
  let openFour = false;
  for (const [dr, dc] of DIRECTIONS) {
    const before = countStones(row, column, -dr, -dc, stone);
    const after = countStones(row, column, dr, dc, stone);
    const length = before + 1 + after;
    if (length >= 5) {
      const step = dr * SIZE + dc;
      const line = Array.from({ length }, (_, offset) => index + (offset - before) * step);
      return { score: 100000, openFour: false, line };
    }
    const openEnds = Number(stoneAt(row - (before + 1) * dr, column - (before + 1) * dc) === null)
      + Number(stoneAt(row + (after + 1) * dr, column + (after + 1) * dc) === null);
    score += LINE_SCORES[length][openEnds];
    openFour ||= length === 4 && openEnds === 2;
  }
  return { score, openFour, line: null };
}

function chooseComputerMove() {
  const candidates = [];
  for (const [index, stone] of board.entries()) {
    if (stone !== null) continue;
    const attack = inspectMove(index, COMPUTER);
    if (attack.line) return index;
    const defense = inspectMove(index, PLAYER);
    // Stop a winning move first, then stop an open three from becoming an open four.
    const priority = defense.line ? 2 : Number(defense.openFour);
    const distance = Math.abs(Math.floor(index / SIZE) - CENTER) + Math.abs(index % SIZE - CENTER);
    candidates.push({ index, priority, score: attack.score + defense.score * 0.75 - distance * 0.1 });
  }
  candidates.sort((a, b) => b.priority - a.priority || b.score - a.score);
  const best = candidates[0];
  if (difficulty === 'easy' || candidates.length === 1) return best.index;

  // Medium looks one reply ahead for the strongest threat left after each shortlisted move.
  let bestIndex = best.index;
  let bestScore = -Infinity;
  for (const candidate of candidates.slice(0, LOOKAHEAD_MOVES)) {
    if (candidate.priority < best.priority) break;
    board[candidate.index] = COMPUTER;
    let strongestReply = 0;
    for (const [reply, stone] of board.entries()) {
      if (stone !== null) continue;
      const threat = inspectMove(reply, PLAYER);
      strongestReply = Math.max(strongestReply, threat.score);
      if (threat.line) break;
    }
    board[candidate.index] = null;
    const score = candidate.score - strongestReply;
    if (score > bestScore) {
      bestIndex = candidate.index;
      bestScore = score;
    }
  }
  return bestIndex;
}

function renderCell(index) {
  const cell = cells[index];
  const stone = board[index];
  const row = Math.floor(index / SIZE) + 1;
  const column = index % SIZE + 1;
  cell.textContent = stone ?? '';
  cell.setAttribute('aria-label', `Hàng ${row}, cột ${column}, ${stone ?? 'ô trống'}`);
  if (stone) {
    cell.dataset.stone = stone;
    cell.setAttribute('aria-disabled', 'true');
  } else {
    delete cell.dataset.stone;
    cell.removeAttribute('aria-disabled');
  }
}

function buildBoard() {
  const rows = document.createDocumentFragment();
  for (let row = 0; row < SIZE; row++) {
    const rowElement = document.createElement('div');
    rowElement.className = 'co-caro-row';
    rowElement.setAttribute('role', 'row');
    for (let column = 0; column < SIZE; column++) {
      const index = row * SIZE + column;
      const slot = document.createElement('div');
      slot.setAttribute('role', 'gridcell');
      const cell = document.createElement('button');
      cell.className = 'co-caro-cell';
      cell.type = 'button';
      cell.tabIndex = index === selected ? 0 : -1;
      cell.dataset.index = index;
      cells.push(cell);
      renderCell(index);
      slot.append(cell);
      rowElement.append(slot);
    }
    rows.append(rowElement);
  }
  boardElement.append(rows);
}

function selectCell(index, focus = false) {
  cells[selected].tabIndex = -1;
  selected = index;
  cells[selected].tabIndex = 0;
  if (focus) cells[selected].focus();
}

function focusArrowCell(index) {
  selectCell(index);
  const cell = cells[index];
  if (boardScroller.scrollWidth <= boardScroller.clientWidth &&
      boardScroller.scrollHeight <= boardScroller.clientHeight) {
    cell.focus();
    return;
  }

  // On a cropped board, only pan the inner viewport. Native focus can leave
  // most of the next cell behind the edge, or scroll the whole page.
  cell.focus({ preventScroll: true });
  if (document.activeElement !== cell) return;
  const target = cell.getBoundingClientRect();
  const panel = boardScroller.getBoundingClientRect();
  const x = panel.left + boardScroller.clientLeft;
  const y = panel.top + boardScroller.clientTop;
  const right = Math.min(panel.right, x + boardScroller.clientWidth);
  const bottom = Math.min(panel.bottom, y + boardScroller.clientHeight);
  const left = target.left < x ? Math.floor(target.left - x) : Math.ceil(Math.max(0, target.right - right));
  const top = target.top < y ? Math.floor(target.top - y) : Math.ceil(Math.max(0, target.bottom - bottom));
  if (left || top) boardScroller.scrollBy({ left, top, behavior: 'instant' });
}

function finish(result, line = []) {
  saveStats(current => {
    const streak = result === 'wins' ? current.streak + 1 : 0;
    const next = {
      ...current,
      [result]: current[result] + 1,
      streak,
      bestStreak: Math.max(current.bestStreak, streak),
    };
    lastResult = { result, before: current, after: next };
    return next;
  });

  winningCells = line;
  winningCells.forEach(index => cells[index].classList.add('is-winning'));
  turn.textContent = 'Ván cờ đã kết thúc.';
  const { message, frequency } = RESULTS[result];
  const focusWasOnBoard = boardElement.contains(document.activeElement);
  overlay.hidden = false;
  status.textContent = message;
  boardElement.inert = true;
  if (focusWasOnBoard) restartButton.focus();
  beep(frequency, 0.28);
}

function placeStone(index, stone) {
  if (moves.length) cells[moves.at(-1)].classList.remove('is-latest');
  moves.push(index);
  board[index] = stone;
  renderCell(index);
  cells[index].classList.add('is-latest');
  undoButton.disabled = false;

  const { line } = inspectMove(index, stone);
  if (line) {
    finish(stone === PLAYER ? 'wins' : 'losses', line);
  } else if (moves.length === board.length) {
    finish('draws');
  } else {
    beep(stone === PLAYER ? 560 : 390);
  }
}

function play(index) {
  if (board[index] !== null || computerTimer !== null || lastResult) return;
  if (moves.length === 0) recordGamePlay(game);
  placeStone(index, PLAYER);
  if (lastResult) return;

  turn.textContent = 'Lượt máy (O).';
  computerTimer = window.setTimeout(() => {
    computerTimer = null;
    placeStone(chooseComputerMove(), COMPUTER);
    if (!lastResult) turn.textContent = 'Lượt bạn (X).';
  }, 120);
}

function clearResult() {
  winningCells.forEach(index => cells[index].classList.remove('is-winning'));
  winningCells = [];
  lastResult = null;
  overlay.hidden = true;
  status.textContent = '';
  boardElement.inert = false;
}

function removeLastMove() {
  const index = moves.pop();
  board[index] = null;
  cells[index].classList.remove('is-latest');
  renderCell(index);
  return index;
}

function cancelComputerTurn() {
  window.clearTimeout(computerTimer);
  computerTimer = null;
}

function undo() {
  if (!moves.length) return;
  cancelComputerTurn();
  if (lastResult) {
    const { result, before, after } = lastResult;
    saveStats(current => {
      if (Object.keys(after).every(key => current[key] === after[key])) return before;
      // The aggregate cannot reconstruct streaks after intervening results.
      return { ...current, [result]: Math.max(0, current[result] - 1) };
    });
    clearResult();
  }
  if (board[moves.at(-1)] === COMPUTER) removeLastMove();
  const index = removeLastMove();
  if (moves.length) cells[moves.at(-1)].classList.add('is-latest');
  turn.textContent = 'Lượt bạn (X).';
  undoButton.disabled = moves.length === 0;
  selectCell(index, true);
}

function newGame() {
  cancelComputerTurn();
  clearResult();
  while (moves.length) removeLastMove();
  turn.textContent = 'Lượt bạn (X).';
  undoButton.disabled = true;
  selectCell(MIDDLE_CELL, true);
}

boardElement.addEventListener('click', event => {
  const cell = event.target.closest('.co-caro-cell');
  if (!cell) return;
  const index = Number(cell.dataset.index);
  selectCell(index);
  play(index);
});

boardElement.addEventListener('keydown', event => {
  const direction = ARROWS[event.key];
  if (!direction || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  const [dr, dc] = direction;
  const row = Math.floor(selected / SIZE) + dr;
  const column = selected % SIZE + dc;
  if (inBoard(row, column)) focusArrowCell(row * SIZE + column);
});

game.querySelector('#new-game').addEventListener('click', newGame);
restartButton.addEventListener('click', newGame);
undoButton.addEventListener('click', undo);
for (const button of difficultyButtons) {
  button.addEventListener('click', () => {
    difficulty = button.dataset.difficulty;
    for (const option of difficultyButtons) option.setAttribute('aria-pressed', option === button);
  });
}
soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundButton.setAttribute('aria-pressed', soundEnabled);
  if (soundEnabled) beep(560);
});

boardElement.setAttribute('aria-rowcount', SIZE);
boardElement.setAttribute('aria-colcount', SIZE);
game.querySelector('#board-center').addEventListener('click', () => {
  selectCell(MIDDLE_CELL);
  centerBoard();
});

function centerBoard() {
  boardScroller.scrollTo(
    Math.max(0, (boardElement.offsetWidth - boardScroller.clientWidth) / 2),
    Math.max(0, (boardElement.offsetHeight - boardScroller.clientHeight) / 2),
  );
}

buildBoard();
centerBoard();
renderStats();
