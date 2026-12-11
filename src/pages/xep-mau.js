import { restoreLibraryReturn } from '../features/catalog/return-link.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.xep-mau');
restoreLibraryReturn(game.querySelector('.xep-mau-return'));
const board = game.querySelector('#board');
const deck = game.querySelector('.xep-mau-deck');
const siteHeader = document.querySelector('.site-header');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const summary = game.querySelector('#game-summary');
const moveStatus = game.querySelector('#move-status');
const start = game.querySelector('#start');
const actions = game.querySelector('.game-actions');
const undo = game.querySelector('#undo');
const replay = game.querySelector('#replay');
const shuffle = game.querySelector('#shuffle');
const movesOutput = game.querySelector('#moves');
const scoreOutput = game.querySelector('#score');
const bestOutput = game.querySelector('#best-score');

const capacity = 4;
const tubeCount = 8;
const storageKey = 'tobirift:xep-mau:best';
const colors = [
  { name: 'đỏ', mark: '●' },
  { name: 'vàng', mark: '◆' },
  { name: 'xanh lá', mark: '▲' },
  { name: 'xanh dương', mark: '■' },
];

let startingLayout = shuffledLayout();
let tubes = startingLayout.map(tube => tube.slice());
let selected = null;
let running = false;
let best = readBest();
let audio;
const history = [];

const buttons = Array.from({ length: tubeCount }, (_, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'xep-mau-tube';
  button.addEventListener('click', () => selectTube(index));

  const rack = document.createElement('span');
  rack.className = 'xep-mau-glass';
  rack.setAttribute('aria-hidden', 'true');
  const number = document.createElement('span');
  number.className = 'xep-mau-number';
  number.textContent = index + 1;
  number.setAttribute('aria-hidden', 'true');
  const count = document.createElement('span');
  count.className = 'xep-mau-count';
  number.append(count);
  button.append(rack, number);
  return button;
});
board.append(...buttons);

function readBest() {
  try {
    const value = Number(localStorage.getItem(storageKey));
    if (Number.isSafeInteger(value) && value > 0) return value;
  } catch {}
  return Infinity;
}

function moveBall(layout, from, to) {
  layout[to].push(layout[from].pop());
}

function shuffledLayout(previous) {
  const layout = Array.from({ length: tubeCount }, (_, index) =>
    index < colors.length ? Array(capacity).fill(index) : []
  );

  // Tách bóng sang hai ống rồi tạo hai chồng màu khác nhau.
  // Mỗi lần lấy bóng đều để lại một đỉnh cùng màu, nên luôn có thể đi ngược.
  moveBall(layout, 0, 4);
  moveBall(layout, 1, 5);
  moveBall(layout, 2, 4);
  moveBall(layout, 3, 5);

  const key = () => layout.map(tube => tube.join('')).join('|');
  const visited = new Set([key()]);
  for (let step = 0; step < 24; step += 1) {
    const choices = [];
    // Ống nguồn giữ lại bóng cùng màu và ống đích đã có bóng.
    // Như vậy nước đi ngược hợp lệ, đồng thời giữ đúng hai ống trống.
    layout.forEach((source, from) => {
      if (source.length < 2 || source.at(-2) !== source.at(-1)) return;
      layout.forEach((target, to) => {
        if (from === to || target.length === 0 || target.length === capacity) return;
        moveBall(layout, from, to);
        if (!visited.has(key())) choices.push([from, to]);
        moveBall(layout, to, from);
      });
    });
    if (choices.length === 0) break;
    const [from, to] = choices[Math.floor(Math.random() * choices.length)];
    moveBall(layout, from, to);
    visited.add(key());
  }

  for (let index = layout.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [layout[index], layout[target]] = [layout[target], layout[index]];
  }
  if (previous && key() === previous.map(tube => tube.join('')).join('|')) {
    const empty = layout.findIndex(tube => tube.length === 0);
    const filled = layout.findIndex(tube => tube.length > 0);
    [layout[empty], layout[filled]] = [layout[filled], layout[empty]];
  }
  return layout;
}

