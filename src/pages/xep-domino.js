import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:xep-domino:best';
const PIP_POSITIONS = [
  [],
  [[2, 2]],
  [[1, 1], [3, 3]],
  [[1, 1], [2, 2], [3, 3]],
  [[1, 1], [1, 3], [3, 1], [3, 3]],
  [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]],
  [[1, 1], [1, 3], [2, 1], [2, 3], [3, 1], [3, 3]],
];

const board = document.querySelector('#board');
const game = board.closest('.game');
const siteHeader = document.querySelector('.site-header');
const track = document.querySelector('#track');
const chain = document.querySelector('#chain');
const emptyChain = document.querySelector('#empty-chain');
const hand = document.querySelector('#hand');
const scoreOutput = document.querySelector('#score');
const winsOutput = document.querySelector('#wins');
const handCount = document.querySelector('#hand-count');
const bestOutput = document.querySelector('#best');
const opponentCount = document.querySelector('#opponent-count');
const stockCount = document.querySelector('#stock-count');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const feedback = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const drawButton = document.querySelector('#draw');
const passButton = document.querySelector('#pass');
const ends = {
  left: document.querySelector('#left-end'),
  right: document.querySelector('#right-end'),
};
const endLabels = { left: 'Đầu trái', right: 'Đầu phải' };

function inPlayControls(element) {
  return element === board || (board.contains(element) &&
    Boolean(element.closest('.xep-domino-table, .xep-domino-ends, .xep-domino-hand')));
}

