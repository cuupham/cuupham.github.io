import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const BEST_KEY = 'tobirift:nho-so:best';
const FIRST_LENGTH = 3;

const game = document.querySelector('[data-game-id="nho-so"]');
const siteHeader = document.querySelector('.site-header');
const deck = game.querySelector('.number-deck');
const roundOutput = game.querySelector('#round');
const scoreOutput = game.querySelector('#score');
const bestOutput = game.querySelector('#best');
const turnStatus = game.querySelector('#turn-status');
const digits = game.querySelector('#digits');
const progress = game.querySelector('#progress');
const keypad = game.querySelector('.nho-so-keypad');
const digitButtons = Array.from(keypad.querySelectorAll('button[data-digit]'));
const toolbarReplay = deck.querySelector('button[data-game-restart="start"]');
const overlay = game.querySelector('#game-overlay');
const gameStatus = game.querySelector('#game-status');
const result = game.querySelector('#game-result');
const startButton = game.querySelector('#start');

let phase = 'idle';
let sequence = [];
let inputPosition = 0;
let score = 0;
let best = readGameScore(BEST_KEY);
let audioContext;
let audioReady;

bestOutput.value = best;

async function enableAudio() {
  const AudioContext = getAudioContextConstructor();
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

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function watchRound() {
  phase = 'watch';
  inputPosition = 0;
  sequence = Array.from({ length: FIRST_LENGTH + score }, () => String(Math.floor(Math.random() * 10)));
  roundOutput.value = score + 1;
  turnStatus.textContent = 'Ghi nhớ dãy số';
  digits.style.setProperty('--nho-so-count', sequence.length);
  digits.textContent = sequence.join(' ');
  showPlayDeck();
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
    showPlayDeck();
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
  writeGameRecord(BEST_KEY, score);
  best = Math.max(best, score, readGameScore(BEST_KEY));
  bestOutput.value = best;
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

document.addEventListener('fullscreenchange', () => {
  if (phase !== 'idle') requestAnimationFrame(showPlayDeck);
});

for (const button of digitButtons) {
  button.addEventListener('click', () => chooseDigit(button.dataset.digit));
}

game.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  // A held Enter would click again even after focus moves to the replay button.
  if (event.key === 'Enter' && event.repeat) {
    if (event.target === startButton || event.target === toolbarReplay || digitButtons.includes(event.target)) {
      event.preventDefault();
    }
    return;
  }
  if (phase !== 'input' || !/^[0-9]$/.test(event.key)) return;
  event.preventDefault();
  if (!event.repeat) chooseDigit(event.key);
});
