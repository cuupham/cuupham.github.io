import { restoreLibraryReturn } from '../features/catalog/return-link.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:xep-bong:best';
const CAPACITY = 4;
const COLORS = [
  { id: 'red', name: 'đỏ', symbol: '●' },
  { id: 'yellow', name: 'vàng', symbol: '▲' },
  { id: 'green', name: 'lục', symbol: '■' },
  { id: 'blue', name: 'lam', symbol: '◆' },
];

const game = document.querySelector('.xep-bong-game');
restoreLibraryReturn(game.querySelector('.xep-bong-return'));
const playArea = document.querySelector('#play-area');
const siteHeader = document.querySelector('.site-header');
const tubeBoard = document.querySelector('#board');
const tubes = [...document.querySelectorAll('.xep-bong-tube')];
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const status = document.querySelector('#round-status');
const actions = document.querySelector('#game-actions');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const resultReplay = document.querySelector('#result-replay');
const shuffleButton = document.querySelector('#shuffle');
const movesOutput = document.querySelector('#moves');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let board = createBoard();
let selected = null;
let moves = 0;
let best = loadBest();
let startedAt;
let timer;
let audio;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved > 0) return saved;
  } catch {}
  return Infinity;
}

function showBest() {
  bestOutput.value = Number.isFinite(best) ? String(best) : '—';
}

function saveBest() {
  const saved = loadBest();
  best = Math.min(best, saved, moves);
  showBest();
  if (best >= saved) return;
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}
}

function unlockAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

