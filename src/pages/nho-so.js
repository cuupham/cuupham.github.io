import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const BEST_KEY = 'tobirift:nho-so:best';
const FIRST_LENGTH = 3;

const game = document.querySelector('.game');
const roundOutput = game.querySelector('#round');
const scoreOutput = game.querySelector('#score');
const bestOutput = game.querySelector('#best');
const turnStatus = game.querySelector('#turn-status');
const digits = game.querySelector('#digits');
const progress = game.querySelector('#progress');
const keypad = game.querySelector('.nho-so-keypad');
const overlay = game.querySelector('#game-overlay');
const gameStatus = game.querySelector('#game-status');
const result = game.querySelector('#game-result');
const startButton = game.querySelector('#start');

let phase = 'idle';
let sequence = [];
let inputPosition = 0;
let score = 0;
let best = 0;
let audioContext;
let audioReady;

try {
  const savedBest = Number(localStorage.getItem(BEST_KEY));
  if (Number.isSafeInteger(savedBest) && savedBest > 0) best = savedBest;
} catch {
  // Kỷ lục vẫn dùng được trong phiên chơi.
}
bestOutput.value = best;

async function enableAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state !== 'running') await audioContext.resume();
  } catch {
    // Trò chơi vẫn tiếp tục khi âm thanh không khả dụng.
  }
}

function playTone(frequency, duration) {
  if (audioContext?.state !== 'running') return;
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  const start = audioContext.currentTime;
  const end = start + duration;
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(.1, start + .01);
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

function updateInputProgress() {
  progress.textContent = `Đã nhập ${inputPosition} / ${sequence.length} chữ số`;
}

function watchRound() {
  phase = 'watch';
  inputPosition = 0;
  sequence = Array.from({ length: FIRST_LENGTH + score }, () => String(Math.floor(Math.random() * 10)));
  roundOutput.value = score + 1;
  turnStatus.textContent = 'Ghi nhớ dãy số';
  digits.textContent = sequence.join(' ');
  const shownSequence = sequence;
  audioReady.then(() => {
    if (phase === 'watch' && sequence === shownSequence) playTone(523, .15);
  });

  const deadline = performance.now() + Math.max(2, sequence.length) * 1000;
  function tick() {
    const remaining = deadline - performance.now();
    if (remaining > 0) {
      const seconds = Math.ceil(remaining / 1000);
      progress.textContent = `Còn ${seconds} giây`;
      setTimeout(tick, remaining - (seconds - 1) * 1000);
      return;
    }

    digits.textContent = '';
    phase = 'input';
    turnStatus.textContent = 'Nhập lại dãy số';
    updateInputProgress();
    keypad.disabled = false;
  }
  tick();
}

function chooseDigit(digit) {
  if (phase !== 'input') return;
  if (digit !== sequence[inputPosition]) {
    phase = 'ended';
    playTone(185, .25);
    keypad.disabled = true;
    turnStatus.textContent = '';
    progress.textContent = '';
    gameStatus.textContent = 'Sai chữ số rồi!';
    result.textContent = `Điểm ${score} · Kỷ lục ${best}`;
    startButton.textContent = 'Chơi lại';
    overlay.hidden = false;
    startButton.focus({ preventScroll: true });
    return;
  }

  playTone(660, .09);
  inputPosition += 1;
  updateInputProgress();
  if (inputPosition < sequence.length) return;

  phase = 'between';
  keypad.disabled = true;
  game.focus({ preventScroll: true });
  score += 1;
  scoreOutput.value = score;
  if (score > best) {
    best = score;
    bestOutput.value = best;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Kỷ lục vẫn hiển thị trong phiên chơi.
    }
  }
  turnStatus.textContent = `Hoàn thành vòng ${score}!`;
  progress.textContent = '';
  setTimeout(watchRound, 500);
}

startButton.addEventListener('click', () => {
  audioReady = enableAudio();
  score = 0;
  scoreOutput.value = score;
  overlay.hidden = true;
  game.focus({ preventScroll: true });
  watchRound();
});

for (const button of keypad.querySelectorAll('button')) {
  button.addEventListener('click', () => chooseDigit(button.dataset.digit));
}

game.addEventListener('keydown', event => {
  if (phase !== 'input' || !/^[0-9]$/.test(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  if (!event.repeat) chooseDigit(event.key);
});
