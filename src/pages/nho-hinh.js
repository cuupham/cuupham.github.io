import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { createGameObjectImage, GAME_OBJECTS } from '../features/shared/game-object-art.js?v=5becb861fd74';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:nho-hinh:best';
const COLUMNS = 4;
const PREVIEW_MS = 5000;
const ROUND_MS = 90000;
const MISMATCH_MS = 1000;
// A network-independent silhouette for each symbol; none relies on color to
// differ from the other seven. The same Vietnamese names apply in both modes.
const FALLBACK_ART = {
  sun: ['#83520b', 'M28 2h8v10h-8zm0 50h8v10h-8zM2 28h10v8H2zm50 0h10v8H52zM8 14l6-6 7 7-6 6zm42 42 6-6-7-7-6 6zm0-48 6 6-7 7-6-6zM8 50l6 6 7-7-6-6zM32 16a16 16 0 1 0 0 32 16 16 0 0 0 0-32z'],
  moon: ['#514488', 'M42 5a27 27 0 1 0 17 38A22 22 0 0 1 42 5z'],
  star: ['#945c00', 'M32 3 41 22l21 3-15 15 3 21-18-10-18 10 3-21L2 25l21-3z'],
  heart: ['#a93259', 'M32 55C27 51 5 36 5 22 5 9 23 5 32 19c9-14 27-10 27 3 0 14-22 29-27 33z'],
  flower: ['#863377', 'M28 31C15 34 9 25 15 18c-3-9 8-15 15-9 7-6 18 0 15 9 6 7 0 16-13 13v13c4-7 10-9 17-8 0 10-6 16-17 16v10h-4V51c-9-1-16-6-17-14 8-1 13 2 17 8zM30 13a6 6 0 1 0 0 12 6 6 0 0 0 0-12z'],
  butterfly: ['#325886', 'M30 29 24 15l3-1 5 10 5-10 3 1-6 14C46 8 59 7 59 20c0 8-7 15-15 17 11 3 9 16 1 16-5 0-8-4-11-12l-2 13-2-13c-3 8-6 12-11 12-8 0-10-13 1-16C12 35 5 28 5 20 5 7 18 8 30 29z'],
  apple: ['#a13530', 'M30 23v-9h4v9c8-6 22-4 22 9 0 10-6 24-14 24-5 0-6-3-10-3s-5 3-9 3C15 56 8 42 8 32c0-13 14-15 22-9zm5-6C35 9 41 5 51 5c-2 8-7 12-16 12z'],
  car: ['#156b68', 'M10 30 17 16h30l7 14 5 5v12h-4a8 8 0 0 1-16 0H25a8 8 0 0 1-16 0H5V35zm8-2h28l-5-8H23zM17 44a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm30 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
};
const SYMBOLS = Object.entries(FALLBACK_ART).map(([id, fallback]) => ({ ...GAME_OBJECTS[id], fallback }));
const SVG_NS = 'http://www.w3.org/2000/svg';
let decodedFaces;
void preloadOriginalFaces();

const game = document.querySelector('.nho-hinh-game');
const siteHeader = document.querySelector('.site-header');
const playDeck = document.querySelector('.recall-deck');
const board = document.querySelector('#board');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const roundStatus = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const pairsOutput = document.querySelector('#pairs');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let phase = 'ready';
let deck = [];
let roundFaces = [];
let selected = 0;
let flipped = [];
const matched = new Set();
let best = loadBest();
let deadline = 0;
let previewTimer;
let clockTimer;
let mismatchTimer;
let audio;

const tiles = Array.from({ length: SYMBOLS.length * 2 }, (_, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'nho-hinh-tile';
  button.addEventListener('focus', () => selectTile(index));
  button.addEventListener('click', () => flipTile(index));
  board.append(button);
  return button;
});

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest(score) {
  const saved = loadBest();
  best = Math.max(best, score, saved);
  if (best <= saved) return;
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}
}

function openAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(from, to, duration, delay = 0) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime + delay;
  const end = start + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.setValueAtTime(.05, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function shuffleDeck() {
  const next = [...SYMBOLS, ...SYMBOLS];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [next[index], next[other]] = [next[other], next[index]];
  }
  if (next.every((symbol, index) => symbol === deck[index])) {
    const other = next.findIndex(symbol => symbol !== next[0]);
    [next[0], next[other]] = [next[other], next[0]];
  }
  return next;
}

async function preloadOriginalFaces() {
  try {
    const completeSet = await Promise.all(SYMBOLS.map(async symbol => {
      // Retain the very nodes that have decoded, instead of cloning them and
      // depending on a second request to be ready during the timed preview.
      const faces = [createGameObjectImage(), createGameObjectImage()];
      await Promise.all(faces.map(async face => {
        face.src = symbol.src;
        await face.decode();
      }));
      return [symbol, faces];
    }));
    decodedFaces = new Map(completeSet);
  } catch {
    // An unavailable or unsupported decode leaves the inline set available.
  }
}

function createFallbackFace({ fallback: [ink, outline] }) {
  const icon = document.createElementNS(SVG_NS, 'svg');
  icon.classList.add('nho-hinh-fallback');
  icon.setAttribute('viewBox', '0 0 64 64');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  icon.style.setProperty('--nho-hinh-fallback-ink', ink);

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-rule', 'evenodd');
  path.setAttribute('d', outline);
  icon.append(path);
  return icon;
}

function dealFaces() {
  // Choose once at Start. Mixing sets or changing pictures mid-round makes a
  // remembered pair unreliable, even if the late network response is valid.
  const originals = decodedFaces;
  if (!originals) return deck.map(createFallbackFace);
  const seen = new Set();
  return deck.map(symbol => {
    const copy = Number(seen.has(symbol));
    seen.add(symbol);
    return originals.get(symbol)[copy];
  });
}

