import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:noi-ong:best';
const SIZE = 5;
const SOURCE = 0;
const DESTINATION = SIZE ** 2 - 1;
const ROUND_MS = 60000;
const [NORTH, EAST, SOUTH, WEST] = [1, 2, 4, 8];
const DIRECTIONS = [
  { port: NORTH, dx: 0, dy: -1, key: 'ArrowUp', label: 'trên' },
  { port: EAST, dx: 1, dy: 0, key: 'ArrowRight', label: 'phải' },
  { port: SOUTH, dx: 0, dy: 1, key: 'ArrowDown', label: 'dưới' },
  { port: WEST, dx: -1, dy: 0, key: 'ArrowLeft', label: 'trái' },
];
const PIPE_TYPES = [NORTH | SOUTH, NORTH | EAST, NORTH | EAST | WEST];

const board = document.querySelector('#board');
const playArea = document.querySelector('#play-area');
const game = playArea.closest('.game');
const siteHeader = document.querySelector('.site-header');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const roundStatus = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const hud = playArea.querySelector('.noi-ong-hud');
const scoreOutput = document.querySelector('#score');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let pipes = [];
let previousLayout = [];
let selected = SOURCE;
let playing = false;
let deadline;
let timer;
let best = loadBest();
let audio;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest(score) {
  const saved = loadBest();
  best = Math.max(best, saved, score);
  bestOutput.value = String(best);
  if (best > saved) {
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
  }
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
  gain.gain.setValueAtTime(.055, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function rotate(ports) {
  return ((ports << 1) & 15) | (ports >> 3);
}

function neighbor(index, { dx, dy }) {
  const x = index % SIZE + dx;
  const y = Math.floor(index / SIZE) + dy;
  return x >= 0 && x < SIZE && y >= 0 && y < SIZE ? y * SIZE + x : -1;
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function generatePipes() {
  // Lay a continuous route first, then add branches, fill empty cells and rotate.
  const moves = shuffle([
    ...Array(SIZE - 1).fill(DIRECTIONS[1]),
    ...Array(SIZE - 1).fill(DIRECTIONS[2]),
  ]);
  const layout = Array(SIZE ** 2).fill(0);
  let index = SOURCE;
  layout[SOURCE] = NORTH;
  for (const direction of moves) {
    layout[index] |= direction.port;
    index = neighbor(index, direction);
    layout[index] = direction.port === EAST ? WEST : NORTH;
  }
  layout[DESTINATION] |= SOUTH;
  const fillers = shuffle(Array.from({ length: layout.length - moves.length - 1 },
    (_, i) => PIPE_TYPES[i % PIPE_TYPES.length]));

  return layout.map(ports => {
    if (!ports) ports = fillers.pop();
    else if (Math.random() < .35) {
      const branches = DIRECTIONS.filter(({ port }) => !(ports & port));
      ports |= branches[Math.floor(Math.random() * branches.length)].port;
    }

    const turns = Math.floor(Math.random() * 4);
    for (let i = 0; i < turns; i += 1) ports = rotate(ports);
    return ports;
  });
}

function traceWater() {
  const wet = new Set();
  if (!(pipes[SOURCE] & NORTH)) return wet;

  const pending = [SOURCE];
  wet.add(SOURCE);
  while (pending.length) {
    const index = pending.pop();
    DIRECTIONS.forEach((direction, side) => {
      if (!(pipes[index] & direction.port)) return;
      const next = neighbor(index, direction);
      const opposite = DIRECTIONS[(side + 2) % DIRECTIONS.length].port;
      if (next === -1 || wet.has(next) || !(pipes[next] & opposite)) return;
      wet.add(next);
      pending.push(next);
    });
  }
  return wet;
}

function reachesDestination(wet) {
  return wet.has(DESTINATION) && Boolean(pipes[DESTINATION] & SOUTH);
}

function usesReflowLayout() {
  return getComputedStyle(playArea).getPropertyValue('--noi-reflow').trim() === '1';
}

function revealReflowControl(control, context) {
  if (!usesReflowLayout()) return;
  const inFullscreen = document.fullscreenElement === game;
  const top = inFullscreen ? 0 : Math.max(0, siteHeader.getBoundingClientRect().bottom);
  let { top: controlTop, bottom: controlBottom } = control.getBoundingClientRect();
  if (context === 'board') {
    const { top: boardTop, bottom: boardBottom } = board.parentElement.getBoundingClientRect();
    const hudTop = hud.getBoundingClientRect().top;
    const first = Math.min(hudTop, boardTop);
    controlTop = boardTop;
    if (boardBottom - first <= innerHeight - top - 8) {
      controlTop = first;
      controlBottom = boardBottom;
    }
  }
  if (context === 'result') {
    const headingTop = status.getBoundingClientRect().top;
    if (controlBottom - headingTop <= innerHeight - top - 8) controlTop = headingTop;
  }
  const offset = controlTop < top + 4 ? controlTop - top - 4
    : Math.max(0, controlBottom - innerHeight + 4);
  if (offset) (inFullscreen ? game : window).scrollBy({ top: offset, behavior: 'instant' });
}

function selectTile(index, reveal = false) {
  tiles[selected].button.tabIndex = -1;
  selected = index;
  tiles[selected].button.tabIndex = 0;
  const { button } = tiles[selected];
  button.focus({ preventScroll: true });
  if (reveal) revealReflowControl(button);
}

function createTile(index) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'noi-ong-tile';
  button.tabIndex = -1;

  const arms = DIRECTIONS.map((_, side) => {
    const arm = document.createElement('span');
    arm.className = `noi-ong-arm noi-ong-arm--${side}`;
    arm.setAttribute('aria-hidden', 'true');
    button.append(arm);
    return arm;
  });
  const marker = index === SOURCE ? 'Nguồn' : index === DESTINATION ? 'Đích' : '';
  if (marker) {
    const label = document.createElement('span');
    label.className = 'noi-ong-marker';
    label.textContent = index === SOURCE ? `↓ ${marker}` : `◎ ${marker}`;
    label.setAttribute('aria-hidden', 'true');
    button.classList.add(index === SOURCE ? 'noi-ong-source' : 'noi-ong-destination');
    button.append(label);
  }

  button.addEventListener('click', () => turnTile(index));
  button.addEventListener('keydown', event => {
    const direction = DIRECTIONS.find(({ key }) => key === event.key);
    if (direction) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      const next = neighbor(index, direction);
      if (next !== -1) selectTile(next, true);
    } else if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
    }
  });

  board.append(button);
  return { button, arms, marker };
}