function beep(from, to, duration, delay = 0) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime + delay;
  const end = start + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.setValueAtTime(.065, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function isSingleColor(tube) {
  return tube.every(color => color === tube[0]);
}

function canMove(source, target) {
  return source.length > 0 && target.length < CAPACITY
    && (target.length === 0 || target.at(-1) === source.at(-1));
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function hasSolution(layout) {
  const visited = new Set();

  function search() {
    if (layout.every(isSingleColor)) return true;
    if (visited.size >= 2000) return false;

    // Đổi chỗ các ống không làm thay đổi khả năng giải.
    const key = layout.map(tube => tube.join('')).sort().join('|');
    if (visited.has(key)) return false;
    visited.add(key);

    for (const source of layout) {
      if (source.length === CAPACITY && isSingleColor(source)) continue;

      for (const target of layout) {
        if (source === target || !canMove(source, target)) continue;
        if (target.length === 0 && isSingleColor(source)) continue;
        target.push(source.pop());
        const solved = search();
        source.push(target.pop());
        if (solved) return true;
      }
    }
    return false;
  }

  return search();
}

function createBoard() {
  for (let attempt = 0; attempt < 16; attempt++) {
    const balls = shuffle(COLORS.flatMap((_, color) => Array(CAPACITY).fill(color)));
    const filled = COLORS.map((_, index) =>
      balls.slice(index * CAPACITY, (index + 1) * CAPACITY));
    const layout = [...filled, [], []];
    if (filled.every(tube => !isSingleColor(tube)) && hasSolution(layout)) return layout;
  }

  // Thế dự phòng giải được bằng cách chuyển từng cặp theo vòng qua một ống trống.
  const colors = shuffle(COLORS.map((_, color) => color));
  const filled = colors.map((color, index) => {
    const next = colors[(index + 1) % colors.length];
    return [color, color, next, next];
  });
  return [...shuffle(filled), [], []];
}

function renderBoard() {
  const playing = playArea.dataset.phase === 'playing';
  tubes.forEach((button, index) => {
    const tube = board[index];
    const stack = button.firstElementChild;
    const balls = tube.map(color => {
      const ball = document.createElement('span');
      ball.className = 'xep-bong-ball';
      ball.dataset.color = COLORS[color].id;
      ball.textContent = COLORS[color].symbol;
      return ball;
    });
    stack.replaceChildren(...balls);
    button.querySelector('.xep-bong-count').textContent = `${tube.length}/${CAPACITY}`;
    const contents = tube.length
      ? `${tube.length}/${CAPACITY} bóng, từ trên xuống: ${tube.slice().reverse().map(color => COLORS[color].name).join(', ')}`
      : 'trống';
    button.setAttribute('aria-label', `Ống ${index + 1}, ${contents}`);
    button.setAttribute('aria-pressed', String(selected === index));
    button.disabled = !playing;
  });
}

function updateTime() {
  const elapsed = Math.floor((performance.now() - startedAt) / 1000);
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const seconds = String(elapsed % 60).padStart(2, '0');
  timeOutput.value = `${minutes}:${seconds}`;
}

function fitDeck() {
  const rect = playArea.getBoundingClientRect();
  if (document.fullscreenElement === game) {
    if (rect.height + 8 <= innerHeight && (rect.top < 0 || rect.bottom > innerHeight)) game.scrollTop = 0;
    return;
  }
  const headerBottom = Math.max(0, siteHeader.getBoundingClientRect().bottom);
  if (rect.height > innerHeight - headerBottom) return;
  if (rect.top < headerBottom || rect.bottom > innerHeight) {
    window.scrollBy({ top: rect.top - headerBottom - 4, behavior: 'instant' });
  }
}

function beginGame(message) {
  unlockAudio();
  clearInterval(timer);
  startedAt = performance.now();
  timeOutput.value = '00:00';
  timer = setInterval(updateTime, 250);
  selected = null;
  moves = 0;
  movesOutput.value = moves;
  best = Math.min(best, loadBest());
  showBest();
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  actions.hidden = false;
  restartButton.hidden = false;
  resultReplay.hidden = true;
  status.textContent = message;
  renderBoard();
  fitDeck();
  tubes[0].focus({ preventScroll: true });
}

function finishGame() {
  const focusWasInBoard = tubeBoard.contains(document.activeElement);
  clearInterval(timer);
  updateTime();
  saveBest();
  playArea.dataset.phase = 'won';
  gameStatus.textContent = 'Bạn đã thắng!';
  summary.textContent = `${moves} nước đi · ${timeOutput.value}`;
  status.textContent = `Bạn đã thắng sau ${moves} nước đi. Kỷ lục: ${best} nước đi.`;
  startButton.hidden = true;
  restartButton.hidden = true;
  resultReplay.hidden = false;
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  renderBoard();
  if (focusWasInBoard) resultReplay.focus({ preventScroll: true });
  beep(520, 660, .13, .12);
  beep(660, 940, .22, .25);
}

function cancelSelection() {
  if (selected === null) return;
  selected = null;
  status.textContent = 'Đã hủy chọn. Chọn một ống có bóng.';
  renderBoard();
}

function selectTube(index) {
  if (playArea.dataset.phase !== 'playing') return;
  const target = board[index];

  if (index === selected) {
    cancelSelection();
    return;
  }

  if (selected === null) {
    if (target.length === 0) {
      status.textContent = `Ống ${index + 1} đang trống. Chọn một ống có bóng.`;
      beep(300, 150, .16);
      return;
    }
    selected = index;
    status.textContent = `Đã chọn bóng ${COLORS[target.at(-1)].name} ở ống ${index + 1}.`;
    renderBoard();
    return;
  }

  const source = board[selected];
  if (!canMove(source, target)) {
    status.textContent = target.length >= CAPACITY
      ? `Ống ${index + 1} đã đầy. Chọn ống khác.`
      : `Bóng trên cùng ở ống ${index + 1} khác màu. Chọn ống khác.`;
    beep(300, 150, .16);
    return;
  }

  const color = source.pop();
  target.push(color);
  selected = null;
  moves++;
  movesOutput.value = moves;
  beep(460, 650, .10);

  if (board.every(isSingleColor)) {
    finishGame();
    return;
  }
  status.textContent = `Đã chuyển bóng ${COLORS[color].name} vào ống ${index + 1}.`;
  renderBoard();
}

tubes.forEach((button, index) => {
  button.addEventListener('click', () => selectTube(index));
});

playArea.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'playing' || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape') {
    cancelSelection();
    return;
  }
  if (!/^[1-6]$/.test(event.key)) return;
  event.preventDefault();
  if (event.repeat) return;
  const index = Number(event.key) - 1;
  tubes[index].focus({ preventScroll: true });
  selectTube(index);
});

startButton.addEventListener('click', () => beginGame('Đang chơi. Chọn một ống có bóng.'));
function restartGame() {
  board = createBoard();
  beginGame('Ván mới. Chọn một ống có bóng.');
}

restartButton.addEventListener('click', restartGame);
resultReplay.addEventListener('click', restartGame);
shuffleButton.addEventListener('click', () => {
  board = createBoard();
  beginGame('Đã xáo bóng. Chọn một ống có bóng.');
});

document.addEventListener('fullscreenchange', () => {
  if (playArea.contains(document.activeElement)) requestAnimationFrame(fitDeck);
});

showBest();
renderBoard();
