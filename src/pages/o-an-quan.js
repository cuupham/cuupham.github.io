import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:o-an-quan:best';
const PLAYER = 0;
const COMPUTER = 1;
const ROWS = [[0, 1, 2, 3, 4], [10, 9, 8, 7, 6]];
const ROYAL_PITS = [5, 11];
const PIT_COUNT = 12;
const PIECE_COUNT = 52;
const sideNames = ['Bạn', 'Máy'];

const table = document.querySelector('.o-an-quan-table');
const pits = Array.from({ length: PIT_COUNT });
for (const pit of table.querySelectorAll('[data-pit]')) {
  pits[Number(pit.dataset.pit)] = pit;
}
const counts = pits.map(pit => pit.querySelector('strong'));
const scoreOutputs = [document.querySelector('#player-score'), document.querySelector('#computer-score')];
const turnOutput = document.querySelector('#turn');
const bestOutput = document.querySelector('#best-score');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const feedback = document.querySelector('#round-status');
const directions = document.querySelector('#directions');
const directionButtons = [...directions.querySelectorAll('[data-direction]')];
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const rulesButton = document.querySelector('#rules');
const rulesDialog = document.querySelector('#rules-dialog');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let best = loadBest();
let board = initialBoard();
let royals = new Set(ROYAL_PITS);
let scores = [0, 0];
let turn = PLAYER;
let selected = null;
let highlighted = null;
let timer;
let audio;

function initialBoard() {
  return Array.from({ length: PIT_COUNT }, (_, index) => ROYAL_PITS.includes(index) ? 1 : 5);
}

function loadBest() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved?.wins) && saved.wins >= 0 &&
        Number.isInteger(saved.margin) && Math.abs(saved.margin) <= PIECE_COUNT) {
      return saved;
    }
  } catch {}
  return { wins: 0, margin: null };
}

function renderBest() {
  const margin = best.margin > 0 ? `+${best.margin}` : best.margin ?? '—';
  bestOutput.value = `${best.wins} ván thắng · Hiệu quân ${margin}`;
}

function openAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(frequency, delay = 0) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime + delay;
  const end = start + 0.1;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.037, start);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function rowEmpty(position, side) {
  return ROWS[side].every(index => position[index] === 0);
}

function simulateMove(origin, direction, side) {
  const position = [...board];
  const remainingRoyals = new Set(royals);
  const steps = [];
  const seen = new Set();
  const next = index => (index + direction + PIT_COUNT) % PIT_COUNT;
  let captured = 0;
  let index = origin;

  // An occupied civilian pit continues the relay. Stop if it repeats a position.
  while (position[index] && !ROYAL_PITS.includes(index)) {
    const state = `${index}:${position.join(',')}`;
    if (seen.has(state)) break;
    seen.add(state);
    const handful = position[index];
    position[index] = 0;
    steps.push({ index, count: 0, kind: 'lift' });

    for (let stone = 0; stone < handful; stone += 1) {
      index = next(index);
      position[index] += 1;
      steps.push({ index, count: position[index], kind: 'sow' });
    }

    index = next(index);
    if (position[index]) continue;

    // Skip the empty pit, then collect the uninterrupted run of occupied pits.
    index = next(index);
    while (position[index]) {
      if (remainingRoyals.has(index) && !rowEmpty(position, 1 - side)) break;
      const amount = position[index];
      captured += amount;
      position[index] = 0;
      remainingRoyals.delete(index);
      steps.push({ index, count: 0, kind: 'capture', amount });
      index = next(index);
    }
    break;
  }

  return { steps, captured };
}

function renderPit(index) {
  const pit = pits[index];
  const count = board[index];
  counts[index].textContent = count;
  pit.toggleAttribute('data-empty', count === 0);
  if (ROYAL_PITS.includes(index)) {
    const side = index === 5 ? 'phải' : 'trái';
    const royal = royals.has(index) ? ', gồm 1 quân quan' : '';
    pit.setAttribute('aria-label', `Ô quan ${side}, ${count} quân${royal}`);
    return;
  }

  const side = index < 5 ? PLAYER : COMPUTER;
  const owner = side === PLAYER ? 'bạn' : 'máy';
  pit.setAttribute('aria-label', `Ô dân ${ROWS[side].indexOf(index) + 1} của ${owner}, ${count} quân`);
}

function renderScores() {
  scores.forEach((score, side) => { scoreOutputs[side].value = score; });
}

function renderControls() {
  const canChoose = table.dataset.phase === 'choosing';
  for (const index of ROWS[PLAYER]) {
    pits[index].disabled = !canChoose || board[index] === 0;
    pits[index].setAttribute('aria-pressed', String(selected === index));
  }
  directions.hidden = !canChoose || selected === null;
}

function clearHighlight() {
  if (highlighted !== null) delete pits[highlighted].dataset.active;
  highlighted = null;
}