const tiles = Array.from({ length: SIZE ** 2 }, (_, index) => createTile(index));

function updateBoard(wet) {
  tiles.forEach(({ button, arms, marker }, index) => {
    const openings = [];
    DIRECTIONS.forEach(({ port, label }, side) => {
      const open = Boolean(pipes[index] & port);
      arms[side].hidden = !open;
      if (open) openings.push(label);
    });
    button.classList.toggle('is-wet', wet.has(index));
    const row = Math.floor(index / SIZE) + 1;
    const column = index % SIZE + 1;
    button.setAttribute('aria-label',
      `${marker ? marker + ', ' : ''}hàng ${row}, cột ${column}, mở ${openings.join(', ')}${wet.has(index) ? ', có nước' : ''}`);
  });
}

function resetBoard() {
  pipes = generatePipes();
  const sameLayout = () => pipes.every((ports, index) => ports === previousLayout[index]);
  if (reachesDestination(traceWater()) || sameLayout()) {
    // Close the source to prevent a solved starting layout even after a repeated shuffle.
    while (pipes[SOURCE] & NORTH) {
      pipes[SOURCE] = rotate(pipes[SOURCE]);
    }
    if (sameLayout()) pipes[1] = rotate(pipes[1]);
  }
  previousLayout = [...pipes];
  updateBoard(traceWater());
}

function checkClock(now) {
  const remaining = Math.max(0, deadline - now);
  timeOutput.value = `${Math.ceil(remaining / 1000)} giây`;
  if (!remaining) finishRound(false, now);
  return remaining;
}

function tick() {
  const remaining = checkClock(performance.now());
  if (remaining) timer = setTimeout(tick, remaining % 1000 || 1000);
}

function fitDeck() {
  const rect = playArea.getBoundingClientRect();
  if (document.fullscreenElement === game) {
    if (rect.height + 8 <= innerHeight && (rect.top < 0 || rect.bottom > innerHeight)) game.scrollTop = 0;
    return;
  }
  const headerBottom = Math.max(0, siteHeader.getBoundingClientRect().bottom);
  if (rect.height > innerHeight - headerBottom) return;
  if (rect.top < headerBottom || rect.bottom > innerHeight) {
    window.scrollBy({ top: rect.top - headerBottom - 4, behavior: 'instant' });
  }
}

function startRound() {
  if (playing) return;
  openAudio();
  resetBoard();
  updateBest(0);
  scoreOutput.value = '0';

  playing = true;
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  board.inert = false;
  fitDeck();
  selectTile(SOURCE);
  revealReflowControl(tiles[SOURCE].button, 'board');
  roundStatus.textContent = 'Đang chơi. Hãy dẫn nước từ nguồn đến đích.';
  deadline = performance.now() + ROUND_MS;
  tick();
}

function finishRound(won, now) {
  const focused = document.activeElement;
  const focusWasInBoard = board.contains(focused);
  const reflowTimeout = !won && focusWasInBoard && usesReflowLayout();
  let revealResult = won;
  if (reflowTimeout) {
    const { x, y, width, height } = focused.getBoundingClientRect();
    revealResult = focused.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }
  playing = false;
  clearTimeout(timer);
  playArea.dataset.phase = 'finished';
  board.inert = true;

  if (won) {
    const seconds = Math.floor((ROUND_MS - (deadline - now)) / 1000);
    const score = Math.max(100, 1000 - 10 * seconds);
    scoreOutput.value = String(score);
    updateBest(score);
    status.textContent = 'Đã nối xong!';
    summary.textContent = `${score} điểm.`;
    beep(660, 950, .12, .07);
    beep(784, 1175, .23, .2);
  } else {
    status.textContent = 'Hết giờ!';
    summary.textContent = 'Nước chưa đến đích.';
    beep(440, 150, .38);
  }

  roundStatus.textContent = `${status.textContent} ${summary.textContent}`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (focusWasInBoard && (!reflowTimeout || revealResult)) {
    restartButton.focus({ preventScroll: true });
    // The shared overlay observer adds its result styling after this handler.
    if (revealResult) requestAnimationFrame(() => {
      if (!playing && document.activeElement === restartButton) revealReflowControl(restartButton, 'result');
    });
  }
}

function turnTile(index) {
  if (!playing) return;
  const now = performance.now();
  if (!checkClock(now)) return;

  selectTile(index);
  pipes[index] = rotate(pipes[index]);
  const wet = traceWater();
  updateBoard(wet);
  openAudio();
  beep(325, 490, .065);
  if (reachesDestination(wet)) finishRound(true, now);
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
document.addEventListener('fullscreenchange', () => {
  if (playArea.contains(document.activeElement)) requestAnimationFrame(fitDeck);
});

bestOutput.value = String(best);
resetBoard();
