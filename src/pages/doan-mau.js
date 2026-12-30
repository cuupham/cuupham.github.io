import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:doan-mau:best';
const ROUND_COUNT = 10;
const POINTS_PER_ANSWER = 10;
const FIRST_ROUND_MS = 10_000;
const ROUND_STEP_MS = 500;

const playArea = document.querySelector('#play-area');
const game = playArea.closest('.game');
const deck = game.querySelector('.doan-mau-deck');
const siteHeader = document.querySelector('.site-header');
const word = document.querySelector('#color-word');
const choices = [...document.querySelectorAll('.doan-mau-choices button')];
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const toolbarReplay = deck.querySelector('[data-game-restart="start"]');
const status = document.querySelector('#round-status');
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

const colors = [
  { id: 'red', label: 'Đỏ' },
  { id: 'yellow', label: 'Vàng' },
  { id: 'green', label: 'Xanh lá' },
  { id: 'blue', label: 'Xanh dương' },
];
const pairs = colors.flatMap(text => colors.filter(ink => ink !== text).map(ink => ({ text, ink })));
const secondsFormat = new Intl.NumberFormat('vi', { maximumFractionDigits: 1 });
const sounds = {
  correct: [520, 760, .12],
  wrong: [320, 190, .16],
  timeout: [230, 130, .22],
};

let round = 0;
let correct = 0;
let best = loadBest();
let pair;
let deadline;
let timer;
let audio;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isInteger(saved) && saved >= 0 && saved <= ROUND_COUNT * POINTS_PER_ANSWER
      && saved % POINTS_PER_ANSWER === 0) return saved;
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

function beep(result) {
  if (audio?.state !== 'running') return;
  const [from, to, duration] = sounds[result];
  const startTime = audio.currentTime;
  const endTime = startTime + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(from, startTime);
  oscillator.frequency.exponentialRampToValueAtTime(to, endTime);
  gain.gain.setValueAtTime(.065, startTime);
  gain.gain.exponentialRampToValueAtTime(.001, endTime);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(startTime);
  oscillator.stop(endTime);
}

function showTime(remaining) {
  const seconds = Math.ceil(Math.max(0, remaining) / 100) / 10;
  const display = `${secondsFormat.format(seconds)} giây`;
  if (timeOutput.value !== display) timeOutput.value = display;
}

function beginRound() {
  round++;
  const available = pairs.filter(candidate => candidate !== pair);
  pair = available[Math.floor(Math.random() * available.length)];
  word.textContent = pair.text.label.toLocaleUpperCase('vi');
  word.dataset.color = pair.ink.id;
  roundOutput.value = `${round}/${ROUND_COUNT}`;

  const duration = FIRST_ROUND_MS - (round - 1) * ROUND_STEP_MS;
  deadline = performance.now() + duration;
  showTime(duration);
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge - .25 && bottom <= window.innerHeight + .25) return;
  const options = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(options);
  else window.scrollBy(options);
}

function finishGame(message) {
  const revealResult = playArea.contains(document.activeElement);
  clearInterval(timer);
  playArea.dataset.phase = 'finished';
  choices.forEach(button => { button.disabled = true; });

  const score = correct * POINTS_PER_ANSWER;
  best = Math.max(best, loadBest(), score);
  bestOutput.value = best;
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}

  showTime(0);
  gameStatus.textContent = 'Kết thúc ván!';
  summary.textContent = `${score} điểm · Đúng ${correct}/${ROUND_COUNT} vòng · Kỷ lục ${best} điểm`;
  status.textContent = message;
  start.textContent = 'Chơi lại';
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (revealResult) {
    start.focus({ preventScroll: true });
    showPlayDeck();
  }
}

function endRound(color) {
  if (playArea.dataset.phase !== 'playing') return;
  const expired = performance.now() >= deadline;
  const isCorrect = !expired && color === pair.ink.id;
  if (isCorrect) {
    correct++;
    scoreOutput.value = correct * POINTS_PER_ANSWER;
  }
  beep(expired ? 'timeout' : isCorrect ? 'correct' : 'wrong');

  let message = `Vòng ${round} đúng, +${POINTS_PER_ANSWER} điểm.`;
  if (!isCorrect) {
    const result = expired ? 'hết giờ' : 'sai';
    message = `Vòng ${round} ${result}. Màu mực là ${pair.ink.label.toLocaleLowerCase('vi')}.`;
  }
  if (round === ROUND_COUNT) {
    finishGame(message);
    return;
  }
  status.textContent = message;
  beginRound();
}

function tick() {
  const remaining = deadline - performance.now();
  if (remaining <= 0) {
    endRound();
    return;
  }
  showTime(remaining);
}

start.addEventListener('click', () => {
  if (playArea.dataset.phase === 'playing') return;
  unlockAudio();
  round = 0;
  correct = 0;
  scoreOutput.value = 0;
  best = Math.max(best, loadBest());
  bestOutput.value = best;
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  status.textContent = 'Đang chơi. Hãy chọn màu mực.';
  choices.forEach(button => { button.disabled = false; });
  choices[0].focus({ preventScroll: true });
  showPlayDeck();
  beginRound();
  timer = setInterval(tick, 100);
});

choices.forEach(button => {
  button.addEventListener('click', () => endRound(button.dataset.color));
});

deck.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || !event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  // Native Enter clicks on every keydown, including repeats after this game moves focus.
  if (event.target === start || event.target === toolbarReplay || choices.includes(event.target)) {
    event.preventDefault();
  }
});

playArea.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'playing' || event.altKey || event.ctrlKey || event.metaKey) return;
  if (!/^[1-4]$/.test(event.key) || event.repeat) return;
  event.preventDefault();
  const button = choices[Number(event.key) - 1];
  button.focus({ preventScroll: true });
  endRound(button.dataset.color);
});

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  if (fullscreen === wasFullscreen) return;
  wasFullscreen = fullscreen;
  requestAnimationFrame(() => {
    if (fullscreen || deck.contains(document.activeElement)) showPlayDeck();
  });
});

bestOutput.value = best;
