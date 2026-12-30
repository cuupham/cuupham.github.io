import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { buildDeck, PAIR_COUNT, SYMBOL_META } from '../features/memory/memory-game.js';
import { bestKey, readGameRecord, recordGamePlay, writeGameRecord } from '../features/shared/game-common.js';
import { createGameOverlay } from '../features/overlay/game-overlay.js';

initThemeToggle();
initReveal();

const BEST_KEY = bestKey('memory');
const FLIP_BACK_MS = 700;
const TIMER_TICK_MS = 1000;

const game = document.querySelector('[data-game-id="memory"]');
const deckEl = game.querySelector('.memory-deck');
const header = document.querySelector('.site-header');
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
  if (typeof best.moves === 'number') parts.push(`${best.moves} lượt`);
  if (typeof best.seconds === 'number') parts.push(formatTime(best.seconds));
  bestEl.textContent = parts.length > 0 ? parts.join(' · ') : 'chưa có';
}

function renderHud(seconds = 0) {
  movesEl.textContent = String(moves);
  timeEl.textContent = formatTime(seconds);
}

const gameOverlay = createGameOverlay({ overlay, title: overlayTitle, sub: overlaySub, action: overlayButton });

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
  renderHud();
  renderBest();
  buildBoard();
  gameOverlay.hide();
  boardEl.inert = false;
  statusEl.textContent = 'Nhấn một thẻ bất kỳ để bắt đầu.';
}

function fitPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : header.getBoundingClientRect().bottom;
  const { top, bottom } = deckEl.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge, Math.max(0, bottom - innerHeight)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function enterRound() {
  newGame();
  cards[0].focus({ preventScroll: true });
  fitPlayDeck();
}

function flip(index) {
  const button = cards[index];
  if (lock || !started && overlay.hidden === false) return;
  if (flipped.includes(index) || button.classList.contains('is-flipped') || button.classList.contains('is-matched')) return;

  if (!started) {
    started = true;
    recordGamePlay(game);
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
    const restoreCardFocus = button === document.activeElement && button.matches(':focus-visible');
    cards[first].classList.add('is-matched');
    cards[second].classList.add('is-matched');
    cards[first].disabled = true;
    cards[second].disabled = true;
    matchedCardCount += 2;
    statusEl.textContent = `Đã tìm ${matchedCardCount / 2}/${PAIR_COUNT} cặp.`;
    if (matchedCardCount === PAIR_COUNT * 2) win();
    else if (restoreCardFocus) {
      const next = cards.slice(index + 1).find(card => !card.disabled) ?? cards.find(card => !card.disabled);
      next.focus({ preventScroll: true });
    }
  } else {
    lock = true;
    statusEl.textContent = 'Chưa khớp. Hai thẻ sẽ úp lại.';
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
  statusEl.textContent = 'Đã tìm đủ các cặp.';
  boardEl.inert = true;
  gameOverlay.show('Bạn thắng!', message, 'Chơi lại', null, { focus: false });
  overlayButton.focus({ preventScroll: true });
}

overlayButton.addEventListener('click', enterRound);
restartButton.addEventListener('click', enterRound);
document.addEventListener('fullscreenchange', () => {
  if (overlay.hidden || matchedCardCount === PAIR_COUNT * 2) requestAnimationFrame(fitPlayDeck);
});

newGame();
boardEl.inert = true;
gameOverlay.show('Lật thẻ nhớ', `Tìm đủ ${PAIR_COUNT} cặp thẻ giống nhau.`, 'Bắt đầu', null, { focus: false });
