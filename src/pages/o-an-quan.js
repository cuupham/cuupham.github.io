import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { BEST_O_AN_QUAN_KEY as STORAGE_KEY } from '../features/o-an-quan/records.js';
import {
  PLAYER, COMPUTER, ROWS, ROYAL_PITS, PIT_COUNT, ROYAL_POINTS, MAX_POINTS,
  initialGame, pitSize, capturePoints, scores, planMove, resolveMove,
} from '../features/o-an-quan/rules.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const sideNames = ['Bạn', 'Máy'];

const table = document.querySelector('.o-an-quan-table');
const board = table.querySelector('.o-an-quan-board');
const pits = Array.from({ length: PIT_COUNT });
for (const pit of table.querySelectorAll('[data-pit]')) {
  pits[Number(pit.dataset.pit)] = pit;
}
const counts = pits.map(pit => pit.querySelector('strong'));
const royalLabels = ROYAL_PITS.map(index => pits[index].querySelector('span'));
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
let game = initialGame();
let selected = null;
let highlighted = null;
let timer;
let audio;

function loadBest() {
  try {
    const saved = JSON.parse(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved?.wins) && saved.wins >= 0 &&
        Number.isInteger(saved.margin) && Math.abs(saved.margin) <= MAX_POINTS) {
      return saved;
    }
  } catch {}
  return { wins: 0, margin: null };
}

