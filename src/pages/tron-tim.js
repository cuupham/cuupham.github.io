import { restoreLibraryReturn } from '../features/catalog/return-link.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:tron-tim:best';
const TOTAL_ROUNDS = 10;
const ROUND_SECONDS = 15;
const POINTS_PER_CORRECT = 10;
const FEEDBACK_DURATION = 1400;

const clues = {
  wardrobe: [
    'Ở đây có cả một hàng áo treo trên móc.',
    'Hai bên vai mình toàn là quần áo gấp gọn.',
    'Mình phải né một chiếc áo khoác dài đang treo ngay trước mặt.',
  ],
  bed: [
    'Tấm nệm ở ngay trên đầu mình.',
    'Nằm sát sàn, mình nghe tiếng lò xo kêu mỗi khi có ai ngồi lên nệm.',
    'Mình chui vào từ phía chân giường rồi nằm im trên sàn.',
  ],
  curtain: [
    'Một tấm vải che cửa sổ đang đung đưa trước mặt mình.',
    'Nắng ngoài cửa sổ xuyên qua lớp vải che mình.',
    'Chỉ cần kéo tấm vải sang một bên để đón nắng là thấy mình.',
  ],
  kitchen: [
    'Chỗ này có mùi thơm của thức ăn.',
    'Mình nghe tiếng dầu xèo xèo trong chảo.',
    'Ngay cạnh mình có bồn rửa chén và một chồng nồi.',
  ],
  door: [
    'Mình nép vào tường, ngay sau cánh vừa mở ra để bạn bước vào phòng.',
    'Tay nắm ở ngay trước mặt mình, sát khung lối ra vào.',
    'Chỉ cần khép cánh đang chắn lối vào là bạn sẽ thấy mình sát tường.',
  ],
  table: [
    'Mình ngồi dưới mặt gỗ nơi bạn đặt sách vở.',
    'Từ dưới sàn, mình nhìn lên thấy mặt dưới của chỗ mọi người bày bát đĩa.',
    'Mình cúi đầu né mặt bàn rồi chui vào giữa bốn chân.',
  ],
};

const playArea = document.querySelector('#play-area');
const deck = playArea.closest('.tron-tim-deck');
const game = playArea.closest('.tron-tim-game');
const header = document.querySelector('.site-header');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const actions = document.querySelector('#game-actions');
const spots = [...actions.querySelectorAll('button')];
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');
const libraryLink = playArea.querySelector('.game-end-links a:not([data-game-next])');
const toolbar = game.querySelector('.game-toolbar');

let best = readBest();
let round = 1;
let correct = 0;
let hidingSpot;
let deadline;
let timer;
let audio;

function readBest() {
  try {
    const stored = readStorageText(STORAGE_KEY);
    const value = Number(stored);
    if (stored !== null && Number.isInteger(value) && value >= 0 &&
        value <= TOTAL_ROUNDS * POINTS_PER_CORRECT && value % POINTS_PER_CORRECT === 0) {
      return value;
    }
  } catch {}
  return null;
}

function unlockAudio() {
  const AudioContext = getAudioContextConstructor();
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
  scoreOutput.value = correct * POINTS_PER_CORRECT;
  roundOutput.value = `${round}/${TOTAL_ROUNDS}`;
  bestOutput.value = best ?? '—';
}

function secondsLeft() {
  return Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
}

function updateTimer() {
  const remaining = secondsLeft();
  const display = `${remaining} giây`;
  if (timeOutput.value !== display) timeOutput.value = display;
  if (remaining === 0) resolveRound();
}

function keepDeckInView() {
  const inFullscreen = document.fullscreenElement === game;
  const top = inFullscreen ? 0 : header.getBoundingClientRect().bottom;
  const bounds = deck.getBoundingClientRect();
  if (bounds.top >= top && bounds.bottom <= window.innerHeight) return;
  const scroll = inFullscreen ? game : window;
  scroll.scrollBy({ top: bounds.top - top - 8, behavior: 'instant' });
}

function choiceOwnsFocus() {
  return spots.includes(document.activeElement);
}

