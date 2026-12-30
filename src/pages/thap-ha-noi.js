import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const DISC_COUNT = 4;
const MIN_MOVES = 2 ** DISC_COUNT - 1;
const START_SCORE = 1000;
const HINT_LIMIT = 3;
const PEG_NAMES = ['Cọc trái', 'Cọc giữa', 'Cọc phải'];
const GOAL = 2;
const STORAGE_KEY = 'tobirift:thap-ha-noi:best';

const game = document.querySelector('.thap-ha-noi-game');
const deck = game.querySelector('.thap-ha-noi-deck');
const siteHeader = document.querySelector('.site-header');
const board = document.querySelector('#hanoi-board');
const pegs = Array.from(board.querySelectorAll('.thap-ha-noi-peg'));
const stacks = pegs.map(peg => peg.querySelector('.thap-ha-noi-stack'));
const dragDisc = document.querySelector('#drag-disc');
const scoreOutput = document.querySelector('#score');
const movesOutput = document.querySelector('#moves');
const timeOutput = document.querySelector('#elapsed-time');
const bestOutput = document.querySelector('#best-score');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const feedback = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const hintButton = document.querySelector('#hint');
const undoButton = document.querySelector('#undo');

let towers = [[4, 3, 2, 1], [], []];
let history = [];
let best = loadBest();
let selected;
let suggestedMove;
const paidHints = new Map();
let hintsLeft = HINT_LIMIT;
let startedAt = 0;
let timer;
let pointer;
let audio;

function scoreFor(moves) {
  return Math.max(0, START_SCORE - 10 * Math.max(0, moves - MIN_MOVES));
}

function loadBest() {
  try {
    const saved = JSON.parse(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved?.moves) && saved.moves >= MIN_MOVES
      && Number.isSafeInteger(saved.score) && saved.score >= 0 && saved.score <= START_SCORE) {
      return saved;
    }
  } catch {}
  return null;
}

function bestText() {
  return best ? `${best.moves} nước · ${best.score} điểm` : 'Chưa có';
}

function saveBest() {
  const saved = loadBest();
  best = {
    moves: Math.min(history.length, best?.moves ?? Infinity, saved?.moves ?? Infinity),
    score: Math.max(scoreFor(history.length), best?.score ?? 0, saved?.score ?? 0),
  };
  try {
    writeStorageText(STORAGE_KEY, JSON.stringify(best));
  } catch {}
  bestOutput.value = bestText();
}

function openAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(frequency, delay = 0) {
  if (!audio || audio.state !== 'running') return;
  const start = audio.currentTime + delay;
  const end = start + 0.09;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.045, start);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function showFeedback(message, isError = false) {
  feedback.textContent = message;
  feedback.classList.toggle('is-error', isError);
  if (isError) beep(185);
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function updateTime() {
  const display = formatTime(Math.floor((performance.now() - startedAt) / 1000));
  if (timeOutput.value !== display) timeOutput.value = display;
}

function renderHighlights() {
  pegs.forEach((peg, index) => {
    peg.setAttribute('aria-pressed', String(index === selected));
    peg.classList.toggle('is-hint', suggestedMove?.includes(index) ?? false);
    peg.classList.toggle('is-drop-target', index === pointer?.target && index !== pointer.from);
  });
}

function renderBoard() {
  towers.forEach((tower, index) => {
    stacks[index].replaceChildren(...tower.map(size => {
      const disc = document.createElement('span');
      disc.className = 'thap-ha-noi-disc';
      disc.dataset.size = size;
      return disc;
    }));
    const top = tower.at(-1);
    const contents = top ? `${tower.length} đĩa, trên cùng là đĩa số ${top}` : 'trống';
    pegs[index].setAttribute('aria-label', `${PEG_NAMES[index]}, ${contents}`);
  });
  renderHighlights();
}

function renderHud() {
  scoreOutput.value = scoreFor(history.length);
  movesOutput.value = history.length;
  const canReview = !board.inert && paidHints.has(stateKey(towers));
  hintButton.textContent = `${canReview ? 'Xem lại' : 'Gợi ý'} (${hintsLeft})`;
  hintButton.setAttribute('aria-label', `${canReview ? 'Xem lại gợi ý' : 'Gợi ý'}, còn ${hintsLeft} lượt mới`);
  hintButton.disabled = board.inert || (!canReview && hintsLeft === 0);
  undoButton.disabled = board.inert || history.length === 0;
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge - .25 && bottom <= window.innerHeight + .25) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function startGame() {
  clearInterval(timer);
  endPointer();
  openAudio();
  towers = [[4, 3, 2, 1], [], []];
  history = [];
  paidHints.clear();
  hintsLeft = HINT_LIMIT;
  selected = undefined;
  suggestedMove = undefined;
  timeOutput.value = '0:00';
  deck.dataset.phase = 'playing';
  overlay.hidden = true;
  board.inert = false;
  restartButton.hidden = false;
  renderBoard();
  renderHud();
  showFeedback('Đang chơi. Chọn cọc có đĩa để bắt đầu.');
  pegs[0].focus({ preventScroll: true });
  showPlayDeck();
  startedAt = performance.now();
  timer = setInterval(updateTime, 200);
}

function finishGame() {
  clearInterval(timer);
  updateTime();
  saveBest();
  deck.dataset.phase = 'won';
  board.inert = true;
  restartButton.hidden = true;
  renderHud();
  showFeedback('');
  status.textContent = 'Bạn thắng!';
  summary.textContent = `${history.length} nước · ${timeOutput.value} · ${scoreFor(history.length)} điểm`;
  startButton.textContent = 'Chơi lại';
  overlay.hidden = false;
  startButton.focus({ preventScroll: true });
  showPlayDeck();
  beep(660, 0.1);
  beep(880, 0.2);
}

function canMove(state, from, to) {
  const disc = state[from].at(-1);
  const target = state[to].at(-1);
  return from !== to && disc !== undefined && (target === undefined || disc < target);
}

function transferDisc(state, from, to) {
  state[to].push(state[from].pop());
}

function moveDisc(from, to) {
  selected = undefined;
  suggestedMove = undefined;
  if (!canMove(towers, from, to)) {
    renderHighlights();
    showFeedback('Nước đi sai luật. Đĩa lớn không được đặt lên đĩa nhỏ.', true);
    return;
  }
  transferDisc(towers, from, to);
  history.push([from, to]);
  renderBoard();
  renderHud();
  beep(510);
  if (towers[GOAL].length === DISC_COUNT) {
    finishGame();
  } else {
    showFeedback(`Đã chuyển đĩa từ ${PEG_NAMES[from].toLowerCase()} sang ${PEG_NAMES[to].toLowerCase()}.`);
  }
}

function choosePeg(index) {
  suggestedMove = undefined;
  if (selected === index) {
    selected = undefined;
    showFeedback('Đã bỏ chọn cọc.');
  } else if (selected !== undefined) {
    moveDisc(selected, index);
    return;
  } else if (towers[index].length) {
    selected = index;
    showFeedback(`Đã chọn ${PEG_NAMES[index].toLowerCase()}. Hãy chọn cọc đích.`);
  } else {
    showFeedback('Cọc này trống. Hãy chọn cọc có đĩa.', true);
  }
  renderHighlights();
}

function undoMove() {
  if (board.inert || !history.length) return;
  endPointer();
  const [from, to] = history.pop();
  transferDisc(towers, to, from);
  selected = undefined;
  suggestedMove = undefined;
  renderBoard();
  renderHud();
  showFeedback('Đã hoàn tác nước đi cuối.');
  beep(410);
  if (undoButton.disabled) pegs[from].focus({ preventScroll: true });
}

function stateKey(state) {
  return state.map(tower => tower.join('')).join('|');
}

function findHint() {
  // Duyệt theo số nước đi để nước đầu tiên dẫn tới lời giải ngắn nhất.
  const queue = [{ state: towers }];
  const visited = new Set([stateKey(towers)]);
  for (let index = 0; index < queue.length; index += 1) {
    const { state, firstMove } = queue[index];
    if (state[GOAL].length === DISC_COUNT) return firstMove;

    for (let from = 0; from < pegs.length; from += 1) {
      for (let to = 0; to < pegs.length; to += 1) {
        if (!canMove(state, from, to)) continue;
        const next = state.map(tower => [...tower]);
        transferDisc(next, from, to);
        const key = stateKey(next);
        if (visited.has(key)) continue;
        visited.add(key);
        queue.push({ state: next, firstMove: firstMove ?? [from, to] });
      }
    }
  }
}

function showHint() {
  if (board.inert) return;
  const key = stateKey(towers);
  const cachedMove = paidHints.get(key);
  if (!cachedMove && hintsLeft === 0) return;

  endPointer();
  suggestedMove = cachedMove ?? findHint();
  if (!suggestedMove) return;
  if (!cachedMove) {
    // Only new, successfully shown hints use the quota (at most HINT_LIMIT keys).
    paidHints.set(key, suggestedMove);
    hintsLeft -= 1;
  }
  selected = undefined;
  const [from, to] = suggestedMove;
  const label = cachedMove ? 'Xem lại' : 'Gợi ý';
  showFeedback(`${label}: Chuyển đĩa số ${towers[from].at(-1)} từ ${PEG_NAMES[from].toLowerCase()} sang ${PEG_NAMES[to].toLowerCase()}.`);
  renderHighlights();
  renderHud();
}

function pegIndex(element) {
  return pegs.indexOf(element?.closest('.thap-ha-noi-peg'));
}

function pegAtPointer(event) {
  return pegIndex(document.elementFromPoint(event.clientX, event.clientY));
}

function endPointer() {
  if (!pointer) return;
  const { id, disc } = pointer;
  pointer = undefined;
  disc?.classList.remove('is-dragged');
  dragDisc.hidden = true;
  if (board.hasPointerCapture(id)) board.releasePointerCapture(id);
  renderHighlights();
}

board.addEventListener('pointerdown', event => {
  if (board.inert || pointer || event.button !== 0) return;
  const from = pegIndex(event.target);
  if (from < 0) return;
  event.preventDefault();
  pegs[from].focus({ preventScroll: true });
  const top = stacks[from].lastElementChild;
  pointer = {
    id: event.pointerId,
    from,
    disc: event.target === top ? top : null,
    x: event.clientX,
    y: event.clientY,
    dragging: false,
    target: -1,
  };
  board.setPointerCapture(event.pointerId);
});

board.addEventListener('pointermove', event => {
  if (event.pointerId !== pointer?.id || !pointer.disc) return;
  if (!pointer.dragging) {
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 6) return;
    pointer.dragging = true;
    pointer.disc.classList.add('is-dragged');
    dragDisc.dataset.size = pointer.disc.dataset.size;
    dragDisc.style.width = `${pointer.disc.offsetWidth}px`;
    dragDisc.hidden = false;
  }
  const rect = board.getBoundingClientRect();
  dragDisc.style.left = `${event.clientX - rect.left - board.clientLeft}px`;
  dragDisc.style.top = `${event.clientY - rect.top - board.clientTop}px`;
  const target = pegAtPointer(event);
  if (target !== pointer.target) {
    pointer.target = target;
    renderHighlights();
  }
});