function renderBest() {
  const margin = best.margin > 0 ? `+${best.margin}` : best.margin ?? '—';
  bestOutput.value = `${best.wins} ván thắng · Hiệu điểm ${margin}`;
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

function renderPit(index, board = game.board) {
  const pit = pits[index];
  const count = pitSize(board, index);
  counts[index].textContent = count;
  pit.toggleAttribute('data-empty', count === 0);
  if (ROYAL_PITS.includes(index)) {
    const royalIndex = ROYAL_PITS.indexOf(index);
    const side = royalIndex === 0 ? 'phải' : 'trái';
    const civilianCount = board.civilians[index];
    const royal = board.royals[index] ? `, 1 quân quan trị giá ${ROYAL_POINTS} điểm` : '';
    royalLabels[royalIndex].textContent = board.royals[index] ? 'Quan' : civilianCount ? 'Dân' : 'Trống';
    pit.setAttribute('aria-label', `Ô quan ${side}, ${civilianCount} quân dân${royal}`);
    return;
  }

  const side = ROWS.findIndex(row => row.includes(index));
  const owner = side === PLAYER ? 'bạn' : 'máy';
  pit.setAttribute('aria-label', `Ô dân ${ROWS[side].indexOf(index) + 1} của ${owner}, ${count} quân`);
}

function renderScores(values = scores(game)) {
  values.forEach((score, side) => { scoreOutputs[side].value = score; });
}

function renderBoard() {
  pits.forEach((_, index) => renderPit(index));
  renderScores();
}

function renderControls() {
  const canChoose = table.dataset.phase === 'choosing';
  for (const index of ROWS[PLAYER]) {
    pits[index].disabled = !canChoose || !pitSize(game.board, index);
    pits[index].setAttribute('aria-pressed', String(selected === index));
  }
  directions.hidden = !canChoose || selected === null;
}

function clearHighlight() {
  if (highlighted !== null) delete pits[highlighted].dataset.active;
  highlighted = null;
}

function playerTurn(message, focusBoard = false) {
  table.dataset.phase = 'choosing';
  turnOutput.value = 'Bạn';
  feedback.textContent = message;
  renderControls();
  if (focusBoard && !rulesDialog.open) {
    pits[ROWS[PLAYER].find(index => pitSize(game.board, index))]?.focus({ preventScroll: true });
  }
}

function startGame() {
  clearTimeout(timer);
  clearHighlight();
  openAudio();
  game = initialGame();
  selected = null;
  renderBoard();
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
  const active = document.activeElement;
  // Keep a focus target while the chosen pit and direction controls are unavailable.
  if (directionButtons.includes(active) || board.contains(active)) {
    board.focus({ preventScroll: true });
  }
  selected = null;
  table.dataset.phase = 'moving';
  renderControls();
  feedback.textContent = message;
  const delay = Math.min(105, 1800 / move.steps.length);
  const displayBoard = {
    civilians: [...game.board.civilians],
    royals: [...game.board.royals],
  };
  const displayScores = scores(game);

  function applyStep({ index, civilians, royal, taken }) {
    displayBoard.civilians[index] = civilians;
    displayBoard.royals[index] = royal;
    if (taken) {
      displayScores[game.turn] += capturePoints(taken);
      renderScores(displayScores);
    }
    renderPit(index, displayBoard);
  }

  if (reducedMotion.matches) {
    move.steps.forEach(applyStep);
    beep(430);
    if (capturePoints(move.captured)) beep(730, 0.12);
    finishMove(move);
    return;
  }

  let current = 0;
  function advance() {
    if (current === move.steps.length) {
      finishMove(move);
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
  const moves = ROWS[COMPUTER].flatMap(index =>
    [-1, 1].map(direction => planMove(game, index, direction)).filter(Boolean)
  );
  const mostCaptured = Math.max(...moves.map(move => capturePoints(move.captured)));
  const options = moves.filter(move => capturePoints(move.captured) === mostCaptured);
  const move = options[Math.floor(Math.random() * options.length)];
  const direction = move.direction === 1 ? 'trái' : 'phải';
  playMove(move, `Máy rải ${direction} từ ô dân ${ROWS[COMPUTER].indexOf(move.origin) + 1}.`);
}

function refillMessage(refill) {
  if (!refill) return '';
  return ` ${sideNames[refill.side]} thêm 1 dân vào mỗi ô${refill.borrowed ? `, vay ${refill.borrowed} dân` : ''}.`;
}

function finishMove(move) {
  clearHighlight();
  const mover = game.turn;
  const result = resolveMove(game, move);
  game = result.state;
  renderBoard();
  if (game.ended) {
    finishGame();
    return;
  }

  const points = capturePoints(move.captured);
  const message = points ? `${sideNames[mover]} ăn được ${points} điểm.` : `${sideNames[mover]} vừa rải quân.`;
  const refill = refillMessage(result.refill);
  if (game.turn === PLAYER) {
    playerTurn(`${message}${refill} Đến lượt bạn.`, document.hasFocus() && document.activeElement === board);
    return;
  }

  turnOutput.value = 'Máy';
  feedback.textContent = `${message}${refill} Đến lượt máy.`;
  timer = setTimeout(computerMove, 520);
}

const endMessages = {
  'royals-empty': 'Cả hai ô quan đã trống.',
  'cannot-refill': 'Không còn đủ dân để bổ sung một hàng.',
  repeated: 'Thế cờ lặp lại ba lần.',
};

function finishGame() {
  const focusReplay = !rulesDialog.open && document.hasFocus() &&
    [board, restartButton].includes(document.activeElement);
  const [playerScore, computerScore] = scores(game);
  const margin = playerScore - computerScore;
  const result = margin > 0 ? 'Bạn thắng!' : margin < 0 ? 'Bạn thua!' : 'Hòa!';
  const saved = loadBest();
  best = {
    wins: Math.max(best.wins, saved.wins) + Number(margin > 0),
    margin: Math.max(margin, best.margin ?? -Infinity, saved.margin ?? -Infinity),
  };
  try {
    writeStorageText(STORAGE_KEY, JSON.stringify(best));
  } catch {}
  renderBest();

  table.dataset.phase = 'finished';
  turnOutput.value = 'Kết thúc';
  feedback.textContent = '';
  status.textContent = result;
  const debt = game.settlement ? ` ${sideNames[game.settlement > 0 ? PLAYER : COMPUTER]} trả ${Math.abs(game.settlement)} điểm nợ.` : '';
  summary.textContent = `${endMessages[game.ended]} Bạn ${playerScore} điểm, máy ${computerScore} điểm.${debt}`;
  startButton.textContent = 'Chơi lại';
  restartButton.hidden = true;
  overlay.hidden = false;
  if (focusReplay) startButton.focus({ preventScroll: true });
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
    const move = planMove(game, selected, direction);
    if (move) playMove(move, message);
  });
}
startButton.addEventListener('click', startGame);
restartButton.addEventListener('click', startGame);
rulesButton.addEventListener('click', () => rulesDialog.showModal());

renderBoard();
renderBest();