function renderBoard() {
  board.dataset.phase = phase;
  for (const [index, button] of tiles.entries()) {
    const isMatched = matched.has(index);
    const faceUp = phase === 'preview' || isMatched || flipped.includes(index);
    const canFlip = phase === 'playing' && !faceUp && flipped.length < 2;
    button.dataset.state = isMatched ? 'matched' : faceUp ? 'up' : 'down';
    button.setAttribute('aria-disabled', String(!canFlip));
    const symbol = deck[index];
    const label = faceUp ? symbol.name[0].toUpperCase() + symbol.name.slice(1) : 'đang úp';
    const matchLabel = isMatched ? ', đã ghép' : '';
    button.setAttribute('aria-label', `Ô ${index + 1}: ${label}${matchLabel}`);
    const face = faceUp ? roundFaces[index] : null;
    if (button.firstChild !== face) {
      // Face-down cards expose neither artwork nor a filename in the DOM.
      if (face) button.replaceChildren(face);
      else button.replaceChildren();
    }
  }
  selectTile(selected);
}

function selectTile(index) {
  tiles[selected].tabIndex = -1;
  selected = index;
  tiles[selected].tabIndex = board.inert ? -1 : 0;
}

function updateHud() {
  scoreOutput.value = String(matched.size * 5);
  pairsOutput.value = `${matched.size / 2}/${SYMBOLS.length}`;
  bestOutput.value = String(best);
}

function updateClock() {
  const remaining = Math.max(0, deadline - performance.now());
  const time = `${Math.ceil(remaining / 1000)} giây`;
  if (timeOutput.value !== time) timeOutput.value = time;
  if (remaining === 0) finishRound(false);
  return remaining > 0;
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = playDeck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function startRound() {
  openAudio();
  deck = shuffleDeck();
  roundFaces = dealFaces();
  matched.clear();
  flipped = [];
  phase = 'preview';
  board.inert = false;
  overlay.hidden = true;
  timeOutput.value = `${ROUND_MS / 1000} giây`;
  roundStatus.textContent = 'Ghi nhớ hình · 5 giây trước khi tính giờ.';
  updateHud();
  selectTile(0);
  renderBoard();
  tiles[0].focus({ preventScroll: true });
  showPlayDeck();

  previewTimer = window.setTimeout(() => {
    phase = 'playing';
    deadline = performance.now() + ROUND_MS;
    renderBoard();
    roundStatus.textContent = 'Đang chơi. Lật hai ô để tìm một cặp.';
    clockTimer = window.setInterval(updateClock, 1000);
  }, PREVIEW_MS);
}

function finishRound(won) {
  // A timeout can arrive after the player has tabbed to the guide or library.
  const boardHadFocus = board.contains(document.activeElement);
  window.clearTimeout(previewTimer);
  window.clearInterval(clockTimer);
  window.clearTimeout(mismatchTimer);
  phase = 'finished';
  board.inert = true;
  flipped = [];
  renderBoard();

  status.textContent = won ? 'Bạn thắng!' : 'Hết giờ!';
  summary.textContent = `Ghép ${matched.size / 2}/${SYMBOLS.length} cặp · ${scoreOutput.value} điểm.`;
  roundStatus.textContent = won ? 'Đã ghép đủ các cặp.' : 'Hết giờ ghép hình.';
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  if (won) {
    restartButton.focus({ preventScroll: true });
  } else if (boardHadFocus) {
    // A wheel or swipe can move the page away while the board still has focus.
    const { top, bottom } = restartButton.getBoundingClientRect();
    const topEdge = document.fullscreenElement === game ? 0 : siteHeader.getBoundingClientRect().bottom;
    if (top >= topEdge && bottom <= window.innerHeight) restartButton.focus({ preventScroll: true });
  }
  if (won) {
    beep(660, 880, .13);
    beep(880, 1320, .24, .15);
  } else {
    beep(310, 120, .38);
  }
}

function flipTile(index) {
  if (phase !== 'playing' || !updateClock()) return;
  if (matched.has(index) || flipped.includes(index) || flipped.length === 2) return;
  openAudio();
  beep(400, 530, .08);
  selectTile(index);
  flipped.push(index);

  if (flipped.length === 2) {
    const [first, second] = flipped;
    if (deck[first] === deck[second]) {
      matched.add(first);
      matched.add(second);
      flipped = [];
      updateBest(matched.size * 5);
      updateHud();
      if (matched.size === tiles.length) {
        finishRound(true);
        return;
      }
      beep(560, 830, .14, .08);
      roundStatus.textContent = `Ghép đúng cặp ${deck[index].name}, thêm 10 điểm.`;
    } else {
      beep(240, 140, .2, .08);
      roundStatus.textContent = 'Hai hình khác nhau · Úp sau 1 giây.';
      mismatchTimer = window.setTimeout(() => {
        flipped = [];
        renderBoard();
      }, MISMATCH_MS);
    }
  }
  renderBoard();
}

board.addEventListener('keydown', event => {
  const column = selected % COLUMNS;
  let next = selected;
  switch (event.key) {
    case 'ArrowLeft': if (column > 0) next -= 1; break;
    case 'ArrowRight': if (column < COLUMNS - 1) next += 1; break;
    case 'ArrowUp': if (next >= COLUMNS) next -= COLUMNS; break;
    case 'ArrowDown': if (next < tiles.length - COLUMNS) next += COLUMNS; break;
    default: return;
  }
  event.preventDefault();
  tiles[next].focus({ preventScroll: true });
});

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
document.addEventListener('fullscreenchange', () => {
  if (phase !== 'ready') requestAnimationFrame(showPlayDeck);
});
renderBoard();
updateHud();
