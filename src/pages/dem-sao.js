import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:dem-sao:best';
const ROUND_COUNT = 10;
const FIRST_VIEW_MS = 3000;
const VIEW_STEP_MS = 150;
const SKY_COLUMNS = 7;
const SKY_ROWS = 5;
const BEEPS = {
  correct: [540, 820, .12],
  wrong: [300, 180, .12],
  roundEnd: [650, 480, .1],
};

const playArea = document.querySelector('#play-area');
const starField = document.querySelector('#star-field');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const status = document.querySelector('#round-status');
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const bestOutput = document.querySelector('#best');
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

function loadBest() {
  try {
    const value = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(value) && value >= 0) return value;
  } catch {}
  return 0;
}

function unlockAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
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

function showAnswers() {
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
  status.textContent = 'Có bao nhiêu ngôi sao? Chọn bằng phím 1–4 hoặc nhập số sao.';
}

function beginRound() {
  round++;
  starCount = round === 1 ? randomInt(4, 8) : starCount + randomInt(1, 3);
  roundOutput.value = `${round}/${ROUND_COUNT}`;
  for (const button of answerButtons) button.textContent = '–';
  guessForm.reset();

  drawStars();
  playArea.dataset.phase = 'watching';
  overlay.hidden = true;
  status.textContent = 'Đang hiện sao. Hãy đếm nhanh!';
  status.focus({ preventScroll: true });
  playArea.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  window.setTimeout(showAnswers, FIRST_VIEW_MS - (round - 1) * VIEW_STEP_MS);
}

function finishGame() {
  playArea.dataset.phase = 'finished';
  best = Math.max(best, loadBest(), score);
  bestOutput.value = best;
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}
  gameStatus.textContent = 'Hết 10 vòng!';
  summary.textContent = `Tổng điểm ${score} · Số vòng đúng ${correctRounds}/${ROUND_COUNT} · Kỷ lục ${best} điểm`;
  start.textContent = 'Chơi lại';
}

function submitGuess(guess) {
  if (playArea.dataset.phase !== 'guessing') return;
  playArea.dataset.phase = 'feedback';
  choices.disabled = true;
  guessControls.disabled = true;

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
  start.scrollIntoView({ block: 'nearest', behavior: 'instant' });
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

document.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'guessing' || event.target === guessInput) return;
  if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (!/^[1-4]$/.test(event.key)) return;
  event.preventDefault();
  submitGuess(Number(answerButtons[Number(event.key) - 1].value));
});

bestOutput.value = best;
