import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { shuffle } from '../features/shared/shuffle.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:dem-nhanh:best';
const QUESTION_COUNT = 10;
const QUESTION_MS = 10_000;
const FEEDBACK_MS = 850;
const OBJECTS = [
  { symbol: '🍎', name: 'quả táo' },
  { symbol: '⭐', name: 'ngôi sao' },
  { symbol: '🌸', name: 'bông hoa' },
  { symbol: '🦋', name: 'con bướm' },
  { symbol: '🍓', name: 'quả dâu' },
];

const playArea = document.querySelector('#play-area');
const board = document.querySelector('#board');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const questionNumber = document.querySelector('#question-number');
const correctOutput = document.querySelector('#correct');
const bestOutput = document.querySelector('#best');
const question = document.querySelector('#question');
const objects = document.querySelector('#objects');
const timerOutput = document.querySelector('#timer');
const timerBar = document.querySelector('#timer-bar');
const buttons = [...document.querySelectorAll('#answers button')];
const status = document.querySelector('#round-status');

let round;
let timerId;
let audio;
let best = loadBest();
bestOutput.value = best;

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function unlockAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

function beep(from, to, duration) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
  const end = start + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.setValueAtTime(.065, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function updateHud() {
  scoreOutput.value = round.score;
  questionNumber.value = `${round.index + 1}/${QUESTION_COUNT}`;
  correctOutput.value = round.correct;
  bestOutput.value = best;
}

function renderTimer(seconds) {
  timerOutput.textContent = `${seconds} giây`;
  timerBar.value = seconds;
  timerOutput.toggleAttribute('data-urgent', seconds <= 3);
}

function showQuestion() {
  const count = round.counts[round.index];
  const { symbol, name } = OBJECTS[round.index % OBJECTS.length];
  const distractors = shuffle([-2, -1, 1, 2, 3]).slice(0, 3);
  round.answers = shuffle([count, ...distractors.map(offset => count + offset)]);
  question.textContent = `Có bao nhiêu ${name}?`;

  const cells = shuffle(Array.from({ length: 16 }, (_, index) => index)).slice(0, count);
  objects.replaceChildren(...cells.sort((a, b) => a - b).map(cell => {
    const object = document.createElement('span');
    object.textContent = symbol;
    object.setAttribute('role', 'img');
    object.setAttribute('aria-label', name);
    object.style.gridArea = `${Math.floor(cell / 4) + 1} / ${cell % 4 + 1}`;
    return object;
  }));

  for (const [index, button] of buttons.entries()) {
    button.lastElementChild.textContent = round.answers[index];
    button.removeAttribute('aria-disabled');
    delete button.dataset.result;
  }

  updateHud();
  status.textContent = `Đang chơi. Câu ${round.index + 1}/${QUESTION_COUNT}.`;
  round.deadline = performance.now() + QUESTION_MS;
  tick();
}

function startRound() {
  if (playArea.dataset.phase === 'playing') return;
  unlockAudio();
  best = Math.max(best, loadBest());
  round = {
    counts: shuffle(Array.from({ length: 14 }, (_, index) => index + 3)).slice(0, QUESTION_COUNT),
    index: 0,
    score: 0,
    correct: 0,
  };
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  board.inert = false;
  showQuestion();
  buttons[0].focus({ preventScroll: true });
}

function finishRound() {
  const saved = loadBest();
  best = Math.max(saved, best, round.score);
  if (best > saved) {
    try {
      localStorage.setItem(STORAGE_KEY, String(best));
    } catch {}
  }
  updateHud();

  playArea.dataset.phase = 'finished';
  board.inert = true;
  gameStatus.textContent = 'Hết ván!';
  summary.textContent = `Tổng điểm ${round.score}. Đúng ${round.correct}/${QUESTION_COUNT} câu. Kỷ lục ${best} điểm.`;
  status.textContent = `Hết ván. ${summary.textContent}`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  restartButton.focus({ preventScroll: true });
}

function settleAnswer(selected, seconds) {
  clearTimeout(timerId);
  round.deadline = 0;
  renderTimer(seconds);

  const count = round.counts[round.index];
  const correctIndex = round.answers.indexOf(count);
  for (const button of buttons) button.setAttribute('aria-disabled', 'true');
  buttons[correctIndex].dataset.result = 'correct';

  if (selected === correctIndex) {
    const points = 10 + seconds;
    round.score += points;
    round.correct += 1;
    status.textContent = `Chính xác! +${points} điểm.`;
    beep(480, 760, .13);
  } else if (selected === null) {
    status.textContent = `Hết giờ! Đáp án đúng là ${count}.`;
    beep(280, 100, .28);
  } else {
    buttons[selected].dataset.result = 'wrong';
    status.textContent = `Chưa đúng. Đáp án đúng là ${count}.`;
    beep(240, 165, .16);
  }

  updateHud();
  setTimeout(() => {
    if (round.index + 1 === QUESTION_COUNT) {
      finishRound();
    } else {
      round.index += 1;
      showQuestion();
    }
  }, FEEDBACK_MS);
}

function tick() {
  const remaining = round.deadline - performance.now();
  if (remaining <= 0) {
    settleAnswer(null, 0);
    return;
  }

  const seconds = Math.ceil(remaining / 1_000);
  renderTimer(seconds);
  timerId = setTimeout(tick, remaining - (seconds - 1) * 1_000);
}

function chooseAnswer(index) {
  if (!round?.deadline) return;
  const remaining = round.deadline - performance.now();
  if (remaining <= 0) {
    settleAnswer(null, 0);
    return;
  }
  settleAnswer(index, Math.ceil(remaining / 1_000));
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
buttons.forEach((button, index) => button.addEventListener('click', () => chooseAnswer(index)));

document.addEventListener('keydown', event => {
  if (!round?.deadline || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (!/^[1-4]$/.test(event.key)) return;
  event.preventDefault();
  chooseAnswer(Number(event.key) - 1);
});
