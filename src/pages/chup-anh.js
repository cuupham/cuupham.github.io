import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:chup-anh:best';
const TOTAL_ROUNDS = 10;
const MAX_POINTS = 10;
const HIT_RADIUS = .25;
const FEEDBACK_DURATION = 650;

const playArea = document.querySelector('#play-area');
const animal = document.querySelector('#animal');
const game = playArea.closest('.chup-anh-game');
const overlay = playArea.querySelector('[data-game-overlay]');
const intro = document.querySelector('#game-intro');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const restart = game.querySelector('[data-game-restart]');
const actions = document.querySelector('#game-actions');
const capture = document.querySelector('#capture');
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const hitsOutput = document.querySelector('#hits');
const bestOutput = document.querySelector('#best');

let best = readBest();
let round = 1;
let score = 0;
let hits = 0;
let shotTaken = true;
let position;
let audio;

function readBest() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const value = Number(stored);
    if (stored && Number.isInteger(value) && value >= 0 && value <= TOTAL_ROUNDS * MAX_POINTS) {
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

function beep(from, to, duration, delay = 0) {
  if (audio?.state !== 'running') return;
  const begins = audio.currentTime + delay;
  const ends = begins + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = duration < .05 ? 'triangle' : 'sine';
  oscillator.frequency.setValueAtTime(from, begins);
  oscillator.frequency.exponentialRampToValueAtTime(to, ends);
  gain.gain.setValueAtTime(.09, begins);
  gain.gain.exponentialRampToValueAtTime(.001, ends);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(begins);
  oscillator.stop(ends);
}

function updateHud() {
  scoreOutput.value = score;
  roundOutput.value = `${round}/${TOTAL_ROUNDS}`;
  hitsOutput.value = hits;
  bestOutput.value = best ?? '—';
}

function finishGame() {
  best = Math.max(score, best ?? 0, readBest() ?? 0);
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}

  const active = document.activeElement;
  const returnFocus = active === capture || active === restart || playArea.contains(active);
  updateHud();
  playArea.dataset.phase = 'finished';
  actions.hidden = true;
  restart.hidden = true;
  intro.textContent = 'Kết thúc ván chơi';
  summary.textContent = `Tổng điểm ${score}/${TOTAL_ROUNDS * MAX_POINTS} · Lượt trúng ${hits}/${TOTAL_ROUNDS}`;
  start.textContent = 'Chơi lại';
  start.hidden = false;
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (returnFocus) start.focus({ preventScroll: true });
}

function takeShot() {
  if (shotTaken) return;

  const distance = Math.abs(position - .5);
  const points = Math.max(0, Math.ceil(MAX_POINTS * (1 - distance / HIT_RADIUS)));
  beep(1700, 180, .04);
  resolveShot(points, true);
}

function resolveShot(points, photographed) {
  shotTaken = true;
  capture.setAttribute('aria-disabled', 'true');
  if (photographed) playArea.dataset.shot = 'taken';

  if (points > 0) {
    score += points;
    hits++;
    updateHud();
    status.dataset.verdict = 'hit';
    status.textContent = `Chụp trúng! +${points} điểm`;
    beep(560, 900, .17, .045);
  } else {
    status.dataset.verdict = photographed ? 'miss' : 'passed';
    status.textContent = photographed ? 'Chụp trượt!' : 'Chú thỏ đã chạy qua!';
    beep(260, 135, .2, photographed ? .045 : 0);
  }
}

function beginRound() {
  const leftToRight = Math.random() < .5;
  const duration = 1450 + Math.random() * 1100;
  const startedAt = performance.now();

  function move(progress) {
    const travel = -.14 + 1.28 * progress;
    position = leftToRight ? travel : 1 - travel;
    animal.style.left = `${position * 100}%`;
  }

  function animate(now) {
    const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
    move(progress);
    if (progress < 1) {
      requestAnimationFrame(animate);
      return;
    }

    if (!shotTaken) resolveShot(0, false);
    window.setTimeout(() => {
      if (round === TOTAL_ROUNDS) {
        finishGame();
        return;
      }
      round++;
      beginRound();
    }, FEEDBACK_DURATION);
  }

  shotTaken = false;
  delete playArea.dataset.shot;
  updateHud();
  status.dataset.verdict = 'aim';
  status.textContent = 'Canh tâm rồi chụp!';
  capture.removeAttribute('aria-disabled');
  animal.dataset.direction = leftToRight ? 'right' : 'left';
  move(0);
  requestAnimationFrame(animate);
}

function beginGame() {
  if (playArea.dataset.phase === 'playing') return;
  const moveFocus = document.activeElement === document.body || game.contains(document.activeElement);
  unlockAudio();
  round = 1;
  score = 0;
  hits = 0;
  playArea.dataset.phase = 'playing';
  summary.textContent = '';
  overlay.hidden = true;
  overlay.dataset.gameState = 'running';
  start.hidden = true;
  actions.hidden = false;
  restart.hidden = false;
  beginRound();
  if (moveFocus) capture.focus({ preventScroll: true });
}

start.addEventListener('click', beginGame);
capture.addEventListener('click', takeShot);

game.addEventListener('keydown', event => {
  if ((event.key !== ' ' && event.key !== 'Enter') || event.altKey ||
      event.ctrlKey || event.metaKey || event.defaultPrevented) return;

  if (event.target === start && event.repeat) event.preventDefault();
  if (event.target !== capture) return;

  event.preventDefault();
  if (!event.repeat) takeShot();
});

updateHud();
