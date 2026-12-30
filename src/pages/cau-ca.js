import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import '../features/shared/game-common.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const TURN_COUNT = 10;
const STORAGE_KEY = 'tobirift:cau-ca:best';
const FISH_TYPES = [
  { kind: 'common', name: 'Cá thường', points: 10, threshold: 0.65 },
  { kind: 'gold', name: 'Cá vàng', points: 30, threshold: 0.9 },
  { kind: 'rare', name: 'Cá hiếm', points: 50, threshold: 1 },
];

const pond = document.querySelector('#pond');
const playFrame = pond.closest('.game-frame, .cau-ca-game');
const fish = pond.querySelector('.cau-ca-fish');
const scoreOutput = document.querySelector('#score');
const turnsOutput = document.querySelector('#turns-left');
const caughtOutput = document.querySelector('#fish-caught');
const bestOutput = document.querySelector('#best-score');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const feedback = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const castButton = document.querySelector('#cast');

let best = loadBest();
let score = 0;
let turnsLeft = TURN_COUNT;
let catches = [0, 0, 0];
let fishIndex;
let timer;
let audio;

function loadBest() {
  try {
    const saved = readStorageText(STORAGE_KEY);
    if (saved !== null && /^\d+$/.test(saved)) {
      const value = Number(saved);
      if (value <= TURN_COUNT * FISH_TYPES.at(-1).points) return value;
    }
  } catch {}
  return null;
}

function saveBest() {
  best = Math.max(score, best ?? 0, loadBest() ?? 0);
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}
  bestOutput.value = best;
}

function openAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(frequency, delay = 0) {
  if (!audio || audio.state !== 'running') return;
  const start = audio.currentTime + delay;
  const end = start + 0.1;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.045, start);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function renderHud() {
  scoreOutput.value = score;
  turnsOutput.value = turnsLeft;
  caughtOutput.value = catches.reduce((total, count) => total + count, 0);
}

function startTurn() {
  const completedTurns = TURN_COUNT - turnsLeft;
  const swimDuration = 2300 - 120 * completedTurns;
  const roll = Math.random();
  fishIndex = FISH_TYPES.findIndex(type => roll < type.threshold);
  const { kind, name } = FISH_TYPES[fishIndex];
  fish.dataset.kind = kind;
  pond.style.setProperty('--swim-duration', `${swimDuration}ms`);
  delete pond.dataset.phase;
  // Apply the phase removal before starting a new swim animation.
  void pond.offsetWidth;
  pond.dataset.phase = 'swimming';
  feedback.textContent = `${name} · Chờ cá cắn câu`;

  // Cá cắn vào lần bơi ngang phao thứ hai hoặc thứ ba.
  const biteDelay = swimDuration * (Math.random() < 0.5 ? 1.5 : 2.5);
  timer = setTimeout(() => {
    pond.dataset.phase = 'bite';
    feedback.textContent = 'Cá cắn câu!';
    beep(620);
    timer = setTimeout(() => finishTurn('late'), 950 - 40 * completedTurns);
  }, biteDelay);
}

function startGame() {
  clearTimeout(timer);
  openAudio();
  score = 0;
  turnsLeft = TURN_COUNT;
  catches = [0, 0, 0];
  overlay.hidden = true;
  castButton.disabled = false;
  renderHud();
  startTurn();
  castButton.focus({ preventScroll: true });
}

function finishTurn(result) {
  clearTimeout(timer);
  pond.dataset.phase = 'between';
  turnsLeft -= 1;
  if (result === 'caught') {
    const { name, points } = FISH_TYPES[fishIndex];
    score += points;
    catches[fishIndex] += 1;
    feedback.textContent = `${name}! +${points} điểm`;
    beep(760);
    beep(980, 0.09);
  } else {
    feedback.textContent = result === 'early' ? 'Câu sớm! Mất lượt.' : 'Cá đã thoát! Mất lượt.';
    beep(185);
  }
  renderHud();

  if (turnsLeft === 0) {
    finishGame(result);
  } else {
    timer = setTimeout(startTurn, 850);
  }
}

function finishGame(result) {
  const focused = document.activeElement;
  // Only the cast and the duplicate toolbar actions lose their targets on result.
  const focusReplay = result !== 'late' || focused === castButton || pond.contains(focused) ||
    (playFrame.contains(focused) && focused.matches('[data-game-restart], .game-toolbar-library'));
  pond.dataset.phase = 'finished';
  castButton.disabled = true;
  saveBest();
  status.textContent = 'Hết 10 lượt!';
  const counts = FISH_TYPES.map(({ name }, index) => `${name} ${catches[index]}`);
  // The side HUD already shows these visually; include them when Replay
  // receives focus so the result is still complete without seeing the HUD.
  const totals = document.createElement('span');
  totals.className = 'sr-only';
  totals.textContent = `${score} điểm · Kỷ lục ${best} điểm. `;
  summary.replaceChildren(totals, counts.join(' · ') + '.');
  startButton.textContent = 'Chơi lại';
  overlay.hidden = false;
  if (focusReplay) startButton.focus({ preventScroll: true });
}

function cast() {
  if (pond.dataset.phase === 'bite') finishTurn('caught');
  if (pond.dataset.phase === 'swimming') finishTurn('early');
}

startButton.addEventListener('click', startGame);
castButton.addEventListener('click', cast);
pond.addEventListener('click', cast);

document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || !overlay.hidden || event.defaultPrevented ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest('a, button:not(#cast), input, select, textarea, [contenteditable]')) return;

  event.preventDefault();
  if (!event.repeat) cast();
});

bestOutput.value = best ?? 'Chưa có';
status.textContent = 'Sẵn sàng câu cá?';
startButton.disabled = false;
