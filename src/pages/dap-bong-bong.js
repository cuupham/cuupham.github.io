import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:dap-bong-bong:best';
const DURATION_MS = 60_000;
const lanes = [0, 1, 2, 3];
const bubbleTypes = {
  normal: { label: 'Bong bóng thường', points: 10, sound: [460, 690, .1] },
  gold: { label: 'Bong bóng vàng', points: 20, sound: [600, 960, .15] },
  spiky: { label: 'Bong bóng gai', points: -10, sound: [300, 145, .16] },
};
const endSound = [370, 185, .32];

const game = document.querySelector('.dap-bong-bong-game');
const deck = document.querySelector('#bubble-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const board = document.querySelector('#bubble-board');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const status = document.querySelector('#round-status');
const scoreOutput = document.querySelector('#score');
const poppedOutput = document.querySelector('#popped');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

const bubbles = new Set();
let best = loadBest();
let score = 0;
let popped = 0;
let startedAt;
let lastFrame;
let nextSpawn;
let lastLane;
let secondsLeft;
let frame;
let audio;
let logicalHeight;
let boardHeight;
let diameter;
let visibleWidth;
let visibleHeight;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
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

function beep([from, to, duration]) {
  if (audio?.state !== 'running') return;
  const startTime = audio.currentTime;
  const endTime = startTime + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const volume = .065;
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(from, startTime);
  oscillator.frequency.exponentialRampToValueAtTime(to, endTime);
  gain.gain.setValueAtTime(volume, startTime);
  gain.gain.exponentialRampToValueAtTime(.001, endTime);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(startTime);
  oscillator.stop(endTime);
}

function readBoardSizes() {
  const reference = getComputedStyle(board, '::before');
  boardHeight = board.clientHeight;
  visibleWidth = parseFloat(reference.width);
  visibleHeight = board.getBoundingClientRect().height;
  diameter = Math.round(visibleWidth);
  return Math.round(parseFloat(reference.height));
}

function visualOffset({ y, size }) {
  if (boardHeight === logicalHeight && diameter === size) return y;
  const distance = -y;
  // Keep the first and last diameter at the original speed. A shorter
  // board compresses only the fully visible portion of the path, leaving
  // the enter, fully visible, and exit times as in the original layout.
  if (distance <= size) return -distance * diameter / size;
  if (distance >= logicalHeight) return -boardHeight - (distance - logicalHeight) * diameter / size;
  return -diameter - (distance - size) * (boardHeight - diameter) / (logicalHeight - size);
}

function renderBubble(bubble) {
  const { button } = bubble;
  const y = visualOffset(bubble);
  button.style.setProperty('--bubble-y', `${y}px`);

  // The button starts at the board's bottom edge. Cache sizes on resize,
  // not in the animation loop, and expose only centers in the clipped board.
  const center = y + visibleWidth / 2;
  const keyboardVisible = center >= -visibleHeight && center < 0;
  if (keyboardVisible === bubble.keyboardVisible) return;
  bubble.keyboardVisible = keyboardVisible;
  if (!keyboardVisible && document.activeElement === button) board.focus({ preventScroll: true });
  button.tabIndex = keyboardVisible ? 0 : -1;
  if (keyboardVisible) button.removeAttribute('aria-hidden');
  else button.setAttribute('aria-hidden', 'true');
}

function showTime(remaining) {
  // The first animation timestamp may precede the start click.
  const seconds = Math.ceil(Math.min(DURATION_MS, Math.max(0, remaining)) / 1000);
  if (seconds === secondsLeft) return;
  secondsLeft = seconds;
  timeOutput.value = `${seconds} giây`;
}

function finishGame() {
  const ownedFocus = board.contains(document.activeElement);
  cancelAnimationFrame(frame);
  bubbles.clear();
  board.replaceChildren();
  playArea.dataset.phase = 'finished';
  showTime(0);

  best = Math.max(best, loadBest(), score);
  bestOutput.value = best;
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}

  beep(endSound);
  gameStatus.textContent = 'Hết giờ!';
  summary.textContent = `${score} điểm · Đã đập ${popped} bong bóng`;
  status.textContent = `Hết giờ! ${summary.textContent}. Kỷ lục ${best} điểm.`;
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  if (ownedFocus) {
    start.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (document.activeElement === start && playArea.dataset.phase === 'finished') revealReplay();
    });
  }
}

function removeBubble(bubble) {
  const { button } = bubble;
  const ownedFocus = document.activeElement === button;
  bubbles.delete(bubble);
  button.remove();
  // Park focus at the natural start of the board's tab order, not on a
  // moving target. A following Tab can enter a new bubble or leave the game.
  if (ownedFocus) board.focus({ preventScroll: true });
}

