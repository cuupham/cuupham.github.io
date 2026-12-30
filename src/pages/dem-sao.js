import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:dem-sao:best';
const ROUND_COUNT = 10;
const FIRST_VIEW_MS = 3000;
const VIEW_STEP_MS = 150;
const TENTH_MS = 100;
const countdownFormat = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const SKY_COLUMNS = 7;
const SKY_ROWS = 5;
const BEEPS = {
  correct: [540, 820, .12],
  wrong: [300, 180, .12],
  roundEnd: [650, 480, .1],
};

const game = document.querySelector('.dem-sao-game');
const deck = document.querySelector('#star-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const starField = document.querySelector('#star-field');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const status = document.querySelector('#round-status');
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');
const answerPanel = document.querySelector('#answer-panel');
const choices = document.querySelector('#choices');
const answerButtons = [...choices.querySelectorAll('button')];
const guessForm = document.querySelector('#guess-form');
const guessControls = document.querySelector('#guess-controls');
const guessInput = document.querySelector('#guess');

let best = loadBest();
let round = 0;
let score = 0;
let correctRounds = 0;
let starCount = 0;
let audio;
let countdownTick;

function loadBest() {
  try {
    const value = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(value) && value >= 0) return value;
  } catch {}
  return 0;
}

function unlockAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

function beep(kind, delay = 0) {
  if (audio?.state !== 'running') return;
  const [pitch, endPitch, duration] = BEEPS[kind];
  const begins = audio.currentTime + delay;
  const ends = begins + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(pitch, begins);
  oscillator.frequency.exponentialRampToValueAtTime(endPitch, ends);
  gain.gain.setValueAtTime(.12, begins);
  gain.gain.exponentialRampToValueAtTime(.001, ends);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(begins);
  oscillator.stop(ends);
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index--) {
    const other = randomInt(0, index);
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items;
}

function drawStars() {
  const cells = shuffle(Array.from({ length: SKY_COLUMNS * SKY_ROWS }, (_, index) => index));
  const stars = document.createDocumentFragment();
  for (const cell of cells.slice(0, starCount)) {
    const star = document.createElement('i');
    const x = (cell % SKY_COLUMNS + randomInt(30, 70) / 100) / SKY_COLUMNS;
    const y = (Math.floor(cell / SKY_COLUMNS) + randomInt(30, 70) / 100) / SKY_ROWS;
    star.style.setProperty('--star-x', `${x * 100}%`);
    star.style.setProperty('--star-y', `${y * 100}%`);
    star.style.setProperty('--star-size', `${randomInt(10, 15)}px`);
    stars.append(star);
  }
  starField.replaceChildren(stars);
}

function showCountdown(deadline) {
  const remaining = deadline - performance.now();
  const tenths = Math.ceil(remaining / TENTH_MS);
  if (tenths <= 0) return;

  timeOutput.value = `${countdownFormat.format(tenths / 10)} giây`;
  timeOutput.setAttribute('data-active', '');
  const untilNext = remaining - (tenths - 1) * TENTH_MS;
  countdownTick = window.setTimeout(() => showCountdown(deadline), Math.max(1, Math.ceil(untilNext)));
}

function showAnswers() {
  window.clearTimeout(countdownTick);
  timeOutput.removeAttribute('data-active');
  timeOutput.value = '—';
  starField.replaceChildren();
  const offsets = shuffle([-3, -2, -1, 1, 2, 3]).slice(0, 3);
  const answers = shuffle([starCount, ...offsets.map(offset => starCount + offset)]);
  answerButtons.forEach((button, index) => {
    button.value = answers[index];
    button.textContent = answers[index];
  });
  playArea.dataset.phase = 'guessing';
  choices.disabled = false;
  guessControls.disabled = false;
  answerPanel.hidden = false;
  status.textContent = 'Có bao nhiêu sao? Chọn hoặc nhấn 1–4.';
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0);
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function beginRound() {
  round++;
  starCount = round === 1 ? randomInt(4, 8) : starCount + randomInt(1, 3);
  roundOutput.value = `${round}/${ROUND_COUNT}`;
  for (const button of answerButtons) button.textContent = '–';
  guessForm.reset();
  answerPanel.hidden = true;

  drawStars();
  playArea.dataset.phase = 'watching';
  overlay.hidden = true;
  status.textContent = 'Đang hiện sao. Đếm nhanh!';
  status.focus({ preventScroll: true });
  // Restore the whole deck before the short flash starts.
  showPlayDeck();
  const viewMs = FIRST_VIEW_MS - (round - 1) * VIEW_STEP_MS;
  const deadline = performance.now() + viewMs;
  window.setTimeout(showAnswers, viewMs);
  showCountdown(deadline);
}

function finishGame() {
  playArea.dataset.phase = 'finished';
  best = Math.max(best, loadBest(), score);
  bestOutput.value = best;
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}
  gameStatus.textContent = 'Hết 10 vòng!';
  summary.textContent = `${score} điểm · Đúng ${correctRounds}/${ROUND_COUNT} vòng`;
  start.textContent = 'Chơi lại';
}

function submitGuess(guess) {
  if (playArea.dataset.phase !== 'guessing') return;
  playArea.dataset.phase = 'feedback';
  choices.disabled = true;
  guessControls.disabled = true;
  answerPanel.hidden = true;

  const difference = Math.abs(guess - starCount);
  const points = difference === 0 ? 10 : difference === 1 ? 5 : 0;
  if (difference === 0) correctRounds++;
  score += points;
  scoreOutput.value = score;
  beep(difference === 0 ? 'correct' : 'wrong');
  beep('roundEnd', .16);

  const result = difference === 0 ? 'Chính xác!' : difference === 1 ? 'Lệch 1 sao!' : 'Chưa đúng!';
  const roundSummary = `Có ${starCount} ngôi sao. +${points} điểm.`;
  if (round === ROUND_COUNT) {
    status.textContent = `${result} ${roundSummary}`;
    finishGame();
  } else {
    status.textContent = '';
    gameStatus.textContent = result;
    summary.textContent = roundSummary;
    start.textContent = 'Vòng tiếp theo';
  }
  overlay.hidden = false;
  start.focus({ preventScroll: true });
}

start.addEventListener('click', () => {
  const phase = playArea.dataset.phase;
  if (phase === 'ready' || phase === 'finished') {
    unlockAudio();
    round = 0;
    score = 0;
    correctRounds = 0;
    scoreOutput.value = score;
    best = Math.max(best, loadBest());
    bestOutput.value = best;
  } else if (phase !== 'feedback') {
    return;
  }
  beginRound();
});

for (const button of answerButtons) {
  button.addEventListener('click', () => submitGuess(Number(button.value)));
}

guessForm.addEventListener('submit', event => {
  event.preventDefault();
  if (Number.isInteger(guessInput.valueAsNumber)) submitGuess(guessInput.valueAsNumber);
});

function handleChoiceShortcut(event) {
  if (playArea.dataset.phase !== 'guessing' || event.defaultPrevented || event.repeat ||
      event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target !== document.activeElement || (event.target !== status && !answerButtons.includes(event.target))) return;
  if (!/^[1-4]$/.test(event.key)) return;
  event.preventDefault();
  submitGuess(Number(answerButtons[Number(event.key) - 1].value));
}

// Keep the default keyboard path from the focused status, and the native
// number field and navigation separate from the four answer shortcuts.
status.addEventListener('keydown', handleChoiceShortcut);
choices.addEventListener('keydown', handleChoiceShortcut);

bestOutput.value = best;
