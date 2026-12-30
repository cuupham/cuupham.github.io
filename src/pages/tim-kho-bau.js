import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:tim-kho-bau:best';
const SIZE = 8;
const CHEST_COUNT = 5;
const MAX_DIGS = 20;
const CHEST_POINTS = 100;
const HINTS = {
  hot: { label: 'Nóng', detail: 'Rương gần nhất cách 1 ô.' },
  warm: { label: 'Ấm', detail: 'Rương gần nhất cách 2 ô.' },
  cold: { label: 'Lạnh', detail: 'Rương gần nhất cách ít nhất 3 ô.' },
};
const DIRECTIONS = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

const board = document.querySelector('#board');
const playArea = document.querySelector('#play-area');
const overlay = document.querySelector('#game-overlay');
const resultRail = document.querySelector('.tim-kho-bau-result');
const siteHeader = document.querySelector('.site-header');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const roundStatus = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const foundOutput = document.querySelector('#found');
const digsOutput = document.querySelector('#digs');
const bestOutput = document.querySelector('#best');

const cells = Array.from({ length: SIZE * SIZE }, (_, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.index = index;
  return button;
});
board.append(...cells);

let hiddenChests = new Set();
let best = loadBest();
let found = 0;
let digs = MAX_DIGS;
let selected = 0;
let audio;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateHud() {
  scoreOutput.value = String(found * CHEST_POINTS);
  foundOutput.value = `${found} / ${CHEST_COUNT}`;
  digsOutput.value = String(digs);
  bestOutput.value = String(best);
}

