import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const ROUND_DURATION = 30_000;
const HOLE_COUNT = 9;
const BONUS_CHANCE = 0.15;
const STORAGE_KEY = 'tobirift-dap-chuot-scores';

const game = document.querySelector('.game');
const board = game.querySelector('#board');
const deck = game.querySelector('#mole-deck');
const siteHeader = document.querySelector('.site-header');
const feedback = game.querySelector('#mole-feedback');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const startButton = game.querySelector('#start');
const scoreOutput = game.querySelector('#score');
const bestOutput = game.querySelector('#best-score');
const timeOutput = game.querySelector('#time-left');

const saved = loadScores();
let score = saved?.score ?? 0;
let best = Math.max(score, saved?.best ?? 0);
let secondsLeft = ROUND_DURATION / 1000;
let roundEndsAt = 0;
let nextChangeAt = 0;
let activeMole = null;
let audio = null;

function loadScores() {
  try {
    const saved = JSON.parse(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved?.score) && saved.score >= 0 &&
        Number.isSafeInteger(saved.best) && saved.best >= 0) return saved;
  } catch {}
  return null;
}

function saveScores() {
  best = Math.max(best, loadScores()?.best ?? 0);
  bestOutput.value = best;
  try {
    writeStorageText(STORAGE_KEY, JSON.stringify({ score, best }));
  } catch {}
}

function beep(frequency, duration = 0.09) {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
    const start = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.055, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  } catch {}
}

const holes = Array.from({ length: HOLE_COUNT }, (_, index) => {
  const hole = document.createElement('button');
  const label = `Lỗ ${index + 1}`;
  hole.className = 'dap-chuot-hole';
  hole.type = 'button';
  hole.setAttribute('aria-label', label);
  hole.setAttribute('aria-keyshortcuts', String(index + 1));

  const number = document.createElement('span');
  number.className = 'dap-chuot-hole-number';
  number.setAttribute('aria-hidden', 'true');
  number.textContent = index + 1;

  const moleWindow = document.createElement('span');
  moleWindow.className = 'dap-chuot-mole-window';
  moleWindow.setAttribute('aria-hidden', 'true');
  const mole = document.createElement('span');
  mole.className = 'dap-chuot-mole';
  moleWindow.append(mole);
  hole.append(number, moleWindow);
  hole.addEventListener('click', () => whack(index));
  return { element: hole, label };
});

function scaledDelay(now, min, max) {
  const progress = 1 - (roundEndsAt - now) / ROUND_DURATION;
  return (min + Math.random() * (max - min)) * (1 - 0.55 * progress);
}

function showMole(now) {
  const index = Math.floor(Math.random() * holes.length);
  const golden = Math.random() < BONUS_CHANCE;
  const { element, label } = holes[index];
  activeMole = { index, points: golden ? 3 : 1, ready: false };
  element.dataset.mole = golden ? 'gold' : 'normal';
  element.setAttribute('aria-label', `${label}, ${golden ? 'có chuột vàng' : 'có chuột'}`);
  nextChangeAt = now + scaledDelay(now, 880, 1140);
}

function hideMole() {
  const { element, label } = holes[activeMole.index];
  delete element.dataset.mole;
  element.setAttribute('aria-label', label);
  activeMole = null;
}

function setTimeLeft(seconds) {
  if (seconds === secondsLeft) return;
  secondsLeft = seconds;
  timeOutput.toggleAttribute('data-urgent', seconds > 0 && seconds <= 5);
  timeOutput.value = `${seconds} giây`;
}

function finishRound() {
  roundEndsAt = 0;
  if (activeMole) hideMole();
  setTimeLeft(0);
  saveScores();
  status.textContent = `Hết giờ! Bạn ghi được ${score} điểm.`;
  startButton.textContent = 'Chơi lại';
  const focusWasOnGame = game.contains(document.activeElement);
  board.inert = true;
  overlay.hidden = false;
  if (focusWasOnGame) startButton.focus({ preventScroll: true });
  beep(330, 0.22);
}

function tick() {
  const now = performance.now();
  if (now >= roundEndsAt) {
    finishRound();
    return;
  }

  setTimeLeft(Math.ceil((roundEndsAt - now) / 1000));
  if (now >= nextChangeAt) {
    if (activeMole) {
      hideMole();
      nextChangeAt = now + scaledDelay(now, 250, 520);
    } else {
      showMole(now);
    }
  } else if (activeMole && !activeMole.ready) {
    // The spawn frame had a chance to show the cue. Open input on this
    // next frame without changing the spawn or expiration schedule.
    activeMole.ready = true;
  }
  window.requestAnimationFrame(tick);
}

function whack(index) {
  const now = performance.now();
  if (!roundEndsAt || now >= roundEndsAt || now >= nextChangeAt ||
      !activeMole?.ready || activeMole.index !== index) return;

  const { points } = activeMole;
  hideMole();
  nextChangeAt = now + scaledDelay(now, 250, 520);
  score += points;
  best = Math.max(best, score);
  scoreOutput.value = score;
  bestOutput.value = best;
  feedback.textContent = points === 3 ? 'Chuột vàng +3' : 'Đập trúng +1';
  beep(points === 3 ? 880 : 520);
}

function showMoleDeck() {
  const fullscreen = document.fullscreenElement === game;
  const headerBottom = fullscreen ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0);
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= headerBottom && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - headerBottom - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

startButton.addEventListener('click', () => {
  if (roundEndsAt) return;
  score = 0;
  scoreOutput.value = score;
  setTimeLeft(ROUND_DURATION / 1000);
  overlay.hidden = true;
  board.inert = false;
  feedback.textContent = 'Đang chơi.';
  game.focus({ preventScroll: true });
  showMoleDeck();
  const now = performance.now();
  roundEndsAt = now + ROUND_DURATION;
  nextChangeAt = now + scaledDelay(now, 250, 420);
  beep(440);
  window.requestAnimationFrame(tick);
});

// A focused hole can make the browser scroll the normal page as it exits
// fullscreen. Refit the live field after native fullscreen layout settles.
document.addEventListener('fullscreenchange', () => {
  if (roundEndsAt) window.requestAnimationFrame(showMoleDeck);
});

game.addEventListener('keydown', event => {
  if (event.defaultPrevented || !roundEndsAt || event.repeat ||
      event.altKey || event.ctrlKey || event.metaKey || !/^[1-9]$/.test(event.key)) return;
  // Start focuses the game; a focused hole also owns the number shortcuts.
  if (event.target !== game && !board.contains(event.target)) return;
  event.preventDefault();
  whack(Number(event.key) - 1);
});

board.append(...holes.map(hole => hole.element));
scoreOutput.value = score;
bestOutput.value = best;
if (saved) status.textContent = `Ván trước bạn ghi được ${score} điểm.`;
