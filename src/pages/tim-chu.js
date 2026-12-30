import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { THEMES } from '../features/tim-chu/word-bank.js';
import { makePuzzle, SIZE, STAGES } from '../features/tim-chu/puzzle.js';
import { BEST_TIM_CHU_KEY, LEGACY_TIM_CHU_KEY } from '../features/tim-chu/records.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const WORD_POINTS = 100;
const HINT_SECONDS = 15;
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
const game = startButton.closest('[data-game-id]');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const foundOutput = document.querySelector('#words-found');
const timeOutput = document.querySelector('#time-left');
const bestOutput = document.querySelector('#best-score');
const roundOutput = document.querySelector('#round');
const hintButton = document.querySelector('#show-hint');
const legacyRecord = document.querySelector('#legacy-record');

let theme;
let letters = [];
let words = [];
let cells = [];
let focusedCell = 0;
let score = 0;
let found = 0;
let best = loadBest();
let stageIndex = 0;
let runThemes = [];
let awaitingNext = false;
let hintUsed = false;
let hintedWord;
let deadline = 0;
let timer;
let anchor;
let pointer;
let startPress;
let audio;

bestOutput.value = best;
renderScore();
renderTime(STAGES[0].seconds);
hintButton.textContent = `Gợi ý (−${HINT_SECONDS} giây)`;
const legacyBest = loadBest(LEGACY_TIM_CHU_KEY);
legacyRecord.hidden = legacyBest === 0;
legacyRecord.textContent = `Kỷ lục bản một màn: ${legacyBest} điểm (giữ riêng).`;

function loadBest(key = BEST_TIM_CHU_KEY) {
  try {
    const saved = Number(readStorageText(key));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest() {
  best = Math.max(best, loadBest());
  if (score > best) {
    best = score;
    try {
      writeStorageText(BEST_TIM_CHU_KEY, String(best));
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
  const AudioContext = getAudioContextConstructor();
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
  foundOutput.value = `${found}/${STAGES[stageIndex].wordCount}`;
  roundOutput.value = `${stageIndex + 1}/${STAGES.length}`;
}

function updateHint(seconds) {
  hintButton.disabled = grid.inert || hintUsed || seconds <= HINT_SECONDS;
  hintButton.textContent = hintUsed ? 'Đã dùng gợi ý' : `Gợi ý (−${HINT_SECONDS} giây)`;
}

function checkTime() {
  const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  renderTime(seconds);
  updateHint(seconds);
  if (seconds === 0) endGame(false);
  return seconds;
}

function startGame() {
  const available = [...THEMES];
  const first = randomItem(available.filter(candidate => candidate !== runThemes[0]));
  available.splice(available.indexOf(first), 1);
  runThemes = [first];
  while (runThemes.length < STAGES.length) {
    runThemes.push(available.splice(Math.floor(Math.random() * available.length), 1)[0]);
  }
  stageIndex = 0;
  score = 0;
  hintUsed = false;
  openAudio();
  startStage();
}

function startStage() {
  startPress = undefined;
  clearInterval(timer);
  clearSelection();
  awaitingNext = false;
  hintedWord = undefined;
  const seconds = STAGES[stageIndex].seconds;
  const puzzle = makePuzzle(stageIndex, runThemes[stageIndex]);
  theme = runThemes[stageIndex];
  words = puzzle.words.map(word => ({ ...word, found: false }));
  letters = puzzle.letters;
  found = 0;
  renderBoard();
  renderWords();
  renderScore();
  renderTime(seconds);
  updateBest();
  result.textContent = 'Đang chơi';
  overlay.dataset.gameState = 'playing';
  overlay.hidden = true;
  grid.inert = false;
  restartButton.hidden = false;
  focusCell(0);
  updateHint(seconds);
  deadline = performance.now() + seconds * 1000;
  timer = setInterval(checkTime, 100);
}

function showHint() {
  if (grid.inert || hintUsed || checkTime() <= HINT_SECONDS) return;
  hintedWord = words.find(word => !word.found);
  if (!hintedWord) return;
  hintUsed = true;
  deadline -= HINT_SECONDS * 1000;
  const start = hintedWord.path[0];
  cells[start].classList.add('is-hinted');
  hintedWord.entry.classList.add('is-hinted');
  result.textContent = `“${hintedWord.label}” bắt đầu ở hàng ${Math.floor(start / SIZE) + 1}, cột ${start % SIZE + 1}. Trừ ${HINT_SECONDS} giây.`;
  checkTime();
  focusCell(start);
}

function endGame(won, bonus = 0) {
  startPress = undefined;
  clearInterval(timer);
  clearSelection();
  grid.inert = true;
  updateHint(0);
  awaitingNext = won && stageIndex + 1 < STAGES.length;
  restartButton.hidden = !awaitingNext;
  result.textContent = '';
  status.textContent = awaitingNext ? `Xong màn ${stageIndex + 1}!` : won ? 'Hoàn thành cả ba màn!' : 'Hết giờ!';
  summary.textContent = won
    ? `${score} điểm · Màn này thưởng ${bonus} điểm thời gian.`
    : `Dừng ở màn ${stageIndex + 1}/${STAGES.length} · ${score} điểm.`;
  overlay.dataset.gameState = awaitingNext ? 'between' : 'result';
  startButton.textContent = awaitingNext ? 'Sang màn tiếp' : 'Chơi lại';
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

  if (word === hintedWord) {
    cells[word.path[0]].classList.remove('is-hinted');
    word.entry.classList.remove('is-hinted');
    hintedWord = undefined;
  }
  word.found = true;
  word.entry.classList.add('is-found');
  word.entry.setAttribute('aria-label', `${word.label}, đã tìm`);
  path.forEach(index => cells[index].classList.add('is-found'));
  found += 1;
  const won = found === STAGES[stageIndex].wordCount;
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
  if (!direction || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
  event.preventDefault();
  const [dr, dc] = direction;
  const row = Math.floor(focusedCell / SIZE) + dr;
  const col = focusedCell % SIZE + dc;
  if (!isInside(row, col)) return;
  const index = row * SIZE + col;
  focusCell(index);
  if (anchor !== undefined) preview(pathBetween(anchor, index));
});

game.addEventListener('pointerdown', event => {
  if (!event.isPrimary) return;
  startPress = event.button === 0 && !overlay.hidden && startButton.contains(event.target)
    ? { id: event.pointerId, released: false }
    : undefined;
}, true);

game.addEventListener('pointerup', event => {
  if (event.pointerId !== startPress?.id) return;
  if (startButton.contains(event.target)) startPress.released = true;
  else startPress = undefined;
}, true);

game.addEventListener('pointercancel', event => {
  if (event.pointerId === startPress?.id) startPress = undefined;
}, true);

startButton.addEventListener('click', event => {
  const press = startPress;
  startPress = undefined;
  const fromPointer = event.detail !== 0 || !!event.pointerType;
  // A touch released on the board can click the newly shown button. Require
  // a fresh press on the button, without changing native keyboard/AT clicks.
  // Legacy MouseEvent clicks lack pointerId but still have a pointer sequence.
  const matchesPointer = press?.released && (event.pointerId === undefined || event.pointerId === press.id);
  if (overlay.hidden || (fromPointer && !matchesPointer)) {
    event.preventDefault();
    event.stopImmediatePropagation(); // Do not report a rejected game entry.
    return;
  }
  if (!awaitingNext) {
    startGame();
  } else {
    stageIndex += 1;
    startStage();
  }
}, true);
hintButton.addEventListener('click', showHint);
restartButton.addEventListener('click', startGame);
