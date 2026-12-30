import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readStorageText, recordGamePlay, writeStorageText } from '../features/shared/game-common.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

const SIZE = 9;
const BOX_SIZE = 3;
const DIGITS = Array.from({ length: SIZE }, (_, index) => index + 1);
const ALL_DIGITS = (1 << SIZE) - 1;
const MAX_MISTAKES = 3;
const MAX_HINTS = 2;
const CLUE_COUNTS = { easy: 45, medium: 36, hard: 28 };
const positions = Array.from({ length: SIZE * SIZE }, (_, index) => {
  const row = Math.floor(index / SIZE);
  const column = index % SIZE;
  const box = Math.floor(row / BOX_SIZE) * BOX_SIZE + Math.floor(column / BOX_SIZE);
  return { row, column, box };
});

function digitBit(digit) {
  return 1 << (digit - 1);
}

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function shuffledAxis() {
  const groups = [0, 1, 2];
  return shuffled(groups).flatMap(group => shuffled(groups).map(offset => group * BOX_SIZE + offset));
}

function countSolutions(puzzle, singlesOnly = false) {
  const rows = Array(SIZE).fill(0);
  const columns = Array(SIZE).fill(0);
  const boxes = Array(SIZE).fill(0);
  const empty = [];

  for (const [index, { row, column, box }] of positions.entries()) {
    if (puzzle[index] === 0) {
      empty.push(index);
      continue;
    }
    const bit = digitBit(puzzle[index]);
    if ((rows[row] | columns[column] | boxes[box]) & bit) return 0;
    rows[row] |= bit;
    columns[column] |= bit;
    boxes[box] |= bit;
  }

  function search(depth) {
    if (depth === empty.length) return 1;

    let bestIndex = depth;
    let bestMask = 0;
    let fewestChoices = SIZE + 1;
    for (let index = depth; index < empty.length; index++) {
      const { row, column, box } = positions[empty[index]];
      const mask = ALL_DIGITS & ~(rows[row] | columns[column] | boxes[box]);
      if (!mask) return 0;

      let choices = 0;
      for (let bits = mask; bits; bits &= bits - 1) choices++;
      if (choices < fewestChoices) {
        bestIndex = index;
        bestMask = mask;
        fewestChoices = choices;
      }
      if (choices === 1) break;
    }
    if (singlesOnly && fewestChoices > 1) return 0;

    const { row, column, box } = positions[empty[bestIndex]];
    [empty[depth], empty[bestIndex]] = [empty[bestIndex], empty[depth]];
    let total = 0;
    // Stop at two solutions because only uniqueness matters.
    for (let mask = bestMask; mask && total < 2; mask &= mask - 1) {
      const bit = mask & -mask;
      rows[row] |= bit;
      columns[column] |= bit;
      boxes[box] |= bit;
      total += search(depth + 1);
      rows[row] ^= bit;
      columns[column] ^= bit;
      boxes[box] ^= bit;
    }
    [empty[depth], empty[bestIndex]] = [empty[bestIndex], empty[depth]];
    return total;
  }

  return search(0);
}

function generatePuzzle(difficulty) {
  const target = CLUE_COUNTS[difficulty];
  while (true) {
    const digits = shuffled(DIGITS);
    const rows = shuffledAxis();
    const columns = shuffledAxis();
    const solution = rows.flatMap(row => columns.map(column =>
      digits[(row * BOX_SIZE + Math.floor(row / BOX_SIZE) + column) % SIZE]
    ));
    const puzzle = [...solution];
    let clueCount = puzzle.length;

    for (const index of shuffled(positions.keys())) {
      puzzle[index] = 0;
      // Easy puzzles can be completed by finding cells with a single candidate.
      if (countSolutions(puzzle, difficulty === 'easy') !== 1) {
        puzzle[index] = solution[index];
        continue;
      }
      if (--clueCount !== target) continue;
      if (difficulty !== 'hard' || countSolutions(puzzle, true) === 0) return { puzzle, solution };
      break;
    }
  }
}

initThemeToggle();
initReveal();

const board = document.querySelector('#board');
const boardPan = board.closest('.sudoku-board-pan');
const difficultyButtons = [...document.querySelectorAll('[data-difficulty]')];
const numberPad = document.querySelector('#number-pad');
const numberButtons = [...numberPad.querySelectorAll('button')];
const erase = document.querySelector('#erase');
const notes = document.querySelector('#notes');
const hint = document.querySelector('#hint');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const resultTime = document.querySelector('#result-time');
const restart = document.querySelector('#restart');
const timer = document.querySelector('#timer');
const bestTime = document.querySelector('#best-time');
const mistakes = document.querySelector('#mistakes');
const soundToggle = document.querySelector('#sound-toggle');
const AudioContext = getAudioContextConstructor();
let audioContext;
let soundEnabled = Boolean(AudioContext);
let round;
let timerId;