function popBubble(bubble) {
  if (!bubbles.has(bubble)) return;
  if (performance.now() - startedAt >= DURATION_MS) {
    finishGame();
    return;
  }

  const { button, kind } = bubble;
  const y = visualOffset(bubble);
  const { points, sound } = bubbleTypes[kind];
  removeBubble(bubble);

  score += points;
  popped++;
  scoreOutput.value = score;
  poppedOutput.value = popped;
  beep(sound);

  const feedback = document.createElement('span');
  feedback.className = 'dap-bong-bong-feedback';
  feedback.dataset.kind = kind;
  feedback.setAttribute('aria-hidden', 'true');
  feedback.textContent = points > 0 ? `+${points}` : '−10';
  feedback.style.left = button.style.left;
  feedback.style.setProperty('--bubble-y', `${y}px`);
  feedback.addEventListener('animationend', () => feedback.remove(), { once: true });
  board.append(feedback);
}

function spawnBubble() {
  const chance = Math.random();
  const kind = chance < .15 ? 'gold' : chance < .35 ? 'spiky' : 'normal';
  const availableLanes = lanes.filter(lane => lane !== lastLane);
  const lane = availableLanes[Math.floor(Math.random() * availableLanes.length)];
  lastLane = lane;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'dap-bong-bong-bubble';
  button.dataset.kind = kind;
  button.setAttribute('aria-label', bubbleTypes[kind].label);
  button.style.left = `${(lane + .5) / lanes.length * 100}%`;
  const bubble = { button, kind, size: diameter, y: 0, speedFactor: .9 + Math.random() * .2 };

  // A half-visible edge is still a valid pointer hit; keyboard and other
  // semantic click activation have no pointer position to validate.
  button.addEventListener('click', event => {
    if (event.detail === 0 && !bubble.keyboardVisible) return;
    popBubble(bubble);
  });
  button.addEventListener('focus', () => {
    if (!bubble.keyboardVisible) board.focus({ preventScroll: true });
  });
  renderBubble(bubble);
  bubbles.add(bubble);
  board.append(button);
}

function tick(now) {
  const elapsed = now - startedAt;
  if (elapsed >= DURATION_MS) {
    finishGame();
    return;
  }

  showTime(DURATION_MS - elapsed);
  const progress = elapsed / DURATION_MS;
  const travel = (105 + 125 * progress) * (now - lastFrame) / 1000;
  lastFrame = now;

  for (const bubble of bubbles) {
    bubble.y -= travel * bubble.speedFactor;
    if (bubble.y + bubble.size <= -logicalHeight) {
      removeBubble(bubble);
      continue;
    }
    renderBubble(bubble);
  }

  if (now >= nextSpawn) {
    spawnBubble();
    nextSpawn = now + 850 - 560 * progress;
  }
  frame = requestAnimationFrame(tick);
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0);
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function revealReplay() {
  const fullscreen = document.fullscreenElement === game;
  const viewport = window.visualViewport;
  const offset = viewport?.offsetTop ?? 0;
  const top = Math.max(offset, fullscreen ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0));
  const bottom = offset + (viewport?.height ?? window.innerHeight);
  if (bottom <= top) return;
  const replay = start.getBoundingClientRect();
  if (replay.top >= top && replay.bottom <= bottom) return;

  const gameDeck = deck.getBoundingClientRect();
  // Restore the whole result deck if it fits; on very short or enlarged
  // viewports give priority to the focused Replay without hiding content.
  const box = gameDeck.height <= bottom - top ? gameDeck : replay;
  const delta = box.top < top ? Math.floor(box.top - top) : Math.ceil(Math.max(0, box.bottom - bottom));
  if (delta) (fullscreen ? game : window).scrollBy({ top: delta, behavior: 'instant' });
}

start.addEventListener('click', () => {
  if (playArea.dataset.phase === 'playing') return;
  unlockAudio();
  score = 0;
  popped = 0;
  scoreOutput.value = score;
  poppedOutput.value = popped;
  best = Math.max(best, loadBest());
  bestOutput.value = best;
  showTime(DURATION_MS);

  lastLane = undefined;
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  board.focus({ preventScroll: true });
  // Restore the board and HUD together before any countdown or spawn.
  showPlayDeck();
  logicalHeight = readBoardSizes();
  startedAt = lastFrame = nextSpawn = performance.now();
  status.textContent = 'Đang chơi. Hãy đập bong bóng thường và bong bóng vàng.';
  frame = requestAnimationFrame(tick);
});

bestOutput.value = best;

new ResizeObserver(() => {
  readBoardSizes();
  for (const bubble of bubbles) renderBubble(bubble);
}).observe(board);

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  if (playArea.dataset.phase === 'playing' && (fullscreen || wasFullscreen)) requestAnimationFrame(showPlayDeck);
  wasFullscreen = fullscreen;
});
