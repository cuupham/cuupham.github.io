import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { createGameOverlay } from '../features/overlay/game-overlay.js';
import { SWIPE_MIN_PX, readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const SIZE = 8;
const ROUND_MS = 90_000;
const BEST_KEY = 'tobirift:noi-ba:best';
const COLORS = ['Hồng', 'Cam', 'Xanh lá', 'Xanh dương', 'Tím', 'Vàng'];
const DIRECTIONS = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
};

const boardEl = document.getElementById('noi-ba-board');
const scoreEl = document.getElementById('score');
const timeEl = document.getElementById('remaining');
const bestEl = document.getElementById('best');
const statusEl = document.getElementById('game-status');
const startButton = document.getElementById('overlay-action');
const overlay = createGameOverlay({
  overlay: document.getElementById('game-overlay'),
  title: document.getElementById('overlay-title'),
  sub: document.getElementById('overlay-sub'),
  action: startButton,
});

const tiles = Array.from({ length: SIZE ** 2 }, (_, index) => {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'noi-ba-tile';
  tile.dataset.cell = index;
  boardEl.appendChild(tile);
  return tile;
});

let board = createBoard();
let score = 0;
let best = readGameScore(BEST_KEY);
let deadline = 0;
let timer;
let busy = false;
let selected = -1;
let focused = 0;
let gesture;
let audio;

bestEl.value = best;

function row(index) { return Math.floor(index / SIZE); }
function column(index) { return index % SIZE; }

function neighbor(index, dy, dx) {
  const y = row(index) + dy;
  const x = column(index) + dx;
  return y >= 0 && y < SIZE && x >= 0 && x < SIZE ? y * SIZE + x : -1;
}

function swap(cells, a, b) {
  [cells[a], cells[b]] = [cells[b], cells[a]];
}

function findMatches(cells) {
  const matched = new Set();
  let longest = 0;

  for (const step of [1, SIZE]) {
    for (let line = 0; line < SIZE; line++) {
      const first = step === 1 ? line * SIZE : line;
      for (let start = 0; start < SIZE;) {
        const color = cells[first + start * step];
        let end = start + 1;
        while (end < SIZE && cells[first + end * step] === color) end++;
        const length = end - start;
        if (color !== null && length >= 3) {
          longest = Math.max(longest, length);
          for (let offset = start; offset < end; offset++) {
            matched.add(first + offset * step);
          }
        }
        start = end;
      }
    }
  }

  return { matched, longest };
}

function hasMove(cells) {
  for (let index = 0; index < cells.length; index++) {
    for (const next of [neighbor(index, 0, 1), neighbor(index, 1, 0)]) {
      if (next < 0 || cells[index] === cells[next]) continue;
      swap(cells, index, next);
      const { matched } = findMatches(cells);
      swap(cells, index, next);
      if (matched.size) return true;
    }
  }
  return false;
}

function createBoard() {
  const cells = [];
  do {
    for (let index = 0; index < SIZE ** 2; index++) {
      const left = column(index) >= 2 && cells[index - 1] === cells[index - 2] ? cells[index - 1] : -1;
      const above = row(index) >= 2 && cells[index - SIZE] === cells[index - 2 * SIZE] ? cells[index - SIZE] : -1;
      const choices = COLORS.map((_, color) => color).filter(color => color !== left && color !== above);
      cells[index] = choices[Math.floor(Math.random() * choices.length)];
    }
  } while (!hasMove(cells));
  return cells;
}

function render() {
  for (const [index, tile] of tiles.entries()) {
    const color = board[index];
    if (color === null) {
      delete tile.dataset.color;
    } else {
      tile.dataset.color = color;
    }
    tile.setAttribute('aria-label', `Hàng ${row(index) + 1}, cột ${column(index) + 1}, ${COLORS[color] ?? 'trống'}`);
    tile.setAttribute('aria-pressed', String(index === selected));
    tile.tabIndex = index === focused ? 0 : -1;
  }
}

