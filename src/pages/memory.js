import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { buildDeck, PAIR_COUNT, SYMBOL_META } from '../features/memory/memory-game.js';
import { bestKey, readGameRecord, recordGamePlay, writeGameRecord } from '../features/shared/game-common.js';
import { taoGameOverlay } from '../features/overlay/game-overlay.js';

initThemeToggle();
initReveal();

const BEST_KEY = bestKey('memory');
const FLIP_BACK_MS = 700;
const TIMER_TICK_MS = 1000;

const boardEl = document.getElementById('memory-board');
const statusEl = document.getElementById('game-status');
const overlay = document.getElementById('game-overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySub = document.getElementById('overlay-sub');
const overlayButton = document.getElementById('overlay-action');
const movesEl = document.getElementById('moves');
const timeEl = document.getElementById('time');
const bestEl = document.getElementById('best');
const restartButton = document.getElementById('restart');

let deck = [];
let cards = [];
let flipped = [];
let matchedCardCount = 0;
let moves = 0;
let startedAt = 0;
let timerId = null;
let mismatchTimerId = null;
let lock = false;
let started = false;

function loadBest() {
  return readGameRecord(BEST_KEY) ?? {};
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function renderBest() {
  const best = loadBest();
  const parts = [];
  if (typeof best.moves === 'number') parts.push(`ít lượt nhất: ${best.moves} lượt`);
  if (typeof best.seconds === 'number') parts.push(`nhanh nhất: ${formatTime(best.seconds)}`);
  bestEl.textContent = parts.length > 0 ? parts.join(' · ') : 'chưa có';
}

function renderRestart() {
  restartButton.hidden = !started;
}

function renderHud(seconds = 0) {
  movesEl.textContent = String(moves);
  timeEl.textContent = formatTime(seconds);
}

const gameOverlay = taoGameOverlay({ overlay, title: overlayTitle, sub: overlaySub, action: overlayButton });

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function startTimer() {
  stopTimer();
  startedAt = Date.now();
  timerId = setInterval(() => {
    timeEl.textContent = formatTime(elapsedSeconds());
  }, TIMER_TICK_MS);
}

function elapsedSeconds() {
  return Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
}

function buildBoard() {
  deck = buildDeck();
  boardEl.innerHTML = '';
  cards = deck.map((card, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'memory-card';
    button.setAttribute('aria-label', `Thẻ ${index + 1}, chưa lật`);
    button.innerHTML =
      '<span class="memory-card-inner">' +
      '<span class="memory-card-face memory-card-back" aria-hidden="true"></span>' +
      `<span class="memory-card-face memory-card-front symbol-${card.symbol}" aria-hidden="true">${SYMBOL_META[card.symbol].svg}</span>` +
      '</span>';
    button.addEventListener('click', () => flip(index));
    boardEl.appendChild(button);
    return button;
  });
}

function newGame() {
  stopTimer();
  clearTimeout(mismatchTimerId);
  mismatchTimerId = null;
  flipped = [];
  matchedCardCount = 0;
  moves = 0;
  lock = false;
  started = false;
  renderRestart();
  renderHud();
  renderBest();
  buildBoard();
  gameOverlay.hide();
  statusEl.textContent = 'Nhấn một thẻ bất kỳ để bắt đầu.';
}

function flip(index) {
  const button = cards[index];
  if (lock || !started && overlay.hidden === false) return;
  if (flipped.includes(index) || button.classList.contains('is-flipped') || button.classList.contains('is-matched')) return;

  if (!started) {
    started = true;
    recordGamePlay(boardEl.closest('.game'));
    renderRestart();
    startTimer();
    statusEl.textContent = 'Tìm hai thẻ giống nhau.';
  }

  button.classList.add('is-flipped');
  button.setAttribute('aria-label', `Thẻ ${index + 1}: ${SYMBOL_META[deck[index].symbol].label}`);
  flipped.push(index);

  if (flipped.length < 2) return;

  moves += 1;
  renderHud(elapsedSeconds());
  const [first, second] = flipped;
  flipped = [];

  if (deck[first].symbol === deck[second].symbol) {
    cards[first].classList.add('is-matched');
    cards[second].classList.add('is-matched');
    cards[first].disabled = true;
    cards[second].disabled = true;
    matchedCardCount += 2;
    if (matchedCardCount === PAIR_COUNT * 2) win();
  } else {
    lock = true;
    mismatchTimerId = setTimeout(() => {
      mismatchTimerId = null;
      for (const i of [first, second]) {
        cards[i].classList.remove('is-flipped');
        cards[i].setAttribute('aria-label', `Thẻ ${i + 1}, chưa lật`);
      }
      lock = false;
    }, FLIP_BACK_MS);
  }
}

function win() {
  stopTimer();
  const seconds = elapsedSeconds();
  renderHud(seconds);
  const best = loadBest();
  const newBestMoves = typeof best.moves !== 'number' || moves < best.moves;
  const newBestTime = typeof best.seconds !== 'number' || seconds < best.seconds;
  const next = {
    moves: newBestMoves ? moves : best.moves,
    seconds: newBestTime ? seconds : best.seconds,
  };
  const recordSaved = (newBestMoves || newBestTime) && writeGameRecord(BEST_KEY, next);
  renderBest();
  const note = recordSaved ? ' Kỷ lục mới!' : '';
  const message = `Hoàn thành sau ${moves} lượt, ${formatTime(seconds)}.${note}`;
  statusEl.textContent = message;
  gameOverlay.show('Bạn thắng!', message, 'Chơi lại');
}

overlayButton.addEventListener('click', newGame);
restartButton.addEventListener('click', newGame);

newGame();
gameOverlay.show('Lật thẻ nhớ', `Tìm đủ ${PAIR_COUNT} cặp thẻ giống nhau.`, 'Bắt đầu');
