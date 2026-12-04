import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { recordGamePlay } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:keo-co:best';
const ROUND_COUNT = 3;
const WINS_NEEDED = 2;
const ROUND_MS = 10_000;
const RIVAL_PULL_MS = 250;
const PLAYER_FORCE = 300;

const playArea = document.querySelector('#play-area');
const game = playArea.closest('[data-game-id]');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const rope = document.querySelector('#rope');
const pullButton = document.querySelector('#pull');
const roundOutput = document.querySelector('#round');
const scoreOutput = document.querySelector('#score');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let best = readBest();
let round = 0;
let playerWins = 0;
let rivalWins = 0;
let position = 0;
let deadline = 0;
let nextRivalPull = 0;
let clock;
let audio;

function readBest() {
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

function beep(frequency, duration = .16) {
  if (audio?.state !== 'running') return;

  const now = audio.currentTime;
  const end = now + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(.07, now);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(end);
}

function renderRope() {
  const shift = 22 * position / (Math.abs(position) + 1200);
  rope.style.setProperty('--rope-shift', `${shift}%`);
}

function finishRound() {
  clearInterval(clock);

  let result = 'Hai đội hòa hiệp này.';
  if (position < 0) {
    playerWins++;
    result = 'Bạn thắng hiệp này!';
    beep(740);
  } else if (position > 0) {
    rivalWins++;
    result = 'Đội máy thắng hiệp này.';
    beep(220);
  } else {
    beep(390);
  }
  scoreOutput.value = playerWins;

  if (playerWins < WINS_NEEDED && rivalWins < WINS_NEEDED && round < ROUND_COUNT) {
    playArea.dataset.phase = 'between';
    status.textContent = result;
    summary.textContent = `Tỉ số ${playerWins}–${rivalWins}`;
    pullButton.textContent = 'Hiệp tiếp theo';
    return;
  }

  if (playerWins === WINS_NEEDED) {
    best = Math.max(best, readBest()) + 1;
    try {
      localStorage.setItem(STORAGE_KEY, String(best));
    } catch {}
    bestOutput.value = `${best} trận`;
  }

  playArea.dataset.phase = 'finished';
  status.textContent = playerWins === WINS_NEEDED
    ? 'Bạn thắng trận!'
    : rivalWins === WINS_NEEDED ? 'Đội máy thắng trận.' : 'Trận đấu hòa.';
  summary.textContent = `${result} Số hiệp thắng ${playerWins}/${round} · Kỷ lục ${best} trận`;
  pullButton.textContent = 'Chơi lại';
}

function advanceRound(now) {
  if (nextRivalPull <= now && nextRivalPull < deadline) {
    while (nextRivalPull <= now && nextRivalPull < deadline) {
      position += 100 + Math.floor(Math.random() * 401);
      nextRivalPull += RIVAL_PULL_MS;
    }
    renderRope();
  }

  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const display = `${seconds} giây`;
  if (timeOutput.value !== display) timeOutput.value = display;
  if (now >= deadline) finishRound();
}

function beginRound() {
  round++;
  position = 0;
  renderRope();
  roundOutput.value = `${round}/${ROUND_COUNT}`;
  timeOutput.value = '10 giây';
  status.textContent = `Hiệp ${round} đang diễn ra`;
  summary.textContent = '';
  pullButton.textContent = 'Kéo';
  pullButton.setAttribute('aria-keyshortcuts', 'Space');
  playArea.dataset.phase = 'playing';

  const now = performance.now();
  deadline = now + ROUND_MS;
  nextRivalPull = now + RIVAL_PULL_MS;
  clock = setInterval(() => advanceRound(performance.now()), 50);
}

function pullRope() {
  advanceRound(performance.now());
  if (playArea.dataset.phase !== 'playing') return;

  position -= PLAYER_FORCE;
  renderRope();
  beep(460, .06);
}

function handlePull() {
  const phase = playArea.dataset.phase;
  if (phase === 'playing') {
    pullRope();
    return;
  }

  if (phase !== 'between') {
    recordGamePlay(game);
    unlockAudio();
    round = 0;
    playerWins = 0;
    rivalWins = 0;
    scoreOutput.value = 0;
  }
  beginRound();
}

pullButton.addEventListener('click', handlePull);

document.addEventListener('keydown', event => {
  if (event.key !== ' ' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

  const isOtherControl = event.target !== pullButton && event.target.closest('button, a, input, textarea, select, [contenteditable]');
  if (isOtherControl) return;

  event.preventDefault();
  if (!event.repeat) handlePull();
});

bestOutput.value = `${best} trận`;
