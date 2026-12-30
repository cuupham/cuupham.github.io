import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { createGameOverlay } from '../features/overlay/game-overlay.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

const QUESTION_MS = 10_000;
const MAX_LIVES = 3;
const BEST_KEY = 'tobirift:tinh-nhanh:best';

initThemeToggle();
initReveal();

const game = document.querySelector('.tinh-nhanh');
const siteHeader = document.querySelector('.site-header');
const deck = game.querySelector('.math-deck');
const board = game.querySelector('#board');
const question = document.querySelector('#question');
const answer = document.querySelector('#answer');
const scoreDisplay = document.querySelector('#score');
const correctDisplay = document.querySelector('#correct');
const livesDisplay = document.querySelector('#lives');
const bestDisplay = document.querySelector('#best');
const timer = document.querySelector('#timer');
const timerBar = document.querySelector('#timer-bar');
const timerPanel = timer.parentElement;
const feedback = document.querySelector('#feedback');
const restart = document.querySelector('#restart');
const overlay = createGameOverlay({
  overlay: document.querySelector('#game-overlay'),
  title: document.querySelector('#game-status'),
  sub: document.querySelector('#game-summary'),
  action: restart,
});

let round;
let deadline = 0;
let timerId;
let audio;
let best = 0;
try {
  const saved = Number(readStorageText(BEST_KEY));
  if (Number.isSafeInteger(saved) && saved >= 0) best = saved;
} catch {
  // Kỷ lục vẫn được giữ trong phiên chơi.
}
bestDisplay.value = best;

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function makeQuestion(correct, index) {
  const operators = correct < 4 ? ['+', '−'] : ['+', '×', '−'];
  const operator = operators[index % operators.length];

  if (operator === '×') {
    const left = randomInt(2, Math.min(39, correct + 3));
    const right = randomInt(2, Math.min(19, Math.floor(correct / 2) + 3));
    return { text: `${left} × ${right}`, solution: left * right };
  }

  const max = correct < 4 ? 9 : Math.min(99, 9 + (correct - 3) * 5);
  const left = randomInt(1, max);
  if (operator === '−') {
    const right = randomInt(1, left);
    return { text: `${left} − ${right}`, solution: left - right };
  }

  const right = randomInt(1, max);
  return { text: `${left} + ${right}`, solution: left + right };
}

async function enableAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;

  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') await audio.resume();
  } catch {
    // Ván chơi vẫn chạy nếu trình duyệt chặn âm thanh.
  }
}

function beep(frequency, duration) {
  if (audio?.state !== 'running') return;

  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const now = audio.currentTime;
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(.08, now + .01);
  volume.gain.linearRampToValueAtTime(0, now + duration);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
  oscillator.onended = () => {
    oscillator.disconnect();
    volume.disconnect();
  };
}

function renderStats() {
  scoreDisplay.value = round.score;
  correctDisplay.value = round.correct;
  livesDisplay.value = round.lives;
  bestDisplay.value = best;
}

function renderTimer(remaining) {
  const seconds = remaining / 1_000;
  const label = `${Math.ceil(seconds)} giây`;
  if (timer.textContent !== label) timer.textContent = label;
  timerBar.value = seconds;
  timerPanel.toggleAttribute('data-urgent', seconds <= 3);
}

function showQuestion() {
  const next = makeQuestion(round.correct, round.index);
  round.index++;
  round.solution = next.solution;
  question.textContent = next.text;
  answer.value = '';
  deadline = performance.now() + QUESTION_MS;
  renderTimer(QUESTION_MS);
}

function fitPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge, Math.max(0, bottom - innerHeight)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function startRound() {
  if (deadline) return;

  void enableAudio();
  round = { score: 0, correct: 0, lives: MAX_LIVES, index: 0 };
  feedback.textContent = '';
  renderStats();
  board.inert = false;
  overlay.hide();
  answer.focus({ preventScroll: true });
  fitPlayDeck();
  showQuestion();
  timerId = setInterval(() => {
    const remaining = Math.max(0, deadline - performance.now());
    renderTimer(remaining);
    if (remaining === 0) settleAnswer(null, 0);
  }, 50);
}

// Capture ownership before the final overlay can make the board inert.
function settleAnswer(selected, remaining, restoreFocus = board.contains(document.activeElement)) {
  let message;
  if (selected === round.solution) {
    const points = 10 + Math.round(remaining / QUESTION_MS * 5);
    round.score += points;
    round.correct++;
    message = `Chính xác! +${points} điểm.`;
    beep(660, .13);
    if (round.score > best) {
      best = round.score;
      try {
        writeStorageText(BEST_KEY, String(best));
      } catch {}
    }
  } else {
    round.lives--;
    const timedOut = selected === null;
    message = `${timedOut ? 'Hết giờ!' : 'Chưa đúng.'} Đáp án là ${round.solution}.`;
    beep(timedOut ? 130 : 220, .22);
  }

  renderStats();
  if (round.lives === 0) {
    clearInterval(timerId);
    deadline = 0;
    board.inert = true;
    overlay.show(
      `Hết mạng. ${message}`,
      `${round.score} điểm · ${round.correct} câu đúng · Kỷ lục ${best} điểm`,
      'Chơi lại', null, { focus: false },
    );
    if (restoreFocus) {
      restart.focus({ preventScroll: true });
      fitPlayDeck();
    }
    return;
  }

  feedback.textContent = message;
  showQuestion();
  if (restoreFocus) answer.focus({ preventScroll: true });
}

function editAnswer(digit) {
  answer.focus({ preventScroll: true });
  const start = answer.selectionStart;
  const end = answer.selectionEnd;
  if (digit === '') {
    const from = start === end ? Math.max(0, start - 1) : start;
    answer.setRangeText('', from, end, 'end');
  } else if (answer.value.length - (end - start) < answer.maxLength) {
    answer.setRangeText(digit, start, end, 'end');
  }
}

restart.addEventListener('click', startRound);
document.addEventListener('fullscreenchange', () => {
  if (round) requestAnimationFrame(fitPlayDeck);
});

answer.addEventListener('input', () => {
  const digits = answer.value.replace(/[^0-9]/g, '');
  if (answer.value !== digits) answer.value = digits;
});

board.addEventListener('submit', event => {
  event.preventDefault();
  if (!deadline) return;

  const remaining = Math.max(0, deadline - performance.now());
  if (remaining === 0) settleAnswer(null, 0, true);
  else if (answer.value !== '') settleAnswer(Number(answer.value), remaining, true);
});

document.querySelector('#number-pad').addEventListener('click', event => {
  const { digit } = event.target.dataset;
  if (digit !== undefined) editAnswer(digit);
  else if (event.target.id === 'erase') editAnswer('');
});

document.addEventListener('keydown', event => {
  if (!deadline || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;

  if (event.target === answer) {
    if (event.key === 'Enter' && event.repeat) event.preventDefault();
    return;
  }

  if (event.target !== document.body && !board.contains(event.target)) return;

  if (/^[0-9]$/.test(event.key) || event.key === 'Backspace') {
    event.preventDefault();
    editAnswer(event.key === 'Backspace' ? '' : event.key);
  } else if (event.key === 'Enter' && event.target === document.body && !event.repeat) {
    event.preventDefault();
    board.requestSubmit();
  }
});
