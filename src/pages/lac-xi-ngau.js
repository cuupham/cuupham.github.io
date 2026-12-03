import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:lac-xi-ngau:best';
const TOTAL_ROUNDS = 10;
const POINTS_PER_WIN = 10;
const ROLL_DURATION = 300;
const playArea = document.querySelector('#play-area');
const dice = [...playArea.querySelectorAll('.lac-xi-ngau-die')];
const title = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const actions = document.querySelector('#game-actions');
const guesses = [...actions.querySelectorAll('[data-guess]')];
const roll = document.querySelector('#roll');
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const correctOutput = document.querySelector('#correct');
const bestOutput = document.querySelector('#best');

let best = readBest();
let round = 1;
let correct = 0;
let guess = null;
let audio;

function readBest() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const value = Number(stored);
    if (stored !== null && Number.isInteger(value) && value >= 0 &&
        value <= TOTAL_ROUNDS * POINTS_PER_WIN && value % POINTS_PER_WIN === 0) {
      return value;
    }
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

function beep(from, to, duration) {
  if (audio?.state !== 'running') return;
  const begins = audio.currentTime;
  const ends = begins + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(from, begins);
  oscillator.frequency.exponentialRampToValueAtTime(to, ends);
  gain.gain.setValueAtTime(.09, begins);
  gain.gain.exponentialRampToValueAtTime(.001, ends);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(begins);
  oscillator.stop(ends);
}

function updateHud() {
  scoreOutput.value = correct * POINTS_PER_WIN;
  roundOutput.value = `${round}/${TOTAL_ROUNDS}`;
  correctOutput.value = correct;
  bestOutput.value = best ?? '—';
}

function showDice(faces = []) {
  dice.forEach((die, index) => {
    const face = faces[index];
    if (face === undefined) delete die.dataset.face;
    else die.dataset.face = face;
    die.setAttribute('aria-label', `Viên ${index + 1}: ${face ?? 'chưa lắc'}`);
  });
}

function setGuess(button) {
  guess = button;
  guesses.forEach(option => option.setAttribute('aria-pressed', String(option === guess)));
  roll.disabled = !guess;
}

function beginGame() {
  unlockAudio();
  round = 1;
  correct = 0;
  const storedBest = readBest();
  if (storedBest !== null && (best === null || storedBest > best)) best = storedBest;
  updateHud();
  showDice();
  setGuess(null);
  playArea.dataset.phase = 'playing';
  title.textContent = 'Lượt 1';
  summary.textContent = 'Chọn Tài hoặc Xỉu để lắc.';
  start.hidden = true;
  actions.hidden = false;
  guesses[0].focus({ preventScroll: true });
}

function finishGame(result) {
  const score = correct * POINTS_PER_WIN;
  best = Math.max(score, best ?? 0, readBest() ?? 0);
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}
  updateHud();
  playArea.dataset.phase = 'finished';
  title.textContent = 'Kết thúc ván chơi';
  summary.textContent = `${result} Tổng điểm ${score}, đoán đúng ${correct}/${TOTAL_ROUNDS} lượt, kỷ lục ${best} điểm.`;
  actions.hidden = true;
  start.textContent = 'Chơi lại';
  start.hidden = false;
  start.focus();
}

function rollDice() {
  if (playArea.dataset.phase !== 'playing' || !guess) return;
  const selected = guess;
  unlockAudio();
  beep(320, 210, .15);
  playArea.dataset.phase = 'rolling';
  title.textContent = `Đang lắc lượt ${round}…`;
  summary.textContent = '';
  showDice();
  setGuess(null);
  guesses.forEach(button => { button.disabled = true; });

  window.setTimeout(() => {
    const faces = dice.map(() => Math.floor(Math.random() * 6) + 1);
    const total = faces.reduce((sum, face) => sum + face, 0);
    const triple = faces.every(face => face === faces[0]);
    const isTai = total >= 11;
    const won = !triple && selected.dataset.guess === (isTai ? 'tai' : 'xiu');
    const result = triple
      ? `Tổng ${total}, bộ ba. Lượt này không có điểm.`
      : `Tổng ${total}, ${isTai ? 'Tài' : 'Xỉu'}. ${won ? 'Đoán đúng, +10 điểm!' : 'Đoán sai.'}`;

    if (won) correct++;
    beep(won ? 520 : 280, won ? 780 : 150, .2);
    showDice(faces);
    guesses.forEach(button => { button.disabled = false; });

    if (round === TOTAL_ROUNDS) {
      finishGame(result);
      return;
    }

    title.textContent = `Kết quả lượt ${round}`;
    summary.textContent = result;
    round++;
    updateHud();
    playArea.dataset.phase = 'playing';
    if (document.activeElement === document.body) selected.focus({ preventScroll: true });
  }, ROLL_DURATION);
}

start.addEventListener('click', beginGame);
roll.addEventListener('click', rollDice);
guesses.forEach(button => {
  button.addEventListener('click', () => setGuess(button));
});

document.addEventListener('keydown', event => {
  const phase = playArea.dataset.phase;
  if (event.altKey || event.ctrlKey || event.metaKey ||
      (phase !== 'playing' && phase !== 'rolling')) return;
  if (!actions.contains(event.target) && event.target.closest(
    'a, button, input, select, textarea, [contenteditable]',
  )) return;

  const key = event.key.toLowerCase();
  if (key === 't' || key === 'x') {
    if (phase === 'playing' && !event.repeat) {
      const button = key === 't' ? guesses[0] : guesses[1];
      setGuess(button);
      button.focus({ preventScroll: true });
    }
  } else if ((key === ' ' || key === 'enter') && (guess || phase === 'rolling')) {
    event.preventDefault();
    if (!event.repeat) rollDice();
  }
});

updateHud();