function playerTurn(message, focusBoard = false) {
  turn = PLAYER;
  table.dataset.phase = 'choosing';
  turnOutput.value = 'Bạn';
  feedback.textContent = message;
  renderControls();
  if (focusBoard && !rulesDialog.open) {
    pits[ROWS[PLAYER].find(index => board[index] > 0)].focus({ preventScroll: true });
  }
}

function startGame() {
  clearTimeout(timer);
  clearHighlight();
  openAudio();
  board = initialBoard();
  royals = new Set(ROYAL_PITS);
  scores = [0, 0];
  selected = null;
  pits.forEach((_, index) => renderPit(index));
  renderScores();
  overlay.hidden = true;
  restartButton.hidden = false;
  playerTurn('Đang chơi · Chọn một ô dân để bắt đầu lượt.', true);
}

function selectPit(index) {
  if (pits[index].disabled) return;
  selected = index;
  renderControls();
  feedback.textContent = `Ô dân ${index + 1} · Chọn hướng rải.`;
  directionButtons[0].focus({ preventScroll: true });
}

function playMove(move, message) {
  selected = null;
  table.dataset.phase = 'moving';
  renderControls();
  feedback.textContent = message;
  const delay = Math.min(105, 1800 / move.steps.length);

  function applyStep(step) {
    const { index, count, kind, amount } = step;
    board[index] = count;
    if (kind === 'capture') {
      royals.delete(index);
      scores[turn] += amount;
      renderScores();
    }
    renderPit(index);
  }

  if (reducedMotion.matches) {
    move.steps.forEach(applyStep);
    beep(430);
    if (move.captured) beep(730, 0.12);
    finishMove(move.captured);
    return;
  }

  let current = 0;
  function advance() {
    if (current === move.steps.length) {
      finishMove(move.captured);
      return;
    }
    const step = move.steps[current];
    clearHighlight();
    highlighted = step.index;
    pits[highlighted].dataset.active = step.kind;
    applyStep(step);
    if (step.kind === 'capture') beep(730);
    if (step.kind === 'sow') beep(360 + (step.index % 6) * 34);
    current += 1;
    timer = setTimeout(advance, delay);
  }
  advance();
}

function computerMove() {
  const moves = ROWS[COMPUTER].filter(index => board[index] > 0).flatMap(index =>
    [-1, 1].map(direction => ({ ...simulateMove(index, direction, COMPUTER), index, direction }))
  );
  const mostCaptured = Math.max(...moves.map(move => move.captured));
  const options = moves.filter(move => move.captured === mostCaptured);
  const move = options[Math.floor(Math.random() * options.length)];
  const direction = move.direction === 1 ? 'trái' : 'phải';
  playMove(move, `Máy rải ${direction} từ ô dân ${ROWS[COMPUTER].indexOf(move.index) + 1}.`);
}

function finishMove(captured) {
  clearHighlight();
  if (royals.size === 0 || rowEmpty(board, PLAYER) || rowEmpty(board, COMPUTER)) {
    finishGame();
    return;
  }

  const message = captured ? `${sideNames[turn]} ăn được ${captured} quân.` : `${sideNames[turn]} vừa rải quân.`;
  if (turn === COMPUTER) {
    playerTurn(`${message} Đến lượt bạn.`, document.activeElement === document.body);
    return;
  }

  turn = COMPUTER;
  turnOutput.value = 'Máy';
  feedback.textContent = `${message} Đến lượt máy.`;
  timer = setTimeout(computerMove, 520);
}

function finishGame() {
  const margin = scores[PLAYER] - scores[COMPUTER];
  const result = margin > 0 ? 'Bạn thắng!' : margin < 0 ? 'Bạn thua!' : 'Hòa!';
  const saved = loadBest();
  best = {
    wins: Math.max(best.wins, saved.wins) + Number(margin > 0),
    margin: Math.max(margin, best.margin ?? -Infinity, saved.margin ?? -Infinity),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(best));
  } catch {}
  renderBest();

  table.dataset.phase = 'finished';
  turnOutput.value = 'Kết thúc';
  feedback.textContent = '';
  status.textContent = result;
  summary.textContent = `Bạn ăn ${scores[PLAYER]} quân, máy ăn ${scores[COMPUTER]} quân.`;
  startButton.textContent = 'Chơi lại';
  restartButton.hidden = true;
  overlay.hidden = false;
  if (!rulesDialog.open) startButton.focus({ preventScroll: true });
  beep(440);
  beep(margin > 0 ? 660 : margin < 0 ? 260 : 440, 0.12);
}

for (const index of ROWS[PLAYER]) {
  pits[index].addEventListener('click', () => selectPit(index));
}
for (const button of directionButtons) {
  button.addEventListener('click', () => {
    if (directions.hidden) return;
    openAudio();
    const direction = Number(button.dataset.direction);
    const message = `Bạn rải ${direction === -1 ? 'trái' : 'phải'} từ ô dân ${selected + 1}.`;
    playMove(simulateMove(selected, direction, PLAYER), message);
  });
}
startButton.addEventListener('click', startGame);
restartButton.addEventListener('click', startGame);
rulesButton.addEventListener('click', () => rulesDialog.showModal());

renderBest();