function renderBoard() {
  buttons.forEach((button, index) => {
    const tube = tubes[index];
    const stack = tube.map(color => colors[color].name).reverse().join(', ');
    const count = `${tube.length}/${capacity}`;
    button.setAttribute('aria-label', tube.length ? `Ống ${index + 1}, ${count} bóng, từ trên xuống: ${stack}` : `Ống ${index + 1}, trống`);
    button.setAttribute('aria-pressed', String(selected === index));
    button.querySelector('.xep-mau-count').textContent = count;
    button.firstElementChild.replaceChildren(...tube.map(color => {
      const ball = document.createElement('span');
      ball.className = 'xep-mau-ball';
      ball.dataset.color = color;
      ball.textContent = colors[color].mark;
      return ball;
    }));
  });
}

function renderStats(won = false) {
  movesOutput.value = history.length;
  scoreOutput.value = Math.max(won ? 100 : 0, 1000 - 10 * history.length);
  bestOutput.value = Number.isFinite(best) ? best : '—';
  undo.disabled = !running || history.length === 0;
}

async function enableAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') await audio.resume();
  } catch {}
}

function beep(frequency, duration, delay = 0) {
  if (audio?.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const time = audio.currentTime + delay;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(.08, time + .01);
  gain.gain.linearRampToValueAtTime(0, time + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(time);
  oscillator.stop(time + duration);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}

function announce(message, tone = '') {
  moveStatus.textContent = message;
  moveStatus.dataset.tone = tone;
}

function fitDeck() {
  const rect = deck.getBoundingClientRect();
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
  void enableAudio();
  tubes = startingLayout.map(tube => tube.slice());
  history.length = 0;
  selected = null;
  running = true;
  deck.dataset.phase = 'playing';
  announce('Chọn một ống có bóng.');
  overlay.hidden = true;
  actions.hidden = false;
  replay.hidden = false;
  board.inert = false;
  renderBoard();
  renderStats();
  fitDeck();
  buttons[0].focus({ preventScroll: true });
}

function finishRound() {
  const focusWasInBoard = board.contains(document.activeElement);
  running = false;
  deck.dataset.phase = 'finished';
  const saved = readBest();
  best = Math.min(best, saved, history.length);
  try {
    if (best < saved) localStorage.setItem(storageKey, String(best));
  } catch {}
  renderStats(true);
  board.inert = true;
  replay.hidden = true;
  status.textContent = 'Bạn thắng!';
  summary.textContent = `${history.length} nước đi, ${scoreOutput.value} điểm.`;
  announce(`${status.textContent} ${summary.textContent}`);
  start.textContent = 'Chơi lại';
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (focusWasInBoard) start.focus({ preventScroll: true });
  beep(659, .12, .08);
  beep(880, .18, .18);
}

function selectTube(index) {
  if (!running) return;
  const target = tubes[index];

  if (selected === index) {
    selected = null;
    announce(`Đã bỏ chọn ống ${index + 1}.`);
  } else if (selected === null) {
    if (target.length) {
      selected = index;
      announce(`Đã chọn ống ${index + 1}, bóng ${colors[target.at(-1)].name}.`);
    } else {
      announce(`Ống ${index + 1} đang trống.`, 'invalid');
    }
  } else {
    const source = tubes[selected];
    if (target.length === capacity || (target.length > 0 && target.at(-1) !== source.at(-1))) {
      announce(target.length === capacity ? 'Ống đích đã đầy.' : 'Hai bóng trên cùng khác màu.', 'invalid');
      return;
    }
    const from = selected;
    moveBall(tubes, from, index);
    history.push([from, index]);
    selected = null;
    announce(`Đã chuyển bóng ${colors[target.at(-1)].name} từ ống ${from + 1} sang ống ${index + 1}.`);
    beep(523, .09);
  }

  renderBoard();
  if (tubes.every(tube => tube.every(color => color === tube[0]))) finishRound();
  else renderStats();
}

undo.addEventListener('click', () => {
  if (!running || history.length === 0) return;
  const [from, to] = history.pop();
  moveBall(tubes, to, from);
  selected = null;
  announce('Đã hoàn tác một nước đi.');
  renderBoard();
  renderStats();
  if (undo.disabled) buttons[from].focus({ preventScroll: true });
});
start.addEventListener('click', startRound);
replay.addEventListener('click', startRound);
shuffle.addEventListener('click', () => {
  startingLayout = shuffledLayout(startingLayout);
  startRound();
  announce('Đã xáo ván mới. Chọn một ống có bóng.');
});

document.addEventListener('fullscreenchange', () => {
  if (deck.contains(document.activeElement)) requestAnimationFrame(fitDeck);
});

renderBoard();
renderStats();