const cells = positions.map((_, index) => {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'sudoku-cell';
  cell.addEventListener('focus', () => {
    selectCell(index);
    revealCell(cell);
  });
  // A pointer click does not focus buttons on every browser. Keep the visible
  // selection and keyboard focus on the same cell without scrolling a touch board.
  cell.addEventListener('click', () => {
    if (document.activeElement !== cell) cell.focus({ preventScroll: true });
  });
  return cell;
});
board.append(...cells);

function storageKey(difficulty) {
  return `tobirift:sudoku:best:${difficulty}`;
}

function readBest(difficulty) {
  try {
    const saved = readStorageText(storageKey(difficulty));
    if (saved !== null && /^\d+$/.test(saved)) return Number(saved);
  } catch {}
  return null;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function elapsedTime() {
  return round.startedAt === null ? 0 : Math.floor((performance.now() - round.startedAt) / 1000);
}

function startTimer() {
  if (round.startedAt !== null) return;
  recordGamePlay(board.closest('.game'));
  round.startedAt = performance.now();
  timerId = window.setInterval(() => {
    timer.textContent = formatTime(elapsedTime());
  }, 250);
}

function beep(frequency, duration = 0.11) {
  if (!soundEnabled) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  } catch {}
}

function updateSound() {
  soundToggle.textContent = soundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt';
  soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  soundToggle.disabled = !AudioContext;
}

function renderCell(index) {
  const cell = cells[index];
  const { row, column } = positions[index];
  const digit = round.entries[index];
  const given = Boolean(round.puzzle[index]);
  const revealed = round.revealed.has(index);
  const wrong = digit !== 0 && digit !== round.solution[index];
  const marks = DIGITS.filter(number => round.marks[index] & digitBit(number));
  cell.classList.toggle('is-given', given || revealed);
  cell.classList.toggle('is-error', wrong);
  cell.textContent = digit || '';

  if (!digit && marks.length) {
    const pencil = document.createElement('span');
    pencil.className = 'sudoku-pencil';
    pencil.setAttribute('aria-hidden', 'true');
    for (const number of DIGITS) {
      const mark = document.createElement('span');
      mark.textContent = marks.includes(number) ? number : '';
      pencil.append(mark);
    }
    cell.append(pencil);
  }

  let value = 'ô trống';
  if (digit) {
    value = String(digit);
    if (given) value += ', số cho sẵn';
    if (revealed) value += ', số gợi ý';
    if (wrong) value += ', sai';
  } else if (marks.length) {
    value = `ghi chú ${marks.join(', ')}`;
  }
  cell.setAttribute('aria-label', `Hàng ${row + 1}, cột ${column + 1}: ${value}`);
}

function renderControls() {
  const locked = Boolean(round.puzzle[round.selected]) || round.revealed.has(round.selected);
  for (const button of numberButtons) button.disabled = round.finished || locked;
  erase.disabled = round.finished || locked;
  notes.disabled = round.finished;
  notes.setAttribute('aria-pressed', String(round.notesMode));
  hint.disabled = round.finished || round.hints === 0;
  hint.textContent = `Gợi ý (${round.hints})`;
  mistakes.value = `${round.mistakes}/${MAX_MISTAKES}`;
}

function selectCell(index) {
  if (round.finished) return;
  round.selected = index;
  const selected = positions[index];
  for (const [cellIndex, cell] of cells.entries()) {
    const { row, column, box } = positions[cellIndex];
    const isSelected = index === cellIndex;
    cell.tabIndex = isSelected ? 0 : -1;
    cell.classList.toggle('is-selected', isSelected);
    cell.classList.toggle('is-related', row === selected.row || column === selected.column || box === selected.box);
  }
  renderControls();
}

function hasInnerPan() {
  // The old layout (including cached CSS) must use its native focus scrolling.
  return boardPan?.clientWidth > 0 && getComputedStyle(boardPan).overflowY === 'auto';
}

function revealCell(cell) {
  if (!hasInnerPan()) return;
  const windowRect = boardPan.getBoundingClientRect();
  const rect = cell.getBoundingClientRect();
  const right = windowRect.left + boardPan.clientWidth;
  const bottom = windowRect.top + boardPan.clientHeight;
  const left = rect.left < windowRect.left ? Math.floor(rect.left - windowRect.left)
    : rect.right > right ? Math.ceil(rect.right - right) : 0;
  const top = rect.top < windowRect.top ? Math.floor(rect.top - windowRect.top)
    : rect.bottom > bottom ? Math.ceil(rect.bottom - bottom) : 0;
  if (left || top) boardPan.scrollBy({ left, top, behavior: 'instant' });
}

function focusCell(index) {
  const cell = cells[index];
  const alreadyFocused = cell === document.activeElement;
  if (hasInnerPan()) cell.focus({ preventScroll: true });
  else cell.focus();
  if (alreadyFocused) revealCell(cell);
}