function focusTile(index) {
  tiles[focused].tabIndex = -1;
  focused = index;
  tiles[index].tabIndex = 0;
  tiles[index].focus({ preventScroll: true });
}

function refitBoard() {
  const area = boardEl.parentElement;
  const frame = document.fullscreenElement;
  const header = document.querySelector('.site-header');
  const top = frame ? 0 : (header?.getBoundingClientRect().bottom ?? 0);
  const height = frame?.clientHeight ?? document.documentElement.clientHeight;
  const bounds = area.getBoundingClientRect();
  if (bounds.top < top || bounds.bottom > height) {
    area.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }
}

function updateClock() {
  if (!deadline) return false;
  const remaining = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  const label = `${remaining} giây`;
  if (timeEl.value !== label) timeEl.value = label;
  if (remaining > 0) return true;

  clearInterval(timer);
  deadline = 0;
  selected = -1;
  gesture = null;
  const ownsFocus = boardEl.contains(document.activeElement);
  boardEl.inert = true;
  statusEl.textContent = '';
  render();
  overlay.show('Hết giờ!', `Điểm ${score} · Kỷ lục ${best}`, 'Chơi lại', null, { focus: false });
  // A timeout in a background or scrolled-away game must not pull the
  // player out of the toolbar, library links, or another page control.
  if (ownsFocus) {
    refitBoard();
    startButton.focus({ preventScroll: true });
  }
  return false;
}

async function enableAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') await audio.resume();
  } catch {
    // Trò chơi vẫn tiếp tục khi âm thanh không khả dụng.
  }
}

