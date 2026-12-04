import { readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const BEST_ROUND_KEY = 'tobirift:simon:best-round';
const tones = [392, 330, 262, 523];
const keys = new Map([
  ['1', 0], ['ArrowUp', 0],
  ['2', 1], ['ArrowRight', 1],
  ['3', 2], ['ArrowLeft', 2],
  ['4', 3], ['ArrowDown', 3],
]);

const game = document.querySelector('.game');
const board = game.querySelector('.simon-board');
const pads = [...board.querySelectorAll('.simon-pad')];
const roundOutput = game.querySelector('#round');
const bestOutput = game.querySelector('#best-round');
const overlay = game.querySelector('#game-overlay');
const gameStatus = game.querySelector('#game-status');
const turnStatus = game.querySelector('#turn-status');
const startButton = game.querySelector('#start');

let sequence = [];
let inputPosition = 0;
let acceptingInput = false;
let bestRound = 0;
let audioContext;
const flashTimers = [];

try {
  const savedRound = Number(localStorage.getItem(BEST_ROUND_KEY));
  if (Number.isSafeInteger(savedRound) && savedRound > 0) bestRound = savedRound;
} catch {
  // Vẫn lưu kỷ lục trong phiên chơi nếu bộ nhớ cục bộ bị chặn.
}
bestOutput.value = bestRound;

const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

function enableAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
  } catch {
    // Các ô vẫn sáng nếu trình duyệt không phát được âm thanh.
  }
}

function playTone(index, milliseconds) {
  if (audioContext?.state !== 'running') return;
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  const start = audioContext.currentTime;
  const end = start + milliseconds / 1000;
  oscillator.frequency.value = tones[index];
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(.12, start + .02);
  volume.gain.linearRampToValueAtTime(.12, end - .04);
  volume.gain.linearRampToValueAtTime(0, end);
  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(end);
  oscillator.onended = () => {
    oscillator.disconnect();
    volume.disconnect();
  };
}

function flashPad(index, duration) {
  clearTimeout(flashTimers[index]);
  pads[index].classList.add('is-lit');
  playTone(index, duration);
  flashTimers[index] = setTimeout(() => pads[index].classList.remove('is-lit'), duration);
}

function setInputEnabled(enabled) {
  acceptingInput = enabled;
  pads.forEach(pad => pad.setAttribute('aria-disabled', String(!enabled)));
}

async function nextRound() {
  sequence.push(Math.floor(Math.random() * pads.length));
  inputPosition = 0;
  roundOutput.value = sequence.length;
  turnStatus.textContent = 'Quan sát dãy màu…';
  const duration = Math.max(200, 440 - (sequence.length - 1) * 15);

  await wait(550);
  for (const index of sequence) {
    flashPad(index, duration);
    await wait(duration + 150);
  }

  turnStatus.textContent = 'Đến lượt bạn lặp lại dãy màu.';
  setInputEnabled(true);
}

async function choosePad(index) {
  if (!acceptingInput) return;
  flashPad(index, 140);

  if (index !== sequence[inputPosition]) {
    setInputEnabled(false);
    await wait(180);
    board.inert = true;
    turnStatus.textContent = '';
    gameStatus.textContent = `Sai thứ tự rồi! Bạn đã hoàn thành ${sequence.length - 1} vòng.`;
    startButton.textContent = 'Chơi lại';
    overlay.hidden = false;
    startButton.focus();
    return;
  }

  inputPosition += 1;
  if (inputPosition < sequence.length) return;

  setInputEnabled(false);
  // Đọc lại kỷ lục đã lưu trước khi so sánh: một tab cũ mở từ trước không
  // được ghi đè kỷ lục tốt hơn mà tab khác đã lưu sau đó (L2-P1-12, cùng
  // lớp lỗi với L2-P1-9). writeGameRecord chỉ ghi khi giá trị mới lớn hơn
  // hẳn giá trị đang lưu; sau đó đồng bộ hiển thị từ bộ nhớ đã lưu.
  writeGameRecord(BEST_ROUND_KEY, sequence.length);
  bestRound = Math.max(bestRound, readGameScore(BEST_ROUND_KEY));
  bestOutput.value = bestRound;
  turnStatus.textContent = `Đã hoàn thành vòng ${sequence.length}!`;
  await wait(400);
  nextRound();
}

startButton.addEventListener('click', () => {
  enableAudio();
  sequence = [];
  overlay.hidden = true;
  board.inert = false;
  game.focus();
  nextRound();
});

pads.forEach((pad, index) => {
  pad.addEventListener('click', () => choosePad(index));
});

game.addEventListener('keydown', event => {
  const index = keys.get(event.key);
  if (overlay.hidden && index !== undefined && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    if (!event.repeat) choosePad(index);
  }
});
