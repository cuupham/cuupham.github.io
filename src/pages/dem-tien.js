import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:dem-tien:best';
const ROUND_COUNT = 10;
const ROUND_SECONDS = 20;
const FEEDBACK_MS = 1300;

const coins = [1000, 2000, 5000];
const notes = [10000, 20000, 50000];
const denominations = [...coins, ...notes];
const formatter = new Intl.NumberFormat('vi-VN');

const game = document.querySelector('[data-game-id="dem-tien"]');
const header = document.querySelector('.site-header');
const deck = game.querySelector('.cash-deck');
const playArea = game.querySelector('#play-area');
const overlay = game.querySelector('[data-game-overlay]');
const feedback = game.querySelector('#round-feedback');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const quiz = document.querySelector('#quiz');
const money = document.querySelector('#money');
const answerButtons = [...document.querySelectorAll('#answers button')];
const answerLabels = [...document.querySelectorAll('#answers button span:last-child')];
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let best = readBest();
let correctCount = 0;
let roundIndex = 0;
let total;
let correctIndex;
let deadline = null;
let clockFrame;
let audio;

function readBest() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const value = Number(stored);
    if (stored && Number.isInteger(value) && value >= 0 && value <= ROUND_COUNT * 10) return value;
  } catch {}
  return null;
}

function unlockAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;

  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

function beep(frequency) {
  if (audio?.state !== 'running') return;

  const now = audio.currentTime;
  const end = now + .14;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(.08, now);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(end);
}

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function formatMoney(value) {
  return `${formatter.format(value)} đ`;
}

function makeMoneyCard(value) {
  const card = document.createElement('li');
  card.className = coins.includes(value) ? 'dem-tien-coin' : 'dem-tien-note';
  card.dataset.value = value;
  card.textContent = formatMoney(value);
  return card;
}

function fitPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : header.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge, Math.max(0, bottom - innerHeight)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function finishGame() {
  const restoreFocus = quiz.contains(document.activeElement);
  const score = correctCount * 10;
  best = Math.max(score, best ?? 0, readBest() ?? 0);
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}

  bestOutput.value = best;
  playArea.dataset.phase = 'finished';
  quiz.inert = true;
  status.textContent = 'Kết thúc ván chơi';
  summary.textContent = `Tổng điểm ${score} · Số vòng đúng ${correctCount}/${ROUND_COUNT} · Kỷ lục ${best} điểm`;
  start.textContent = 'Chơi lại';
  start.hidden = false;
  overlay.hidden = false;
  if (restoreFocus) {
    start.focus({ preventScroll: true });
    fitPlayDeck();
  }
}

function resolveRound(choice, focusTarget) {
  if (deadline === null) return;

  const expired = performance.now() >= deadline;
  deadline = null;
  cancelAnimationFrame(clockFrame);
  if (!expired) focusTarget?.focus({ preventScroll: true });
  const answer = formatMoney(total);

  if (expired) {
    timeOutput.value = '0 giây';
    feedback.textContent = `Hết giờ! Đáp án là ${answer}.`;
    beep(330);
  } else if (choice === correctIndex) {
    correctCount++;
    scoreOutput.value = correctCount * 10;
    feedback.textContent = 'Chính xác! +10 điểm';
    beep(880);
  } else {
    feedback.textContent = `Chưa đúng! Đáp án là ${answer}.`;
    beep(165);
  }

  answerButtons[correctIndex].dataset.correct = '';
  answerButtons.forEach(button => button.setAttribute('aria-disabled', 'true'));

  setTimeout(() => {
    roundIndex++;
    if (roundIndex === ROUND_COUNT) finishGame();
    else beginRound();
  }, FEEDBACK_MS);
}

function updateClock() {
  const remaining = deadline - performance.now();
  if (remaining <= 0) {
    resolveRound();
    return;
  }

  const display = `${Math.ceil(remaining / 1000)} giây`;
  if (timeOutput.value !== display) timeOutput.value = display;
  clockFrame = requestAnimationFrame(updateClock);
}

function beginRound(refit = quiz.contains(document.activeElement)) {
  const extraCount = 1 + Math.floor(roundIndex / 3);
  const extra = Array.from({ length: extraCount }, () => pick(denominations));
  const values = shuffled([pick(coins), pick(notes), ...extra]);
  total = values.reduce((sum, value) => sum + value, 0);

  // Đáp án nhiễu mô phỏng việc bỏ sót hoặc đọc nhầm một mệnh giá.
  const distractors = new Set();
  for (const value of values) {
    distractors.add(total - value);
    for (const other of denominations) {
      if (other !== value) distractors.add(total - value + other);
    }
  }

  const options = shuffled([total, ...shuffled(distractors).slice(0, 3)]);
  correctIndex = options.indexOf(total);
  roundOutput.value = `${roundIndex + 1}/${ROUND_COUNT}`;
  feedback.textContent = '';

  money.replaceChildren(...values.map(makeMoneyCard));
  answerButtons.forEach((button, index) => {
    answerLabels[index].textContent = formatMoney(options[index]);
    button.removeAttribute('aria-disabled');
    delete button.dataset.correct;
  });

  if (refit) fitPlayDeck();
  deadline = performance.now() + ROUND_SECONDS * 1000;
  updateClock();
}

function beginGame() {
  if (playArea.dataset.phase === 'playing') return;

  unlockAudio();
  correctCount = 0;
  roundIndex = 0;
  scoreOutput.value = 0;
  summary.textContent = '';
  playArea.dataset.phase = 'playing';
  start.hidden = true;
  overlay.hidden = true;
  quiz.inert = false;
  beginRound(true);
  answerButtons[0].focus({ preventScroll: true });
}

start.addEventListener('click', beginGame);
document.addEventListener('fullscreenchange', () => {
  if (playArea.dataset.phase !== 'ready') requestAnimationFrame(fitPlayDeck);
});
answerButtons.forEach((button, index) => {
  button.addEventListener('click', event => {
    // A native click or tap may not focus its button (e.g. Safari).
    resolveRound(index, event.isTrusted ? button : undefined);
  });
});

const answerKeys = ['1', '2', '3', '4'];
quiz.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target !== document.activeElement || deadline === null) return;
  const index = answerKeys.indexOf(event.key);
  if (index < 0) return;
  event.preventDefault();
  resolveRound(index);
});

bestOutput.value = best ?? 0;