function beep(frequency) {
  if (audio?.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const now = audio.currentTime;
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(.08, now + .01);
  volume.gain.linearRampToValueAtTime(0, now + .11);
  oscillator.connect(volume);
  volume.connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + .11);
  oscillator.onended = () => {
    oscillator.disconnect();
    volume.disconnect();
  };
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function animateTiles(entries, duration) {
  if (reduceMotion.matches) return Promise.resolve();
  return Promise.all(entries.map(([index, frames]) =>
    tiles[index].animate(frames, { duration, easing: 'ease-out' }).finished
  ));
}

function animateSlide(moves, duration) {
  const pitchX = tiles[1].offsetLeft - tiles[0].offsetLeft;
  const pitchY = tiles[SIZE].offsetTop - tiles[0].offsetTop;
  return animateTiles(moves.map(([index, dx, dy]) => [index, [
    { transform: `translate(${dx * pitchX}px, ${dy * pitchY}px)` },
    { transform: 'translate(0, 0)' },
  ]]), duration);
}

function exchange(a, b) {
  swap(board, a, b);
  render();
  const dx = column(b) - column(a);
  const dy = row(b) - row(a);
  return animateSlide([[a, dx, dy], [b, -dx, -dy]], 125);
}

function refill() {
  const moves = [];
  for (let x = 0; x < SIZE; x++) {
    let target = SIZE - 1;
    for (let source = SIZE - 1; source >= 0; source--) {
      const color = board[source * SIZE + x];
      if (color === null) continue;
      const index = target * SIZE + x;
      board[index] = color;
      if (target !== source) moves.push([index, 0, source - target]);
      target--;
    }
    const empty = target + 1;
    for (; target >= 0; target--) {
      const index = target * SIZE + x;
      board[index] = Math.floor(Math.random() * COLORS.length);
      moves.push([index, 0, -empty]);
    }
  }
  render();
  return animateSlide(moves, 235);
}

function addPoints({ matched, longest }, combo) {
  const lengthBonus = Math.min(longest, 5) - 2;
  const gained = matched.size * 10 * lengthBonus * combo;
  score += gained;
  scoreEl.value = score;
  writeGameRecord(BEST_KEY, score);
  best = Math.max(best, score, readGameScore(BEST_KEY));
  bestEl.value = best;
  const comboLabel = combo > 1 ? ` · Chuỗi ×${combo}` : '';
  statusEl.textContent = `+${gained} điểm${comboLabel}`;
  beep(520 + Math.min(combo - 1, 8) * 105);
}

async function trySwap(a, b) {
  if (!updateClock()) return;
  const round = deadline;
  const roundActive = () => round === deadline && updateClock();
  busy = true;
  selected = -1;
  beep(320);
  const slide = exchange(a, b);
  let matches = findMatches(board);
  if (matches.matched.size) addPoints(matches, 1);
  await slide;
  if (!roundActive()) return;

  if (!matches.matched.size) {
    statusEl.textContent = 'Chưa nối được ba ô. Đã đổi lại.';
    await exchange(a, b);
  }

  for (let combo = 1; matches.matched.size; combo++) {
    if (combo > 1) addPoints(matches, combo);
    await animateTiles([...matches.matched].map(index => [index, [
      { transform: 'scale(1)', opacity: 1 },
      { transform: 'scale(.65)', opacity: 0 },
    ]]), 145);
    if (!roundActive()) return;
    for (const index of matches.matched) board[index] = null;
    await refill();
    if (!roundActive()) return;
    matches = findMatches(board);
  }

  if (!roundActive()) return;
  if (!hasMove(board)) {
    board = createBoard();
    render();
    statusEl.textContent = 'Hết nước đi. Bàn đã được xáo lại.';
  }
  busy = false;
}

function choose(index) {
  if (busy || !updateClock()) return;
  focusTile(index);
  if (selected >= 0 && Math.abs(row(selected) - row(index)) + Math.abs(column(selected) - column(index)) === 1) {
    void trySwap(selected, index);
    return;
  }
  selected = selected === index ? -1 : index;
  render();
}

boardEl.addEventListener('pointerdown', event => {
  const tile = event.target.closest('.noi-ba-tile');
  if (!tile || !event.isPrimary || event.button !== 0 || busy || !updateClock()) return;
  gesture = { id: event.pointerId, index: Number(tile.dataset.cell), x: event.clientX, y: event.clientY };
  tile.setPointerCapture(event.pointerId);
});

boardEl.addEventListener('pointerup', event => {
  if (event.pointerId !== gesture?.id) return;
  const { index, x, y } = gesture;
  gesture = null;
  if (busy || !updateClock()) return;
  const dx = event.clientX - x;
  const dy = event.clientY - y;
  const threshold = Math.min(SWIPE_MIN_PX, tiles[index].offsetWidth / 2);
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) {
    choose(index);
    return;
  }

  const next = Math.abs(dx) > Math.abs(dy)
    ? neighbor(index, 0, Math.sign(dx))
    : neighbor(index, Math.sign(dy), 0);
  if (next >= 0) {
    focusTile(next);
    void trySwap(index, next);
  }
});

boardEl.addEventListener('lostpointercapture', event => {
  if (event.pointerId === gesture?.id) gesture = null;
});

boardEl.addEventListener('click', event => {
  const tile = event.target.closest('.noi-ba-tile');
  if (tile && event.detail === 0) choose(Number(tile.dataset.cell));
});

boardEl.addEventListener('keydown', event => {
  if (!Object.hasOwn(DIRECTIONS, event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  const next = neighbor(focused, ...DIRECTIONS[event.key]);
  if (next >= 0) focusTile(next);
});

startButton.addEventListener('click', () => {
  const replaying = startButton.textContent === 'Chơi lại';
  if (replaying) board = createBoard();
  score = 0;
  scoreEl.value = score;
  selected = -1;
  busy = false;
  statusEl.textContent = 'Đang chơi';
  render();
  overlay.hide();
  boardEl.inert = false;
  focusTile(0);
  refitBoard();
  void enableAudio();
  deadline = performance.now() + ROUND_MS;
  updateClock();
  timer = setInterval(updateClock, 100);
});

render();
