import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:go-trong:best';
const ROUND_COUNT = 10;
const NOTES_PER_ROUND = 6;
const ON_BEAT_MS = 80;
const HIT_WINDOW_MS = 170;
const ROUND_BREAK_MS = 650;
const FEEDBACK_MS = 350;
const keys = ['d', 'f', 'j', 'k'];

const playArea = document.querySelector('#play-area');
const board = document.querySelector('#drum-board');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const status = document.querySelector('#round-status');
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const hitsOutput = document.querySelector('#hits');
const bestOutput = document.querySelector('#best');
const lanes = [...board.querySelectorAll('.go-trong-lane')].map(button => ({
  button,
  track: button.querySelector('.go-trong-track'),
  feedback: button.querySelector('.go-trong-feedback'),
  feedbackUntil: 0,
}));

let best = loadBest();
let score = 0;
let hits = 0;
let round = 0;
let travelMs;
let roundEndsAt;
let notes = [];
let audio;

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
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

function playDrum(lane, points) {
  if (audio?.state !== 'running') return;
  const now = audio.currentTime;
  const end = now + .13;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const pitch = points ? 155 + 35 * lane : 100;
  oscillator.type = points ? 'sine' : 'triangle';
  oscillator.frequency.setValueAtTime(pitch, now);
  oscillator.frequency.exponentialRampToValueAtTime(pitch / 3, end);
  gain.gain.setValueAtTime(points ? .25 : .12, now);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(end);
}

function startRound(now) {
  round++;
  travelMs = 1600 - (round - 1) * 70;
  const spacingMs = 670 - (round - 1) * 26;
  const firstNoteAt = now + travelMs;
  notes = Array.from({ length: NOTES_PER_ROUND }, (_, index) => ({
    lane: Math.floor(Math.random() * lanes.length),
    hitAt: firstNoteAt + index * spacingMs,
    element: null,
    resolved: false,
  }));
  roundEndsAt = notes.at(-1).hitAt + HIT_WINDOW_MS + ROUND_BREAK_MS;
  roundOutput.value = `${round}/${ROUND_COUNT}`;
  status.textContent = `Đang chơi · Lượt nhịp ${round}/${ROUND_COUNT}.`;
}

function resolveNote(note) {
  note.resolved = true;
  note.element?.remove();
}

function strike(laneIndex) {
  if (playArea.dataset.phase !== 'playing') return;
  const now = performance.now();
  const note = notes.find(note =>
    !note.resolved && note.lane === laneIndex && Math.abs(note.hitAt - now) <= HIT_WINDOW_MS,
  );
  let points = 0;
  if (note) {
    points = Math.abs(note.hitAt - now) <= ON_BEAT_MS ? 10 : 5;
    resolveNote(note);
    score += points;
    hits++;
    scoreOutput.value = score;
    hitsOutput.value = hits;
  }

  const lane = lanes[laneIndex];
  lane.button.dataset.hit = points ? 'yes' : 'no';
  lane.feedbackUntil = now + FEEDBACK_MS;
  lane.feedback.textContent = points ? `+${points}` : 'Trượt';
  playDrum(laneIndex, points);
}

function finishGame() {
  playArea.dataset.phase = 'finished';
  board.inert = true;
  best = Math.max(best, loadBest(), score);
  bestOutput.value = best;
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}

  gameStatus.textContent = 'Đã hết 10 lượt nhịp!';
  summary.textContent = `Tổng điểm ${score} · Số nốt đúng ${hits}/${ROUND_COUNT * NOTES_PER_ROUND} · Kỷ lục ${best} điểm`;
  status.textContent = `${gameStatus.textContent} ${summary.textContent}.`;
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  start.focus({ preventScroll: true });
}

function tick() {
  const now = performance.now();
  for (const note of notes) {
    if (note.resolved) continue;
    const remaining = note.hitAt - now;
    if (remaining < -HIT_WINDOW_MS) {
      resolveNote(note);
    } else if (remaining <= travelMs) {
      if (!note.element) {
        note.element = document.createElement('span');
        note.element.className = 'go-trong-note';
        lanes[note.lane].track.append(note.element);
      }
      note.element.style.top = `${(1 - remaining / travelMs) * 100}%`;
    }
  }

  for (const lane of lanes) {
    if (lane.feedbackUntil && now >= lane.feedbackUntil) {
      lane.feedbackUntil = 0;
      delete lane.button.dataset.hit;
      lane.feedback.textContent = '';
    }
  }

  if (now >= roundEndsAt) {
    if (round === ROUND_COUNT) {
      finishGame();
      return;
    }
    startRound(now);
  }
  requestAnimationFrame(tick);
}

start.addEventListener('click', () => {
  if (playArea.dataset.phase === 'playing') return;
  unlockAudio();
  score = 0;
  hits = 0;
  round = 0;
  scoreOutput.value = score;
  hitsOutput.value = hits;
  best = Math.max(best, loadBest());
  bestOutput.value = best;

  playArea.dataset.phase = 'playing';
  board.inert = false;
  overlay.hidden = true;
  lanes[0].button.focus({ preventScroll: true });
  board.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  startRound(performance.now());
  requestAnimationFrame(tick);
});

document.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'playing' || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  const lane = keys.indexOf(event.key.toLowerCase());
  if (lane === -1) return;
  event.preventDefault();
  strike(lane);
});

lanes.forEach(({ button }, index) => {
  button.addEventListener('pointerdown', event => {
    if (event.button === 0) strike(index);
  });
  button.addEventListener('click', event => {
    if (event.detail === 0) strike(index);
  });
});

bestOutput.value = best;