function beginRound(reveal = choiceOwnsFocus()) {
  hidingSpot = spots[Math.floor(Math.random() * spots.length)];
  const hints = clues[hidingSpot.dataset.spot];
  const hint = hints[Math.floor(Math.random() * hints.length)];

  spots.forEach(button => {
    delete button.dataset.result;
    button.removeAttribute('aria-disabled');
  });
  delete playArea.dataset.verdict;
  playArea.dataset.phase = 'playing';
  status.textContent = hint;
  summary.textContent = '';
  updateHud();
  timeOutput.value = `${ROUND_SECONDS} giây`;
  // Refit the next clue only when the player is still using the choice controls.
  if (reveal) keepDeckInView();
  deadline = performance.now() + ROUND_SECONDS * 1000;
  timer = window.setInterval(updateTimer, 100);
}

function beginGame() {
  unlockAudio();
  round = 1;
  correct = 0;
  start.hidden = true;
  actions.hidden = false;
  beginRound(true);
  spots[0].focus({ preventScroll: true });
}

function finishGame() {
  const reveal = choiceOwnsFocus();
  const focused = document.activeElement;
  const replacement = toolbar?.contains(focused)
    ? focused.matches('.game-toolbar-library') ? libraryLink
      : focused.matches('[data-game-restart]') ? start : null
    : null;
  const score = correct * POINTS_PER_CORRECT;
  best = Math.max(score, best ?? 0, readBest() ?? 0);
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}
  updateHud();
  delete playArea.dataset.verdict;
  playArea.dataset.phase = 'finished';
  actions.hidden = true;
  status.textContent = 'Kết thúc ván chơi';
  summary.textContent = `Đoán đúng ${correct}/${TOTAL_ROUNDS} vòng.`;
  start.textContent = 'Chơi lại';
  start.hidden = false;
  if (reveal) {
    keepDeckInView();
    start.focus({ preventScroll: true });
  } else if (replacement) {
    // The shared overlay reveals these links in its mutation observer.
    queueMicrotask(() => {
      if (document.activeElement === focused && !replacement.closest('[hidden]')) {
        replacement.focus({ preventScroll: true });
      }
    });
  }
}

function resolveRound(selectedSpot) {
  if (playArea.dataset.phase !== 'playing') return;

  window.clearInterval(timer);
  playArea.dataset.phase = 'feedback';
  const remaining = secondsLeft();
  const spotName = hidingSpot.lastElementChild.textContent;
  timeOutput.value = `${remaining} giây`;
  hidingSpot.dataset.result = 'correct';
  spots.forEach(button => button.setAttribute('aria-disabled', 'true'));

  if (remaining === 0 || !selectedSpot) {
    playArea.dataset.verdict = 'miss';
    summary.textContent = `Hết giờ! Chỗ trốn là ${spotName}.`;
    beep(420, 170, .3);
  } else if (selectedSpot === hidingSpot) {
    playArea.dataset.verdict = 'found';
    correct++;
    updateHud();
    summary.textContent = 'Đoán đúng! +10 điểm.';
    beep(520, 780, .2);
  } else {
    playArea.dataset.verdict = 'miss';
    selectedSpot.dataset.result = 'wrong';
    summary.textContent = `Đoán sai. Chỗ trốn là ${spotName}.`;
    beep(280, 150, .2);
  }

  window.setTimeout(() => {
    if (round === TOTAL_ROUNDS) {
      finishGame();
      return;
    }
    round++;
    beginRound();
  }, FEEDBACK_DURATION);
}

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const isFullscreen = document.fullscreenElement === game;
  if (isFullscreen || wasFullscreen) keepDeckInView();
  wasFullscreen = isFullscreen;
});

start.addEventListener('click', beginGame);
spots.forEach(button => {
  button.addEventListener('click', () => resolveRound(button));
});

actions.addEventListener('keydown', event => {
  if (event.target !== document.activeElement || !spots.includes(event.target) ||
      playArea.dataset.phase !== 'playing' || event.defaultPrevented || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey || event.repeat ||
      !/^[1-6]$/.test(event.key)) return;
  event.preventDefault();
  resolveRound(spots[Number(event.key) - 1]);
});

updateHud();
restoreLibraryReturn(libraryLink);