board.addEventListener('pointerup', event => {
  if (event.pointerId !== pointer?.id) return;
  const { from, dragging } = pointer;
  const to = pegAtPointer(event);
  endPointer();
  if (dragging && to >= 0 && to !== from) {
    moveDisc(from, to);
  } else if (!dragging && to === from) {
    choosePeg(from);
  }
});

for (const type of ['pointercancel', 'lostpointercapture']) {
  board.addEventListener(type, event => {
    if (event.pointerId === pointer?.id) endPointer();
  });
}

board.addEventListener('click', event => {
  const index = pegIndex(event.target);
  if (!board.inert && !pointer && event.detail === 0 && index >= 0) choosePeg(index);
});

board.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  endPointer();
  selected = undefined;
  suggestedMove = undefined;
  renderHighlights();
  showFeedback('Đang chơi.');
});

startButton.addEventListener('click', startGame);
restartButton.addEventListener('click', startGame);
hintButton.addEventListener('click', showHint);
undoButton.addEventListener('click', undoMove);

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  const changed = fullscreen !== wasFullscreen;
  wasFullscreen = fullscreen;
  if (!changed) return;

  requestAnimationFrame(() => {
    if (deck.dataset.phase === 'playing' ||
        (deck.dataset.phase === 'won' && (fullscreen || deck.contains(document.activeElement)))) showPlayDeck();
  });
});

bestOutput.value = bestText();
renderBoard();
