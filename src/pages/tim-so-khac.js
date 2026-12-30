import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:tim-so-khac:best';
const GRID_SIZE = 5;
const ROUND_COUNT = 10;
const ROUND_MS = 15_000;
const PENALTY_MS = 5_000;
const POINTS_PER_ROUND = 10;
const DISTINCT_DIGITS = ['18', '27', '34', '49', '59'];
const SIMILAR_DIGITS = ['17', '25', '38', '56', '68', '89'];

const game = document.querySelector('.tim-so-khac-game');
const deck = game.querySelector('.tim-so-khac-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const grid = document.querySelector('#number-grid');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const timerOutput = document.querySelector('#timer');
const bestOutput = document.querySelector('#best');
const status = document.querySelector('#round-status');

let roundNumber = 0;
let correctCount = 0;
let oddIndex;
let selectedIndex = 0;
let wrongCell;
let deadline;
let timer;
let audio;
let best = loadBest();
bestOutput.value = best;

const cells = Array.from({ length: GRID_SIZE ** 2 }, (_, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.tabIndex = index === 0 ? 0 : -1;
  button.textContent = '·';
  button.addEventListener('click', () => chooseCell(index));
  return button;
});
grid.append(...cells);

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function saveBest(score) {
  const saved = loadBest();
  best = Math.max(best, saved, score);
  bestOutput.value = best;
  if (best > saved) {
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
  }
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

function randomIndex(length) {
  return Math.floor(Math.random() * length);
}

function numberPair(round) {
  // Các vòng sau dùng chữ số giống nhau hơn và thêm nhiều chữ số chung.
  const digitCount = round <= 2 ? 1 : Math.max(2, Math.ceil(round / 2) - 1);
  const differentDigit = randomIndex(digitCount);
  const pairs = round <= 4 ? DISTINCT_DIGITS : SIMILAR_DIGITS;
  const pair = pairs[randomIndex(pairs.length)];
  const digits = Array.from({ length: digitCount }, (_, index) =>
    String(index === 0 && digitCount > 1 ? 1 + randomIndex(9) : randomIndex(10)));
  const commonDigit = randomIndex(2);
  digits[differentDigit] = pair[commonDigit];
  const common = digits.join('');
  digits[differentDigit] = pair[1 - commonDigit];
  return [common, digits.join('')];
}

function focusCell(index) {
  cells[selectedIndex].tabIndex = -1;
  selectedIndex = index;
  cells[index].tabIndex = 0;
  cells[index].focus({ preventScroll: true });
}

function renderTimer(remaining) {
  const seconds = Math.max(0, Math.ceil(remaining / 1_000));
  const label = `${seconds} giây`;
  if (timerOutput.value !== label) timerOutput.value = label;
  timerOutput.toggleAttribute('data-urgent', seconds <= 5);
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge - .25 && bottom <= window.innerHeight + .25) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function beginRound(message) {
  roundNumber++;
  const [common, different] = numberPair(roundNumber);
  oddIndex = randomIndex(cells.length);
  wrongCell?.removeAttribute('data-wrong');
  wrongCell = undefined;
  for (const [index, cell] of cells.entries()) {
    cell.textContent = index === oddIndex ? different : common;
  }
  roundOutput.value = `${roundNumber}/${ROUND_COUNT}`;
  status.textContent = message ?? 'Hãy tìm ô có số khác.';
  showPlayDeck();
  deadline = performance.now() + ROUND_MS;
  renderTimer(ROUND_MS);
}

function startGame() {
  if (playArea.dataset.phase === 'playing') return;
  unlockAudio();
  best = Math.max(best, loadBest());
  bestOutput.value = best;
  roundNumber = 0;
  correctCount = 0;
  scoreOutput.value = 0;
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  grid.inert = false;
  beginRound();
  focusCell(0);
  timer = window.setInterval(tick, 100);
}

function finishGame() {
  window.clearInterval(timer);
  playArea.dataset.phase = 'finished';
  grid.inert = true;
  const score = correctCount * POINTS_PER_ROUND;
  saveBest(score);
  gameStatus.textContent = 'Hoàn thành 10 vòng!';
  summary.textContent = `Tổng điểm: ${score}. Số vòng đúng: ${correctCount}/${ROUND_COUNT}. Kỷ lục: ${best} điểm.`;
  status.textContent = `Hoàn thành! ${score} điểm.`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  restartButton.focus({ preventScroll: true });
  showPlayDeck();
}

function advanceRound(message, delay) {
  if (roundNumber === ROUND_COUNT) {
    finishGame();
    return;
  }
  beep(540, 760, .12, delay);
  beginRound(message);
}

function timeOut(message = 'Hết giờ.', delay = 0) {
  renderTimer(0);
  beep(365, 155, .23, delay);
  advanceRound(message, delay + .25);
}

function tick() {
  const remaining = deadline - performance.now();
  if (remaining <= 0) {
    timeOut();
    return;
  }
  renderTimer(remaining);
}

function chooseCell(index) {
  if (playArea.dataset.phase !== 'playing') return;
  if (performance.now() >= deadline) {
    timeOut();
    return;
  }

  focusCell(index);
  if (index === oddIndex) {
    correctCount++;
    scoreOutput.value = correctCount * POINTS_PER_ROUND;
    beep(520, 880, .12);
    advanceRound('Đúng rồi!', .14);
    return;
  }

  wrongCell?.removeAttribute('data-wrong');
  wrongCell = cells[index];
  wrongCell.setAttribute('data-wrong', '');
  deadline -= PENALTY_MS;
  beep(230, 120, .16);
  const remaining = deadline - performance.now();
  if (remaining <= 0) {
    timeOut('Sai rồi, mất 5 giây. Hết giờ.', .18);
    return;
  }
  renderTimer(remaining);
  status.textContent = `Sai rồi, mất 5 giây. Còn ${timerOutput.value}.`;
}

grid.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;

  let index = cells.indexOf(event.target);
  if (index === -1) return;
  const column = index % GRID_SIZE;
  switch (event.key) {
    case 'ArrowLeft':
      if (column > 0) index--;
      break;
    case 'ArrowRight':
      if (column < GRID_SIZE - 1) index++;
      break;
    case 'ArrowUp':
      if (index >= GRID_SIZE) index -= GRID_SIZE;
      break;
    case 'ArrowDown':
      if (index < cells.length - GRID_SIZE) index += GRID_SIZE;
      break;
    case 'Enter':
      event.preventDefault();
      if (!event.repeat) chooseCell(index);
      return;
    default:
      return;
  }
  event.preventDefault();
  focusCell(index);
});

startButton.addEventListener('click', startGame);
restartButton.addEventListener('click', startGame);
document.addEventListener('fullscreenchange', () => {
  if (playArea.dataset.phase !== 'ready') requestAnimationFrame(showPlayDeck);
});