function updateBest() {
  const saved = loadBest();
  best = Math.max(best, saved, found * CHEST_POINTS);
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
  gain.gain.setValueAtTime(.06, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function placeChests() {
  const positions = cells.map((_, index) => index);
  for (let index = 0; index < CHEST_COUNT; index += 1) {
    const other = index + Math.floor(Math.random() * (positions.length - index));
    [positions[index], positions[other]] = [positions[other], positions[index]];
  }
  return new Set(positions.slice(0, CHEST_COUNT));
}

function column(index) {
  return index % SIZE;
}

function row(index) {
  return Math.floor(index / SIZE);
}

function markCell(index, state, label, text = '') {
  const cell = cells[index];
  cell.dataset.state = state;
  cell.textContent = text;
  cell.setAttribute('aria-label', `Hàng ${row(index) + 1}, cột ${column(index) + 1}. ${label}`);
  cell.setAttribute('aria-disabled', String(state !== 'covered'));
}

function markProximity(index) {
  const distance = Math.min(...Array.from(hiddenChests, chest =>
    Math.abs(row(chest) - row(index)) + Math.abs(column(chest) - column(index))
  ));
  const state = distance === 1 ? 'hot' : distance === 2 ? 'warm' : 'cold';
  if (cells[index].dataset.state !== state) {
    const hint = HINTS[state];
    markCell(index, state, `${hint.label}. ${hint.detail}`, hint.label);
  }
  return state;
}

function refreshDugHints() {
  let changed = false;
  cells.forEach((cell, index) => {
    const previous = cell.dataset.state;
    if (Object.hasOwn(HINTS, previous) && markProximity(index) !== previous) changed = true;
  });
  return changed;
}

function resetBoard() {
  cells.forEach((cell, index) => {
    markCell(index, 'covered', 'Chưa đào.');
    cell.tabIndex = -1;
  });
}

function revealIfClipped(element) {
  const frame = document.fullscreenElement;
  const visibleTop = frame ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0);
  const visibleBottom = frame?.clientHeight ?? document.documentElement.clientHeight;
  const { top, bottom } = element.getBoundingClientRect();
  if (top < visibleTop || bottom > visibleBottom) {
    element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }
}

function selectCell(index, reveal = false) {
  cells[selected].tabIndex = -1;
  selected = index;
  cells[selected].tabIndex = 0;
  cells[selected].focus({ preventScroll: true });
  if (reveal) revealIfClipped(cells[selected]);
}

function startRound() {
  openAudio();
  hiddenChests = placeChests();
  found = 0;
  digs = MAX_DIGS;
  best = Math.max(best, loadBest());
  resetBoard();
  updateHud();

  playArea.dataset.phase = 'playing';
  board.inert = false;
  overlay.hidden = true;
  if (overlay.parentElement !== playArea) playArea.append(overlay);
  roundStatus.textContent = 'Đang chơi. Chọn một ô để đào.';
  selectCell(0);
  revealIfClipped(board);
}

function placeFinishedResult() {
  // The shared game controls first discover this node inside the play area.
  // Their end marker confirms they have attached before we move that same node.
  if (!resultRail || overlay.parentElement === resultRail ||
      playArea.dataset.phase !== 'finished' || !overlay.hasAttribute('data-game-end')) return;
  const active = document.activeElement;
  resultRail.append(overlay);
  if (overlay.contains(active)) {
    active.focus({ preventScroll: true });
    revealIfClipped(board);
    revealIfClipped(active);
  }
}

function finishRound(won) {
  playArea.dataset.phase = 'finished';
  for (const cell of cells) cell.setAttribute('aria-disabled', 'true');
  for (const index of hiddenChests) {
    markCell(index, 'revealed', 'Rương chưa tìm thấy.');
  }

  if (won) {
    // There is no remaining chest to measure. Keep the dig visible but neutral.
    cells.forEach((cell, index) => {
      if (Object.hasOwn(HINTS, cell.dataset.state)) {
        markCell(index, 'dug', 'Đã đào. Không còn rương chưa tìm thấy.', '—');
      }
    });
    beep(780, 1320, .35, .16);
    gameStatus.textContent = 'Bạn thắng!';
    summary.textContent = `Bạn tìm đủ ${CHEST_COUNT} rương và ghi ${found * CHEST_POINTS} điểm.`;
  } else {
    beep(380, 135, .35, .16);
    gameStatus.textContent = 'Hết lượt đào!';
    summary.textContent = `Bạn tìm được ${found} / ${CHEST_COUNT} rương. Viền đứt đánh dấu rương còn giấu.`;
  }
  roundStatus.textContent = `${gameStatus.textContent} ${summary.textContent}`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  restartButton.focus({ preventScroll: true });
  // A slow or unavailable shared module leaves the legacy result after the map.
  // Normally its mutation observer moves the panel before this frame paints.
  requestAnimationFrame(() => {
    if (playArea.dataset.phase === 'finished' && overlay.parentElement === playArea &&
        document.activeElement === restartButton) revealIfClipped(restartButton);
  });
}

function dig(index) {
  if (cells[index].dataset.state !== 'covered') return;
  openAudio();

  if (hiddenChests.delete(index)) {
    found += 1;
    updateBest();
    markCell(index, 'found', 'Đã tìm thấy rương.');
    if (hiddenChests.size > 0) {
      const update = refreshDugHints() ? ' Gợi ý đã cập nhật.' : '';
      roundStatus.textContent = `Tìm được rương! +${CHEST_POINTS} điểm. Đã tìm ${found} / ${CHEST_COUNT} rương.${update}`;
    }
    beep(540, 910, .14);
  } else {
    digs -= 1;
    const hint = HINTS[markProximity(index)];
    roundStatus.textContent = `${hint.label}! ${hint.detail} Còn ${digs} lượt đào.`;
    beep(280, 170, .14);
  }

  updateHud();
  if (found === CHEST_COUNT) finishRound(true);
  else if (digs === 0) finishRound(false);
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);

board.addEventListener('click', event => {
  const cell = event.target.closest('button');
  if (!cell || playArea.dataset.phase !== 'playing') return;
  const index = Number(cell.dataset.index);
  selectCell(index);
  dig(index);
});

board.addEventListener('keydown', event => {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    return;
  }
  if (!Object.hasOwn(DIRECTIONS, event.key)) return;
  event.preventDefault();
  const [vertical, horizontal] = DIRECTIONS[event.key];
  const nextRow = row(selected) + vertical;
  const nextColumn = column(selected) + horizontal;
  if (nextRow >= 0 && nextRow < SIZE && nextColumn >= 0 && nextColumn < SIZE) {
    selectCell(nextRow * SIZE + nextColumn, true);
  }
});

if (resultRail) {
  new MutationObserver(placeFinishedResult).observe(overlay, {
    attributes: true,
    attributeFilter: ['data-game-end'],
  });
}

resetBoard();
board.inert = true;
updateHud();