function fitBoard() {
  const rect = board.getBoundingClientRect();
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

function revealHandTile(button) {
  if (!button) return;
  const rack = hand.getBoundingClientRect();
  const tile = button.getBoundingClientRect();
  if (tile.top < rack.top) hand.scrollTop += tile.top - rack.top;
  if (tile.bottom > rack.bottom) hand.scrollTop += tile.bottom - rack.bottom;
}


let best = loadBest();
let score = 0;
let wins = 0;
let player = [];
let computer = [];
let stock = [];
let turn;
let leftPips;
let rightPips;
let selectedTile;
let selectedEnd;
let consecutivePasses = 0;
let audio;

function shuffledSet() {
  const tiles = [];
  for (let first = 0; first <= 6; first += 1) {
    for (let second = first; second <= 6; second += 1) tiles.push([first, second]);
  }
  for (let index = tiles.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [tiles[index], tiles[other]] = [tiles[other], tiles[index]];
  }
  return tiles;
}

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function saveBest() {
  best = Math.max(best, loadBest());
  if (score <= best) return;
  best = score;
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

function beep(from, to, duration = .17) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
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

function makeTile(face) {
  const tile = document.createElement('span');
  tile.className = 'xep-domino-tile';
  tile.setAttribute('aria-hidden', 'true');
  for (const value of face) {
    const half = document.createElement('span');
    half.className = 'xep-domino-half';
    for (const [row, column] of PIP_POSITIONS[value]) {
      const pip = document.createElement('i');
      pip.style.gridArea = `${row} / ${column}`;
      half.append(pip);
    }
    tile.append(half);
  }
  return tile;
}

function renderHand() {
  hand.replaceChildren(...player.map((tile, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'xep-domino-hand-tile';
    const shortcut = index < 7 ? String(index + 1) : '';
    if (shortcut) button.setAttribute('aria-keyshortcuts', shortcut);
    button.setAttribute('aria-label', `Quân ${index + 1}, ${tile.join(' và ')} chấm`);
    const hint = document.createElement('span');
    hint.className = 'xep-domino-shortcut';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = shortcut;
    button.append(makeTile(tile), hint);
    button.addEventListener('click', () => selectTile(tile));
    return button;
  }));
}

function targetPips(end) {
  return end === 'left' ? leftPips : rightPips;
}

function fits(tile, end) {
  const target = targetPips(end);
  return target === undefined || tile.includes(target);
}

function canPlay(tiles) {
  return tiles.some(tile => fits(tile, 'left') || fits(tile, 'right'));
}

function playerIsActive() {
  return board.dataset.phase === 'playing' && turn === player;
}

function updateDisplay() {
  const active = playerIsActive();
  const mustDrawOrPass = active && !canPlay(player);
  scoreOutput.value = score;
  winsOutput.value = wins;
  bestOutput.value = best;
  handCount.value = player.length;
  opponentCount.textContent = computer.length;
  stockCount.textContent = stock.length;
  track.tabIndex = board.dataset.phase === 'playing' ? 0 : -1;
  drawButton.disabled = !mustDrawOrPass || stock.length === 0;
  passButton.disabled = !mustDrawOrPass || stock.length > 0;

  for (const [end, button] of Object.entries(ends)) {
    const value = targetPips(end);
    const matches = active && Boolean(selectedTile) && fits(selectedTile, end);
    button.querySelector('.xep-domino-pips').textContent = value ?? '—';
    const pipLabel = value === undefined ? 'chưa có quân' : `${value} chấm`;
    button.setAttribute('aria-label', `${endLabels[end]}, ${pipLabel}${matches ? ', khớp quân đã chọn' : ''}`);
    button.disabled = !active;
    button.setAttribute('aria-pressed', String(end === selectedEnd));
    button.classList.toggle('is-match', matches);
  }
  [...hand.children].forEach((button, index) => {
    button.disabled = !active;
    button.setAttribute('aria-pressed', String(player[index] === selectedTile));
  });
}

function playerPrompt() {
  if (canPlay(player)) return 'Đến lượt bạn. Chọn quân và đầu hàng.';
  if (stock.length) return 'Bạn chưa có quân khớp. Hãy rút một quân.';
  return 'Bạn chưa có quân khớp. Hãy bỏ lượt.';
}

function beginPlayerTurn(message) {
  turn = player;
  updateDisplay();
  feedback.textContent = `${message} ${playerPrompt()}`;
}

function showEnd(end) {
  track.scrollLeft = end === 'left' ? 0 : track.scrollWidth;
}

function selectTile(tile) {
  if (!playerIsActive() || !tile) return;
  selectedTile = tile;
  updateDisplay();
  revealHandTile(hand.children[player.indexOf(tile)]);
  feedback.textContent = `Đã chọn quân ${tile.join('–')}. Chọn đầu hàng hoặc nhấn Enter nếu đã chọn đầu.`;
}

function selectEnd(end) {
  selectedEnd = end;
  updateDisplay();
  showEnd(end);
}

function placeSelected() {
  if (!selectedTile || !selectedEnd) {
    feedback.textContent = 'Hãy chọn quân trên tay và đầu hàng trước khi đặt.';
    return;
  }
  if (!fits(selectedTile, selectedEnd)) {
    feedback.textContent = `Quân ${selectedTile.join('–')} không khớp đầu ${selectedEnd === 'left' ? 'trái' : 'phải'}.`;
    beep(260, 130);
    return;
  }
  placeTile(player, selectedTile, selectedEnd);
}

function placeTile(tiles, tile, end) {
  const opening = leftPips === undefined;
  const target = targetPips(end);
  const matchingIndex = end === 'left' ? 1 : 0;
  const face = opening || tile[matchingIndex] === target ? tile : [tile[1], tile[0]];
  const item = document.createElement('li');
  item.setAttribute('aria-label', `${face.join(' và ')} chấm`);
  item.append(makeTile(face));

  if (opening || end === 'left') leftPips = face[0];
  if (opening || end === 'right') rightPips = face[1];
  if (end === 'left') chain.prepend(item);
  else chain.append(item);
  emptyChain.hidden = true;
  showEnd(end);

  const focusResult = inPlayControls(document.activeElement);
  tiles.splice(tiles.indexOf(tile), 1);
  consecutivePasses = 0;
  selectedTile = selectedEnd = undefined;
  if (tiles === player) renderHand();

  const message = `${tiles === player ? 'Bạn' : 'Máy'} đã đặt quân ${face.join('–')}.`;
  if (tiles.length === 0) {
    finishRound(tiles === player ? 100 : 0, tiles === player ? 'Bạn đã đánh hết quân.' : 'Máy đã đánh hết quân.', false, focusResult);
  } else if (tiles === player) {
    beep(460, 690);
    beginComputerTurn(message);
  } else {
    beginPlayerTurn(message);
  }
}

function drawTile() {
  if (drawButton.disabled) return;
  const focused = document.activeElement;
  const restoreHandFocus = hand.contains(focused);
  const tile = stock.pop();
  player.push(tile);
  selectedTile = selectedEnd = undefined;
  renderHand();
  beginPlayerTurn(`Bạn rút được quân ${tile.join('–')}.`);
  revealHandTile(hand.lastElementChild);
  if (restoreHandFocus || (focused === drawButton && drawButton.disabled)) {
    const nextControl = passButton.disabled ? hand.lastElementChild : passButton;
    nextControl.focus({ preventScroll: true });
  }
}

function passTurn(tiles) {
  consecutivePasses += 1;
  selectedTile = selectedEnd = undefined;
  if (consecutivePasses === 2) {
    const countPips = handTiles => handTiles.reduce((sum, [first, second]) => sum + first + second, 0);
    const playerPips = countPips(player);
    const computerPips = countPips(computer);
    const result = `Hai bên cùng kẹt. Bạn còn ${playerPips} chấm, máy còn ${computerPips} chấm.`;
    finishRound(playerPips < computerPips ? 50 : 0, result, playerPips === computerPips);
  } else if (tiles === player) {
    beginComputerTurn('Bạn đã bỏ lượt.');
  } else {
    beginPlayerTurn('Máy đã bỏ lượt.');
  }
}

function beginComputerTurn(message) {
  const focused = document.activeElement;
  if (hand.contains(focused) || Object.values(ends).includes(focused) ||
      focused === passButton || focused === document.body) {
    board.focus({ preventScroll: true });
  }
  turn = computer;
  updateDisplay();
  feedback.textContent = `${message} Đến lượt máy.`;
  window.setTimeout(playComputer, 420);
}

function playComputer() {
  const tile = computer.find(candidate => fits(candidate, 'left') || fits(candidate, 'right'));
  if (tile) {
    placeTile(computer, tile, fits(tile, 'left') ? 'left' : 'right');
  } else if (stock.length) {
    computer.push(stock.pop());
    updateDisplay();
    feedback.textContent = 'Máy đang rút quân.';
    window.setTimeout(playComputer, 240);
  } else {
    passTurn(computer);
  }
}

function finishRound(points, message, tied = false, focusResult = inPlayControls(document.activeElement)) {
  if (points) {
    score += points;
    wins += 1;
    saveBest();
    beep(520, 1040, .36);
  }
  board.dataset.phase = 'ended';
  feedback.textContent = '';
  status.textContent = points ? `Bạn thắng! +${points} điểm.` : tied ? 'Hòa ván!' : 'Máy thắng ván này.';
  summary.textContent = message;
  overlay.hidden = false;
  restartButton.hidden = false;
  updateDisplay();
  if (focusResult) restartButton.focus({ preventScroll: true });
}

function startRound() {
  openAudio();
  best = Math.max(best, loadBest());
  stock = shuffledSet();
  player = stock.splice(0, 7);
  computer = stock.splice(0, 7);
  leftPips = rightPips = selectedTile = selectedEnd = undefined;
  consecutivePasses = 0;
  chain.replaceChildren();
  emptyChain.hidden = false;
  startButton.hidden = true;
  restartButton.hidden = true;
  overlay.hidden = true;
  board.dataset.phase = 'playing';
  renderHand();
  beginPlayerTurn('Ván mới.');
  hand.scrollTop = 0;
  fitBoard();
  board.focus({ preventScroll: true });
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
drawButton.addEventListener('click', drawTile);
passButton.addEventListener('click', () => {
  if (!passButton.disabled) passTurn(player);
});
for (const [end, button] of Object.entries(ends)) {
  button.addEventListener('click', () => {
    selectEnd(end);
    if (selectedTile) placeSelected();
  });
}

document.addEventListener('fullscreenchange', () => {
  if (board.contains(document.activeElement)) requestAnimationFrame(fitBoard);
});

const END_KEYS = { arrowleft: 'left', arrowright: 'right' };

function handleGameKey(event) {
  const key = event.key.toLowerCase();
  if (/^[1-7]$/.test(key)) {
    selectTile(player[Number(key) - 1]);
    return true;
  }
  if (Object.hasOwn(END_KEYS, key)) {
    selectEnd(END_KEYS[key]);
    board.focus({ preventScroll: true });
    return true;
  }
  if (key === 'enter' && (event.target === board ||
      (hand.contains(event.target) && selectedEnd && selectedTile))) {
    placeSelected();
    return true;
  }
  if (key === 'r') {
    drawTile();
    return true;
  }
  return false;
}

document.addEventListener('keydown', event => {
  if (!playerIsActive() || !inPlayControls(event.target) || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (handleGameKey(event)) event.preventDefault();
});

updateDisplay();
