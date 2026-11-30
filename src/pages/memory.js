import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { buildDeck, PAIR_COUNT } from '../features/memory/memory-game.js';

initThemeToggle();
initReveal();

const BEST_KEY = 'tobirift-memory-best';
const FLIP_BACK_MS = 700;

/** Biểu tượng vẽ bằng SVG inline (không dùng emoji làm icon chính). */
const SYMBOL_SVG = {
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>',
  flower: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="7" r="3.2"/><circle cx="17" cy="12" r="3.2"/><circle cx="12" cy="17" r="3.2"/><circle cx="7" cy="12" r="3.2"/></g><circle cx="12" cy="12" r="2.2" fill="#fff" fill-opacity=".45"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 13.5A8.5 8.5 0 0 1 10.5 4 8.5 8.5 0 1 0 20 13.5z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="4.9" y1="4.9" x2="7" y2="7"/><line x1="17" y1="17" x2="19.1" y2="19.1"/><line x1="19.1" y1="4.9" x2="17" y2="7"/><line x1="7" y1="17" x2="4.9" y2="19.1"/></g></svg>',
  diamond: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon fill="currentColor" points="12,3 20,12 12,21 4,12"/></svg>',
  clover: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="7" r="3.4"/><circle cx="17" cy="12" r="3.4"/><circle cx="12" cy="17" r="3.4"/><circle cx="7" cy="12" r="3.4"/></g><line x1="12" y1="15" x2="12" y2="22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon fill="currentColor" points="13,2 5,13 11,13 10,22 19,10 13,10"/></svg>',
};

const SYMBOL_LABEL = {
  star: 'Ngôi sao', flower: 'Bông hoa', moon: 'Mặt trăng', heart: 'Trái tim',
  sun: 'Mặt trời', diamond: 'Viên kim cương', clover: 'Cỏ ba lá', bolt: 'Tia sét',
};

const board = document.getElementById('memory-board');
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
let matchedCount = 0;
let moves = 0;
let seconds = 0;
let timerId = null;
let lock = false;
let started = false;

function loadBest() {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY)) ?? {};
  } catch {
    return {};
  }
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

function renderHud() {
  movesEl.textContent = String(moves);
  timeEl.textContent = formatTime(seconds);
}

function showOverlay(title, sub, buttonLabel) {
  overlayTitle.textContent = title;
  overlaySub.textContent = sub;
  overlayButton.textContent = buttonLabel;
  overlay.hidden = false;
  overlayButton.focus();
}

function hideOverlay() {
  overlay.hidden = true;
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function startTimer() {
  stopTimer();
  timerId = setInterval(() => {
    seconds += 1;
    timeEl.textContent = formatTime(seconds);
  }, 1000);
}

function buildBoard() {
  deck = buildDeck();
  board.innerHTML = '';
  cards = deck.map((card, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'memory-card';
    button.setAttribute('aria-label', `Thẻ ${index + 1}, chưa lật`);
    button.innerHTML =
      '<span class="memory-card-inner">' +
      '<span class="memory-card-face memory-card-back" aria-hidden="true"></span>' +
      `<span class="memory-card-face memory-card-front symbol-${card.symbol}" aria-hidden="true">${SYMBOL_SVG[card.symbol]}</span>` +
      '</span>';
    button.addEventListener('click', () => flip(index));
    board.appendChild(button);
    return button;
  });
}

function newGame() {
  stopTimer();
  flipped = [];
  matchedCount = 0;
  moves = 0;
  seconds = 0;
  lock = false;
  started = false;
  renderHud();
  renderBest();
  buildBoard();
  hideOverlay();
  statusEl.textContent = 'Nhấn một thẻ bất kỳ để bắt đầu.';
}

function flip(index) {
  const button = cards[index];
  if (lock || !started && overlay.hidden === false) return;
  if (button.classList.contains('is-flipped') || button.classList.contains('is-matched')) return;

  if (!started) {
    started = true;
    startTimer();
    statusEl.textContent = 'Tìm hai thẻ giống nhau.';
  }

  button.classList.add('is-flipped');
  button.setAttribute('aria-label', `Thẻ ${index + 1}: ${SYMBOL_LABEL[deck[index].symbol]}`);
  flipped.push(index);

  if (flipped.length < 2) return;

  moves += 1;
  renderHud();
  const [first, second] = flipped;
  flipped = [];

  if (deck[first].symbol === deck[second].symbol) {
    cards[first].classList.add('is-matched');
    cards[second].classList.add('is-matched');
    cards[first].disabled = true;
    cards[second].disabled = true;
    matchedCount += 2;
    if (matchedCount === PAIR_COUNT * 2) win();
  } else {
    lock = true;
    setTimeout(() => {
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
  const best = loadBest();
  const newBestMoves = typeof best.moves !== 'number' || moves < best.moves;
  const newBestTime = typeof best.seconds !== 'number' || seconds < best.seconds;
  const next = {
    moves: newBestMoves ? moves : best.moves,
    seconds: newBestTime ? seconds : best.seconds,
  };
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(next));
  } catch {
    // Bộ nhớ cục bộ không dùng được thì vẫn hiện kết quả ván này.
  }
  renderBest();
  const note = newBestMoves || newBestTime ? ' Kỷ lục mới!' : '';
  statusEl.textContent = `Hoàn thành sau ${moves} lượt, ${formatTime(seconds)}.${note}`;
  showOverlay(
    'Bạn thắng!',
    `Hoàn thành sau ${moves} lượt, ${formatTime(seconds)}.${note}`,
    'Chơi lại',
  );
}

overlayButton.addEventListener('click', newGame);
restartButton.addEventListener('click', newGame);

newGame();
showOverlay('Lật thẻ nhớ', 'Tìm đủ 8 cặp thẻ giống nhau.', 'Bắt đầu');
