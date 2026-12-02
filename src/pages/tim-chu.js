import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const SIZE = 8;
const ROUND_SECONDS = 300;
const WORD_POINTS = 100;
const STORAGE_KEY = 'tobirift:tim-chu:best';
const ALPHABET = 'AĂÂBCDĐEÊGHIKLMNOÔƠPQRSTUƯVXY';
const THEMES = [
  { name: 'Đồ ăn', words: ['Bánh mì', 'Bún bò', 'Phở', 'Cháo', 'Xôi', 'Bánh cuốn'] },
  { name: 'Con vật', words: ['Con mèo', 'Cá chép', 'Con voi', 'Chim sẻ', 'Con thỏ', 'Gấu trúc'] },
  { name: 'Quê hương', words: ['Bến đò', 'Lũy tre', 'Đồng lúa', 'Mái nhà', 'Đình làng', 'Giếng'] },
  { name: 'Trái cây', words: ['Xoài', 'Mận', 'Chôm chôm', 'Đu đủ', 'Dưa hấu', 'Sầu riêng'] },
  { name: 'Thiên nhiên', words: ['Mây', 'Núi', 'Sóng', 'Gió', 'Rừng', 'Nắng'] },
];
const WORD_COUNT = THEMES[0].words.length;
const AXES = [
  [[0, 1]], [[1, 0]], [[1, 1], [1, -1]],
  [[0, 1]], [[1, 0]], [[1, 1], [1, -1]],
];
const ARROWS = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

const grid = document.querySelector('#letter-grid');
const list = document.querySelector('#word-list');
const topic = document.querySelector('#word-topic');
const result = document.querySelector('#round-result');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const foundOutput = document.querySelector('#words-found');
const timeOutput = document.querySelector('#time-left');
const bestOutput = document.querySelector('#best-score');

let theme;
let letters = [];
let words = [];
let cells = [];
let focusedCell = 0;
let score = 0;
let found = 0;
let best = loadBest();
let deadline = 0;
let timer;
let anchor;
let pointer;
let audio;

bestOutput.value = best;

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest() {
  best = Math.max(best, loadBest());
  if (score > best) {
    best = score;
    try {
      localStorage.setItem(STORAGE_KEY, String(best));
    } catch {}
  }
  bestOutput.value = best;
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function isInside(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

function makePath(row, col, dr, dc, length) {
  return Array.from({ length }, (_, offset) => (row + dr * offset) * SIZE + col + dc * offset);
}

function placeWord(board, word, directions) {
  const paths = [];
  const last = word.length - 1;
  for (const [dr, dc] of directions) {
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        if (!isInside(row + last * dr, col + last * dc)) continue;
        const path = makePath(row, col, dr, dc, word.length);
        if (path.every(index => !board[index])) paths.push(path);
      }
    }
  }
  if (!paths.length) return false;
  writeWord(board, randomItem(paths), word);
  return true;
}

function writeWord(board, path, word) {
  const direction = Math.random() < 0.5 ? path : [...path].reverse();
  direction.forEach((index, offset) => { board[index] = word[offset]; });
}

function makeBoard(entries) {
  const byLength = [...entries].sort((a, b) => b.key.length - a.key.length);
  const board = Array(SIZE * SIZE).fill('');
  for (let attempt = 0; attempt < 16; attempt += 1) {
    board.fill('');
    if (byLength.every(({ key }, index) => placeWord(board, key, AXES[index]))) {
      return fillBoard(board, entries);
    }
  }

  // Lưới dự phòng dùng các đường thẳng rời nhau cho đủ ba hướng.
  board.fill('');
  const paths = [
    [7, 0, 0, 1], [6, 0, 0, 1], [0, 0, 1, 0],
    [0, 1, 1, 0], [0, 2, 1, 1], [0, 7, 1, -1],
  ];
  byLength.forEach(({ key }, index) => {
    writeWord(board, makePath(...paths[index], key.length), key);
  });
  return fillBoard(board, entries);
}

function fillBoard(board, entries) {
  const filler = ALPHABET + entries.map(({ key }) => key).join('');
  return board.map(letter => letter || randomItem(filler));
}

function renderBoard() {
  cells = letters.map((letter, index) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'tim-chu-cell';
    cell.dataset.index = index;
    cell.tabIndex = index === 0 ? 0 : -1;
    const row = Math.floor(index / SIZE) + 1;
    const col = index % SIZE + 1;
    cell.setAttribute('aria-label', `${letter}, hàng ${row}, cột ${col}`);
    cell.textContent = letter;
    return cell;
  });
  grid.replaceChildren(...cells);
  focusedCell = 0;
}

function focusCell(index) {
  cells[index].focus({ preventScroll: true });
}

function renderWords() {
  topic.textContent = theme.name;
  list.replaceChildren(...words.map(word => {
    const entry = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = word.label;
    entry.append(label);
    word.entry = entry;
    return entry;
  }));
}

function openAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(frequency, delay = 0) {
  if (!audio || audio.state !== 'running') return;
  const start = audio.currentTime + delay;
  const end = start + 0.09;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.045, start);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function renderTime(seconds) {
  const display = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  if (timeOutput.value !== display) timeOutput.value = display;
}

function renderScore() {
  scoreOutput.value = score;
  foundOutput.value = `${found}/${WORD_COUNT}`;
}

function checkTime() {
  const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  renderTime(seconds);
  if (seconds === 0) endGame(false);
  return seconds;
}

