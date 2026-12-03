import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:dao-vang:best';
const GAME_SECONDS = 60;
const GOLD_WIDTH = 28;
const ROCK_WIDTH = 74;
const START_SPEED = 120;
const END_SPEED = 360;

const playArea = document.querySelector('#play-area');
const dial = document.querySelector('#dial');
const needle = document.querySelector('#needle');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const actions = document.querySelector('#game-actions');
const dig = document.querySelector('#dig');
const scoreOutput = document.querySelector('#score');
const timeOutput = document.querySelector('#time');
const hitsOutput = document.querySelector('#hits');
const bestOutput = document.querySelector('#best');

let best = readBest();
let score = 0;
let hits = 0;
let startedAt;
let angle;
let goldStart;
let rockStart;
let audio;

function readBest() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const value = Number(stored);
    if (stored && Number.isSafeInteger(value)) return value;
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

function updateHud() {
  scoreOutput.value = score;
  hitsOutput.value = hits;
  bestOutput.value = best ?? '—';
}

function chooseZones() {
  goldStart = Math.random() * 360;
  rockStart = 52 + Math.random() * 200;
  dial.style.setProperty('--gold-start', `${goldStart}deg`);
  dial.style.setProperty('--rock-start', `${rockStart}deg`);
}

function updateClock(elapsed) {
  const averageSpeed = START_SPEED + (END_SPEED - START_SPEED) * elapsed / (2 * GAME_SECONDS);
  angle = (elapsed * averageSpeed) % 360;
  needle.style.rotate = `${angle}deg`;

  const remaining = `${Math.ceil(GAME_SECONDS - elapsed)} giây`;
  if (timeOutput.value !== remaining) timeOutput.value = remaining;
}

function finishGame() {
  best = Math.max(score, best ?? score, readBest() ?? score);
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}

  updateHud();
  timeOutput.value = '0 giây';
  playArea.dataset.phase = 'finished';
  actions.hidden = true;
  status.textContent = 'Kết thúc ván chơi';
  summary.textContent = `Tổng điểm ${score} · Số lần trúng vàng ${hits} · Kỷ lục ${best} điểm`;
  start.textContent = 'Chơi lại';
  start.hidden = false;
  start.focus({ preventScroll: true });
}

function animate(now) {
  const elapsed = Math.max(0, now - startedAt) / 1000;
  if (elapsed >= GAME_SECONDS) {
    finishGame();
    return;
  }

  updateClock(elapsed);
  requestAnimationFrame(animate);
}

function digForGold() {
  if (playArea.dataset.phase !== 'playing' || performance.now() - startedAt >= GAME_SECONDS * 1000) return;

  // Score against the angle shown in the most recent frame.
  const offset = (angle - goldStart + 360) % 360;
  if (offset < GOLD_WIDTH) {
    score += 10;
    hits++;
    status.textContent = 'Trúng vàng! +10 điểm';
    beep(880);
  } else if (offset >= rockStart && offset < rockStart + ROCK_WIDTH) {
    score -= 5;
    status.textContent = 'Trúng đá! −5 điểm';
    beep(165);
  } else {
    status.textContent = 'Đào hụt. 0 điểm';
    beep(370);
  }

  updateHud();
  chooseZones();
}

function beginGame() {
  unlockAudio();
  score = 0;
  hits = 0;
  startedAt = performance.now();
  chooseZones();
  updateHud();
  updateClock(0);
  playArea.dataset.phase = 'playing';
  status.textContent = 'Canh kim rồi đào!';
  summary.textContent = '';
  start.hidden = true;
  actions.hidden = false;
  dig.focus({ preventScroll: true });
  requestAnimationFrame(animate);
}

dial.style.setProperty('--gold-width', `${GOLD_WIDTH}deg`);
dial.style.setProperty('--rock-width', `${ROCK_WIDTH}deg`);
start.addEventListener('click', beginGame);
dig.addEventListener('click', digForGold);

document.addEventListener('keydown', event => {
  if ((event.key !== ' ' && event.key !== 'Enter') || event.altKey ||
      event.ctrlKey || event.metaKey || event.defaultPrevented) return;

  if (playArea.dataset.phase !== 'playing') return;
  if (event.target !== dig &&
      event.target.closest('button, a, input, select, textarea, [contenteditable]')) return;

  event.preventDefault();
  if (!event.repeat) digForGold();
});

updateHud();
