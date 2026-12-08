import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { createGameObjectImage, GAME_OBJECTS, warmGameObjectArt } from '../features/shared/game-object-art.js?v=9bdc8dd07895';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:nho-hinh:best';
const COLUMNS = 4;
const PREVIEW_MS = 5000;
const ROUND_MS = 90000;
const MISMATCH_MS = 1000;
const SYMBOLS = ['sun', 'moon', 'star', 'heart', 'flower', 'butterfly', 'apple', 'car']
  .map(id => GAME_OBJECTS[id]);
warmGameObjectArt(SYMBOLS);

const board = document.querySelector('#board');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const roundStatus = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const pairsOutput = document.querySelector('#pairs');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let phase = 'ready';
let deck = [];
let selected = 0;
let flipped = [];
const matched = new Set();
let best = loadBest();
let deadline = 0;
let previewTimer;
let clockTimer;
let mismatchTimer;
let audio;

const tiles = Array.from({ length: SYMBOLS.length * 2 }, (_, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'nho-hinh-tile';
  const face = createGameObjectImage();
  face.hidden = true;
  button.append(face);
  button.addEventListener('focus', () => selectTile(index));
  button.addEventListener('click', () => flipTile(index));
  board.append(button);
  return { button, face };
});

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest(score) {
  const saved = loadBest();
  best = Math.max(best, score, saved);
  if (best <= saved) return;
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}
}

function openAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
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
  gain.gain.setValueAtTime(.05, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function shuffleDeck() {
  const next = [...SYMBOLS, ...SYMBOLS];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [next[index], next[other]] = [next[other], next[index]];
  }
  if (next.every((symbol, index) => symbol === deck[index])) {
    const other = next.findIndex(symbol => symbol !== next[0]);
    [next[0], next[other]] = [next[other], next[0]];
  }
  return next;
}

function renderBoard() {
  board.dataset.phase = phase;
  for (const [index, { button, face }] of tiles.entries()) {
    const isMatched = matched.has(index);
    const faceUp = phase === 'preview' || isMatched || flipped.includes(index);
    const canFlip = phase === 'playing' && !faceUp && flipped.length < 2;
    button.dataset.state = isMatched ? 'matched' : faceUp ? 'up' : 'down';
    button.setAttribute('aria-disabled', String(!canFlip));
    const symbol = deck[index];
    const label = faceUp ? symbol.name[0].toUpperCase() + symbol.name.slice(1) : 'đang úp';
    const matchLabel = isMatched ? ', đã ghép' : '';
    button.setAttribute('aria-label', `Ô ${index + 1}: ${label}${matchLabel}`);
    face.hidden = !faceUp;
    if (!faceUp) face.removeAttribute('src');
    else if (face.getAttribute('src') !== symbol.src) face.src = symbol.src;
  }
  selectTile(selected);
}

function selectTile(index) {
  tiles[selected].button.tabIndex = -1;
  selected = index;
  tiles[selected].button.tabIndex = board.inert ? -1 : 0;
}

function updateHud() {
  scoreOutput.value = String(matched.size * 5);
  pairsOutput.value = `${matched.size / 2}/${SYMBOLS.length}`;
  bestOutput.value = String(best);
}

function updateClock() {
  const remaining = Math.max(0, deadline - performance.now());
  const time = `${Math.ceil(remaining / 1000)} giây`;
  if (timeOutput.value !== time) timeOutput.value = time;
  if (remaining === 0) finishRound(false);
  return remaining > 0;
}

function startRound() {
  openAudio();
  deck = shuffleDeck();
  matched.clear();
  flipped = [];
  phase = 'preview';
  board.inert = false;
  overlay.hidden = true;
  timeOutput.value = `${ROUND_MS / 1000} giây`;
  roundStatus.textContent = 'Ghi nhớ vị trí các hình trong 5 giây.';
  updateHud();
  selectTile(0);
  renderBoard();
  tiles[0].button.focus({ preventScroll: true });

  previewTimer = window.setTimeout(() => {
    phase = 'playing';
    deadline = performance.now() + ROUND_MS;
    renderBoard();
    roundStatus.textContent = 'Đang chơi. Lật hai ô để tìm một cặp.';
    clockTimer = window.setInterval(updateClock, 1000);
  }, PREVIEW_MS);
}

function finishRound(won) {
  window.clearTimeout(previewTimer);
  window.clearInterval(clockTimer);
  window.clearTimeout(mismatchTimer);
  phase = 'finished';
  board.inert = true;
  flipped = [];
  renderBoard();

  status.textContent = won ? 'Bạn thắng!' : 'Hết giờ!';
  summary.textContent = `Bạn ghép được ${matched.size / 2}/${SYMBOLS.length} cặp và ghi ${scoreOutput.value} điểm.`;
  roundStatus.textContent = `${status.textContent} ${summary.textContent}`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  restartButton.focus({ preventScroll: true });
  if (won) {
    beep(660, 880, .13);
    beep(880, 1320, .24, .15);
  } else {
    beep(310, 120, .38);
  }
}

function flipTile(index) {
  if (phase !== 'playing' || !updateClock()) return;
  if (matched.has(index) || flipped.includes(index) || flipped.length === 2) return;
  openAudio();
  beep(400, 530, .08);
  selectTile(index);
  flipped.push(index);

  if (flipped.length === 2) {
    const [first, second] = flipped;
    if (deck[first] === deck[second]) {
      matched.add(first);
      matched.add(second);
      flipped = [];
      updateBest(matched.size * 5);
      updateHud();
      if (matched.size === tiles.length) {
        finishRound(true);
        return;
      }
      beep(560, 830, .14, .08);
      roundStatus.textContent = `Ghép đúng cặp ${deck[index].name}, thêm 10 điểm.`;
    } else {
      beep(240, 140, .2, .08);
      roundStatus.textContent = 'Hai hình khác nhau. Các ô sẽ úp lại sau 1 giây.';
      mismatchTimer = window.setTimeout(() => {
        flipped = [];
        renderBoard();
      }, MISMATCH_MS);
    }
  }
  renderBoard();
}

board.addEventListener('keydown', event => {
  const column = selected % COLUMNS;
  let next = selected;
  switch (event.key) {
    case 'ArrowLeft': if (column > 0) next -= 1; break;
    case 'ArrowRight': if (column < COLUMNS - 1) next += 1; break;
    case 'ArrowUp': if (next >= COLUMNS) next -= COLUMNS; break;
    case 'ArrowDown': if (next < tiles.length - COLUMNS) next += COLUMNS; break;
    default: return;
  }
  event.preventDefault();
  tiles[next].button.focus();
});

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
renderBoard();
updateHud();
