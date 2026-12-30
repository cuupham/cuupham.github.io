import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:go-phim:best';
const GAME_MS = 60_000;
const MAX_LIVES = 3;
const POINTS_PER_HIT = 10;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const BEEPS = {
  hit: [540, 820, .09],
  wrong: [240, 180, .1],
  miss: [300, 110, .18],
  timeout: [640, 320, .28],
};

const game = document.querySelector('.go-phim-game');
const deck = document.querySelector('#letter-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const board = document.querySelector('#letter-board');
const lanes = [...board.querySelectorAll('.go-phim-lane')];
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const status = document.querySelector('#round-status');
const scoreOutput = document.querySelector('#score');
const hitsOutput = document.querySelector('#hits');
const livesOutput = document.querySelector('#lives');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let best = loadBest();
let hits = 0;
let lives = MAX_LIVES;
let startedAt;
let endsAt;
let nextLetterAt;
let lastLane;
let frame;
let audio;
const tiles = [];

function loadBest() {
  try {
    const value = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(value) && value >= 0) return value;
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

function beep(kind) {
  if (audio?.state !== 'running') return;
  const [pitch, endPitch, duration] = BEEPS[kind];
  const now = audio.currentTime;
  const end = now + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(pitch, now);
  oscillator.frequency.exponentialRampToValueAtTime(endPitch, end);
  gain.gain.setValueAtTime(.12, now);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(end);
}

function ownsLetterFocus(element) {
  return element === board || tiles.some(tile => tile.button === element);
}

function removeTile(tile) {
  tiles.splice(tiles.indexOf(tile), 1);
  if (document.activeElement === tile.button) board.focus({ preventScroll: true });
  tile.button.remove();
}

function spawnTile(now) {
  const progress = (now - startedAt) / GAME_MS;
  const travelMs = 5600 - 3500 * progress;
  const spacingMs = 1250 - 780 * progress;
  const availableLanes = lanes.filter(lane => lane !== lastLane);
  const lane = availableLanes[Math.floor(Math.random() * availableLanes.length)];
  const letter = LETTERS[Math.floor(Math.random() * LETTERS.length)];
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'go-phim-letter';
  button.textContent = letter;

  const tile = { letter, button, spawnedAt: now, landsAt: now + travelMs, travelMs };
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    tapTile(tile);
  });
  button.addEventListener('click', event => {
    if (event.detail === 0) tapTile(tile);
  });
  lane.append(button);
  tiles.push(tile);
  lastLane = lane;
  nextLetterAt = now + spacingMs;
}

function hitTile(tile) {
  removeTile(tile);
  hits++;
  hitsOutput.value = hits;
  scoreOutput.value = hits * POINTS_PER_HIT;
  status.textContent = `Đúng chữ ${tile.letter}! +${POINTS_PER_HIT} điểm.`;
  beep('hit');
}

function tapTile(tile) {
  if (advanceGame(performance.now()) && tiles.includes(tile)) hitTile(tile);
}

function updateClock(now) {
  const value = `${Math.max(0, Math.ceil((endsAt - now) / 1000))} giây`;
  if (timeOutput.value !== value) timeOutput.value = value;
}

function finishGame(reason) {
  const restoreFocus = ownsLetterFocus(document.activeElement);
  playArea.dataset.phase = 'finished';
  cancelAnimationFrame(frame);
  board.inert = true;
  for (const tile of tiles) tile.button.remove();
  tiles.length = 0;

  const score = hits * POINTS_PER_HIT;
  best = Math.max(best, loadBest(), score);
  bestOutput.value = best;
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}

  gameStatus.textContent = reason === 'timeout' ? 'Hết giờ!' : 'Hết mạng!';
  summary.textContent = `Tổng điểm ${score} · Số chữ đúng ${hits}`;
  status.textContent = 'Ván chơi đã kết thúc.';
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  if (restoreFocus) start.focus({ preventScroll: true });
  if (reason === 'timeout') beep('timeout');
}

function advanceGame(now) {
  if (playArea.dataset.phase !== 'playing') return false;

  // Travel time shrinks more slowly than spawn time advances, so tiles land in spawn order.
  const cutoff = Math.min(now, endsAt);
  while (tiles.length && tiles[0].landsAt <= cutoff) {
    const tile = tiles[0];
    removeTile(tile);
    lives--;
    livesOutput.value = lives;
    beep('miss');
    if (lives === 0) {
      updateClock(tile.landsAt);
      finishGame('no-lives');
      return false;
    }
    status.textContent = `Chữ ${tile.letter} đã chạm đáy. Còn ${lives} mạng.`;
  }

  updateClock(now);
  if (now >= endsAt) {
    finishGame('timeout');
    return false;
  }
  return true;
}

function tick() {
  const now = performance.now();
  if (!advanceGame(now)) return;
  if (now >= nextLetterAt) spawnTile(now);
  for (const tile of tiles) {
    tile.button.style.setProperty('--progress', (now - tile.spawnedAt) / tile.travelMs);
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

start.addEventListener('click', () => {
  if (playArea.dataset.phase === 'playing') return;
  unlockAudio();
  hits = 0;
  lives = MAX_LIVES;
  lastLane = undefined;
  scoreOutput.value = 0;
  hitsOutput.value = 0;
  livesOutput.value = lives;
  best = Math.max(best, loadBest());
  bestOutput.value = best;
  playArea.dataset.phase = 'playing';
  board.inert = false;
  overlay.hidden = true;
  status.textContent = 'Đang chơi.';
  board.focus({ preventScroll: true });
  // Restore the whole deck before any letters or the clock can advance.
  showPlayDeck();
  startedAt = performance.now();
  endsAt = startedAt + GAME_MS;
  updateClock(startedAt);
  spawnTile(startedAt);
  frame = requestAnimationFrame(tick);
});

board.addEventListener('click', event => {
  if (playArea.dataset.phase === 'playing' && (event.target === board || lanes.includes(event.target))) {
    board.focus({ preventScroll: true });
  }
});

board.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target !== document.activeElement || !ownsLetterFocus(event.target)) return;
  if (!/^[a-z]$/i.test(event.key) || !advanceGame(performance.now())) return;
  event.preventDefault();
  const letter = event.key.toUpperCase();
  const tile = tiles.find(tile => tile.letter === letter);
  if (tile) {
    hitTile(tile);
  } else {
    status.textContent = `Không có chữ ${letter} đang rơi.`;
    beep('wrong');
  }
});

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  if (playArea.dataset.phase === 'playing' && (fullscreen || wasFullscreen)) requestAnimationFrame(showPlayDeck);
  wasFullscreen = fullscreen;
});

bestOutput.value = best;