function startRound(difficulty, focusBoard = false) {
  window.clearInterval(timerId);
  const { puzzle, solution } = generatePuzzle(difficulty);
  round = {
    difficulty, puzzle, solution,
    entries: [...puzzle],
    marks: Array(puzzle.length).fill(0),
    revealed: new Set(),
    notesMode: false,
    mistakes: 0,
    hints: MAX_HINTS,
    startedAt: null,
    finished: false,
    selected: puzzle.indexOf(0),
  };
  for (const button of difficultyButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.difficulty === difficulty));
  }
  const record = readBest(difficulty);
  bestTime.textContent = record === null ? '—' : formatTime(record);
  timer.textContent = formatTime(0);
  overlay.hidden = true;
  board.inert = false;
  positions.forEach((_, index) => renderCell(index));
  selectCell(round.selected);
  if (focusBoard) focusCell(round.selected);
}

function finishRound(won) {
  round.finished = true;
  window.clearInterval(timerId);
  const seconds = elapsedTime();
  const time = formatTime(seconds);
  timer.textContent = time;
  gameStatus.textContent = won ? 'Bạn đã giải xong Sudoku!' : 'Bạn đã mắc 3 lỗi.';
  resultTime.textContent = `Thời gian: ${time}`;
  const record = readBest(round.difficulty);
  if (won && (record === null || seconds < record)) {
    try {
      writeStorageText(storageKey(round.difficulty), String(seconds));
    } catch {}
    bestTime.textContent = time;
    resultTime.textContent += ' · Kỷ lục mới!';
  }
  beep(won ? 784 : 147, 0.35);
  overlay.hidden = false;
  restart.focus();
  board.inert = true;
  renderControls();
}

function checkWin() {
  if (round.entries.every((digit, index) => digit === round.solution[index])) finishRound(true);
}

function enterNumber(digit) {
  const index = round.selected;
  if (round.finished || round.puzzle[index] || round.revealed.has(index)) return;

  if (digit && round.notesMode) {
    if (round.entries[index]) return;
    startTimer();
    round.marks[index] ^= digitBit(digit);
    renderCell(index);
    beep(392);
    return;
  }

  if (round.entries[index] === digit && (digit || !round.marks[index])) return;
  startTimer();
  round.entries[index] = digit;
  round.marks[index] = 0;
  renderCell(index);

  if (digit && digit !== round.solution[index]) {
    round.mistakes++;
    renderControls();
    if (round.mistakes === MAX_MISTAKES) finishRound(false);
    else beep(196);
  } else if (digit) {
    checkWin();
    if (!round.finished) beep(523);
  }
}

function useHint() {
  if (round.finished || !round.hints) return;
  const index = round.entries[round.selected] !== round.solution[round.selected]
    ? round.selected
    : round.entries.findIndex((digit, cellIndex) => digit !== round.solution[cellIndex]);

  startTimer();
  round.hints--;
  round.entries[index] = round.solution[index];
  round.marks[index] = 0;
  round.revealed.add(index);
  renderCell(index);
  selectCell(index);
  checkWin();
  if (!round.finished) {
    focusCell(index);
    beep(659);
  }
}

const moves = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

board.addEventListener('keydown', event => {
  if (round.finished || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target !== cells[round.selected]) return;
  const move = moves[event.key];
  if (move) {
    event.preventDefault();
    const current = positions[round.selected];
    const row = current.row + move[0];
    const column = current.column + move[1];
    if (row >= 0 && row < SIZE && column >= 0 && column < SIZE) focusCell(row * SIZE + column);
  } else if (/^[1-9]$/.test(event.key)) {
    event.preventDefault();
    if (!event.repeat) enterNumber(Number(event.key));
  } else if (['Backspace', 'Delete', '0'].includes(event.key)) {
    event.preventDefault();
    enterNumber(0);
  }
});

for (const button of difficultyButtons) {
  button.addEventListener('click', () => startRound(button.dataset.difficulty, true));
}
numberPad.addEventListener('click', event => {
  if (!event.target.matches('[data-number]')) return;
  enterNumber(Number(event.target.dataset.number));
  if (event.detail && !round.finished) focusCell(round.selected);
});
erase.addEventListener('click', event => {
  enterNumber(0);
  if (event.detail && !round.finished) focusCell(round.selected);
});
notes.addEventListener('click', event => {
  round.notesMode = !round.notesMode;
  renderControls();
  if (event.detail) focusCell(round.selected);
});
hint.addEventListener('click', useHint);
document.querySelector('#new-game').addEventListener('click', () => startRound(round.difficulty, true));
restart.addEventListener('click', () => startRound(round.difficulty, true));
soundToggle.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  updateSound();
  beep(523);
});

updateSound();
startRound('easy');
