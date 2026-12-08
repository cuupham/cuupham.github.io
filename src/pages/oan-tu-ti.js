import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const ROUND_DURATION = 3000;
const RESULT_DURATION = 1200;
const STARTING_LIVES = 3;
const STORAGE_KEY = 'tobirift:oan-tu-ti:best';
const HANDS = [
  { label: 'Búa', art: '#oan-hand-rock' },
  { label: 'Kéo', art: '#oan-hand-scissors' },
  { label: 'Bao', art: '#oan-hand-paper' },
];
const BEATS = [1, 2, 0];

const game = document.querySelector('.game');
const deck = game.querySelector('.oan-tu-ti-deck');
const arena = game.querySelector('.oan-tu-ti-arena');
const siteHeader = document.querySelector('.site-header');
const controls = game.querySelector('#controls');
const choiceButtons = game.querySelectorAll('[data-choice]');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const summary = game.querySelector('#game-summary');
const startButton = game.querySelector('#start');
const scoreOutput = game.querySelector('#score');
const streakOutput = game.querySelector('#streak');
const livesOutput = game.querySelector('#lives');
const bestScoreOutput = game.querySelector('#best-score');
const bestStreakOutput = game.querySelector('#best-streak');
const playerHand = game.querySelector('#player-hand');
const computerHand = game.querySelector('#computer-hand');
const playerArt = game.querySelector('#player-art');
const computerArt = game.querySelector('#computer-art');
const result = game.querySelector('#round-result');
const timeLeft = game.querySelector('#time-left');
const timeBar = game.querySelector('#time-bar');

let best = loadBest();
let score = 0;
let streak = 0;
let lives = STARTING_LIVES;
let wins = 0;
let computerChoice = 0;
let roundEndsAt = 0;
let roundTimeout;
let countdownFrame;
let audio = null;

function loadBest() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return {
      score: Number.isSafeInteger(saved?.score) && saved.score >= 0 ? saved.score : 0,
      streak: Number.isSafeInteger(saved?.streak) && saved.streak >= 0 ? saved.streak : 0,
    };
  } catch {
    return { score: 0, streak: 0 };
  }
}

function updateBest() {
  const saved = loadBest();
  best = {
    score: Math.max(best.score, saved.score, score),
    streak: Math.max(best.streak, saved.streak, streak),
  };
  if (best.score === saved.score && best.streak === saved.streak) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(best));
  } catch {}
}

function renderHud() {
  scoreOutput.value = score;
  streakOutput.value = streak;
  livesOutput.value = lives;
  bestScoreOutput.value = `${best.score} điểm`;
  bestStreakOutput.value = `Chuỗi ${best.streak} lượt`;
}

function beep(frequency, delay = 0) {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
    const start = audio.currentTime + delay;
    const end = start + 0.09;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.045, start);
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(end);
  } catch {}
}

function renderCountdown(remaining) {
  const label = `${Math.ceil(remaining / 1000)} giây`;
  if (timeLeft.textContent !== label) timeLeft.textContent = label;
  timeBar.style.transform = `scaleX(${remaining / ROUND_DURATION})`;
}

function tick() {
  const remaining = roundEndsAt - performance.now();
  if (remaining <= 0) {
    finishRound();
    return;
  }
  renderCountdown(remaining);
  countdownFrame = requestAnimationFrame(tick);
}

function renderHand(label, icon, choice, fallback = '—') {
  label.textContent = HANDS[choice]?.label ?? fallback;
  icon.setAttribute('href', HANDS[choice]?.art ?? '#oan-hand-wait');
}

function fitDeck() {
  const rect = deck.getBoundingClientRect();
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

function startRound() {
  computerChoice = Math.floor(Math.random() * HANDS.length);
  deck.dataset.phase = 'playing';
  renderHand(playerHand, playerArt);
  renderHand(computerHand, computerArt);
  result.textContent = 'Chọn tay của bạn.';
  delete result.dataset.outcome;
  for (const button of choiceButtons) {
    button.removeAttribute('aria-disabled');
    button.removeAttribute('data-selected');
  }
  renderCountdown(ROUND_DURATION);
  roundEndsAt = performance.now() + ROUND_DURATION;
  roundTimeout = setTimeout(finishRound, ROUND_DURATION);
  countdownFrame = requestAnimationFrame(tick);
}

function finishRound(choice) {
  if (!roundEndsAt) return;
  const remaining = Math.max(0, roundEndsAt - performance.now());
  if (remaining === 0) choice = undefined;
  roundEndsAt = 0;
  clearTimeout(roundTimeout);
  cancelAnimationFrame(countdownFrame);
  renderCountdown(choice === undefined ? 0 : remaining);
  deck.dataset.phase = 'resolving';
  for (const button of choiceButtons) {
    button.setAttribute('aria-disabled', 'true');
    button.toggleAttribute('data-selected', Number(button.dataset.choice) === choice);
  }

  renderHand(playerHand, playerArt, choice, 'Hết giờ');
  renderHand(computerHand, computerArt, computerChoice);
  if (choice !== undefined) beep(480);
  const outcomeDelay = choice === undefined ? 0 : 0.1;

  if (choice === computerChoice) {
    result.textContent = 'Hòa! Chuỗi thắng được giữ.';
    result.dataset.outcome = 'draw';
    beep(600, outcomeDelay);
  } else if (BEATS[choice] === computerChoice) {
    wins += 1;
    streak += 1;
    const multiplier = streak >= 5 ? 3 : streak >= 3 ? 2 : 1;
    const points = 10 * multiplier;
    score += points;
    result.textContent = `Thắng! +${points} điểm (×${multiplier}).`;
    result.dataset.outcome = 'win';
    updateBest();
    beep(820, outcomeDelay);
  } else {
    streak = 0;
    lives -= 1;
    result.textContent = choice === undefined ? 'Hết giờ! Mất 1 mạng.' : 'Thua! Mất 1 mạng.';
    result.dataset.outcome = 'loss';
    beep(240, outcomeDelay);
  }
  renderHud();

  if (lives > 0) {
    setTimeout(startRound, RESULT_DURATION);
    return;
  }

  const focusWasOnGame = arena.contains(document.activeElement);
  deck.dataset.phase = 'finished';
  controls.inert = true;
  status.textContent = 'Hết mạng!';
  summary.textContent = `${score} điểm · Thắng ${wins} lượt`;
  startButton.textContent = 'Chơi lại';
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (focusWasOnGame) startButton.focus({ preventScroll: true });
}

startButton.addEventListener('click', () => {
  score = 0;
  streak = 0;
  lives = STARTING_LIVES;
  wins = 0;
  renderHud();
  overlay.hidden = true;
  controls.inert = false;
  arena.focus({ preventScroll: true });
  beep(440);
  startRound();
  fitDeck();
});

for (const button of choiceButtons) {
  button.addEventListener('click', () => finishRound(Number(button.dataset.choice)));
}

document.addEventListener('fullscreenchange', () => {
  if (deck.contains(document.activeElement)) requestAnimationFrame(fitDeck);
});

deck.addEventListener('keydown', event => {
  if (!arena.contains(event.target) && !event.target.matches('.game-fullscreen')) return;
  if (!roundEndsAt || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
      !/^[1-3]$/.test(event.key)) return;
  event.preventDefault();
  finishRound(Number(event.key) - 1);
});

renderHud();