function startGame() {
  clearInterval(timer);
  clearSelection();
  openAudio();
  theme = randomItem(THEMES.filter(candidate => candidate !== theme));
  words = theme.words.map(label => ({
    label,
    key: label.toLocaleUpperCase('vi').replaceAll(' ', ''),
    found: false,
  }));
  letters = makeBoard(words);
  score = 0;
  found = 0;
  renderBoard();
  renderWords();
  renderScore();
  renderTime(ROUND_SECONDS);
  updateBest();
  result.textContent = 'Đang chơi';
  overlay.hidden = true;
  grid.inert = false;
  restartButton.hidden = false;
  focusCell(0);
  deadline = performance.now() + ROUND_SECONDS * 1000;
  timer = setInterval(checkTime, 100);
}

function endGame(won, bonus = 0) {
  clearInterval(timer);
  clearSelection();
  grid.inert = true;
  restartButton.hidden = true;
  result.textContent = '';
  status.textContent = won ? 'Bạn thắng!' : 'Hết giờ!';
  summary.textContent = won
    ? `Bạn tìm đủ ${WORD_COUNT} từ và ghi ${score} điểm, gồm ${bonus} điểm thưởng thời gian.`
    : `Bạn tìm được ${found}/${WORD_COUNT} từ và ghi ${score} điểm.`;
  startButton.textContent = 'Chơi lại';
  overlay.hidden = false;
  startButton.focus({ preventScroll: true });
  beep(won ? 660 : 310, 0.1);
  beep(won ? 880 : 190, 0.2);
}

function pathBetween(from, to) {
  if (to === undefined) return [];
  const row = Math.floor(from / SIZE);
  const col = from % SIZE;
  const dr = Math.floor(to / SIZE) - row;
  const dc = to % SIZE - col;
  if (dr && dc && Math.abs(dr) !== Math.abs(dc)) return [];
  const length = Math.max(Math.abs(dr), Math.abs(dc)) + 1;
  return makePath(row, col, Math.sign(dr), Math.sign(dc), length);
}

function preview(path) {
  cells.forEach((cell, index) => cell.classList.toggle('is-preview', path.includes(index)));
}

function clearSelection() {
  if (pointer && grid.hasPointerCapture(pointer.id)) grid.releasePointerCapture(pointer.id);
  pointer = undefined;
  anchor = undefined;
  preview([]);
}

function submitPath(from, to) {
  clearSelection();
  const timeLeft = checkTime();
  if (!timeLeft) return;

  const path = pathBetween(from, to);
  const text = path.map(index => letters[index]).join('');
  const reversed = Array.from(text).reverse().join('');
  const word = words.find(({ key }) => key === text || key === reversed);

  if (!word) {
    result.textContent = 'Hãy thử một dãy chữ khác.';
    return;
  }
  if (word.found) {
    result.textContent = `Bạn đã tìm thấy từ “${word.label}”.`;
    return;
  }

  word.found = true;
  word.entry.classList.add('is-found');
  word.entry.setAttribute('aria-label', `${word.label}, đã tìm`);
  path.forEach(index => cells[index].classList.add('is-found'));
  found += 1;
  const won = found === WORD_COUNT;
  score += WORD_POINTS + (won ? timeLeft : 0);
  updateBest();
  renderScore();
  beep(520);
  if (won) {
    endGame(true, timeLeft);
  } else {
    result.textContent = `Đã tìm thấy “${word.label}”.`;
  }
}

function chooseCell(index) {
  if (anchor === index) {
    clearSelection();
  } else if (anchor === undefined) {
    anchor = index;
    preview([index]);
    result.textContent = 'Chọn chữ ở đầu còn lại của từ.';
  } else {
    submitPath(anchor, index);
  }
}

function cellIndex(element) {
  return element?.matches('.tim-chu-cell') ? Number(element.dataset.index) : undefined;
}

function cellAtPointer(event) {
  return cellIndex(document.elementFromPoint(event.clientX, event.clientY));
}

grid.addEventListener('pointerdown', event => {
  if (grid.inert || pointer || event.button !== 0) return;
  const index = cellIndex(event.target);
  if (index === undefined) return;
  event.preventDefault();
  focusCell(index);
  pointer = { id: event.pointerId, start: index };
  grid.setPointerCapture(event.pointerId);
  preview(pathBetween(anchor ?? index, index));
});

grid.addEventListener('pointermove', event => {
  if (event.pointerId !== pointer?.id) return;
  const index = cellAtPointer(event);
  const path = pathBetween(pointer.start === index ? anchor ?? index : pointer.start, index);
  preview(path);
});

grid.addEventListener('pointerup', event => {
  if (event.pointerId !== pointer?.id) return;
  const end = cellAtPointer(event);
  const { start } = pointer;
  pointer = undefined;
  if (end === undefined) {
    clearSelection();
  } else if (start === end) {
    chooseCell(end);
  } else {
    submitPath(start, end);
  }
});

for (const type of ['pointercancel', 'lostpointercapture']) {
  grid.addEventListener(type, event => {
    if (event.pointerId === pointer?.id) clearSelection();
  });
}

grid.addEventListener('click', event => {
  const index = cellIndex(event.target);
  if (!grid.inert && event.detail === 0 && index !== undefined) chooseCell(index);
});

grid.addEventListener('focusin', event => {
  const index = cellIndex(event.target);
  if (index === undefined) return;
  cells[focusedCell].tabIndex = -1;
  focusedCell = index;
  cells[index].tabIndex = 0;
});

grid.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    clearSelection();
    result.textContent = 'Đang chơi';
    return;
  }
  const direction = ARROWS[event.key];
  if (!direction) return;
  event.preventDefault();
  const [dr, dc] = direction;
  const row = Math.floor(focusedCell / SIZE) + dr;
  const col = focusedCell % SIZE + dc;
  if (!isInside(row, col)) return;
  const index = row * SIZE + col;
  focusCell(index);
  if (anchor !== undefined) preview(pathBetween(anchor, index));
});

startButton.addEventListener('click', startGame);
restartButton.addEventListener('click', startGame);
