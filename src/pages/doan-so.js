import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readGameRecord, writeGameRecord } from '../features/shared/game-common.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const MIN_NUMBER = 1;
const MAX_NUMBER = 100;
const TOTAL_GUESSES = 7;
const STORAGE_KEY = 'tobirift:doan-so:best';

const form = document.querySelector('#guess-form');
const input = document.querySelector('#guess');
const result = document.querySelector('#round-result');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const startButton = document.querySelector('#start');
const history = document.querySelector('#guess-history');
const emptyHistory = document.querySelector('#empty-history');
const range = document.querySelector('#possible-range');
const rangeFill = document.querySelector('#range-fill');
const scoreOutput = document.querySelector('#score');
const guessesLeftOutput = document.querySelector('#guesses-left');
const winsOutput = document.querySelector('#wins');
const bestOutput = document.querySelector('#best-score');

let record = loadRecord();
let secret = null;
let low = MIN_NUMBER;
let high = MAX_NUMBER;
const acceptedGuesses = new Set();
let score = 0;
let audio;

function loadRecord() {
  const saved = readGameRecord(STORAGE_KEY);
  if (Number.isSafeInteger(saved?.wins) && saved.wins > 0 &&
      Number.isInteger(saved.fewestGuesses) && saved.fewestGuesses >= 1 &&
      saved.fewestGuesses <= TOTAL_GUESSES &&
      saved.bestScore === (TOTAL_GUESSES + 1 - saved.fewestGuesses) * 10) {
    return saved;
  }
  return { wins: 0, bestScore: 0, fewestGuesses: TOTAL_GUESSES + 1 };
}

function saveWin() {
  const saved = loadRecord();
  record = {
    wins: Math.max(record.wins, saved.wins) + 1,
    bestScore: Math.max(record.bestScore, saved.bestScore, score),
    fewestGuesses: Math.min(record.fewestGuesses, saved.fewestGuesses, acceptedGuesses.size),
  };
  writeGameRecord(STORAGE_KEY, record);
}

function renderHud() {
  scoreOutput.value = score;
  guessesLeftOutput.value = TOTAL_GUESSES - acceptedGuesses.size;
  winsOutput.value = record.wins;
  const fewest = record.wins ? record.fewestGuesses : '—';
  bestOutput.value = `${record.bestScore} điểm · ${fewest} lượt`;
}

function rangeLabel() {
  return low === high ? String(low) : `${low}–${high}`;
}

function rangePrompt() {
  return low === high ? `Chỉ còn số ${low}.` : `Chọn số từ ${rangeLabel()}.`;
}

function renderRange() {
  range.textContent = rangeLabel();
  const rangeSize = MAX_NUMBER - MIN_NUMBER + 1;
  rangeFill.style.insetInlineStart = `${(low - MIN_NUMBER) / rangeSize * 100}%`;
  rangeFill.style.width = `${(high - low + 1) / rangeSize * 100}%`;
}

function beep(frequency, delay = 0) {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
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
  } catch {}
}

function startGame() {
  // Bỏ qua số của ván trước để mỗi lần chơi lại có một số khác.
  const choices = MAX_NUMBER - MIN_NUMBER + (secret === null ? 1 : 0);
  let next = MIN_NUMBER + Math.floor(Math.random() * choices);
  if (secret !== null && next >= secret) next += 1;
  secret = next;
  low = MIN_NUMBER;
  high = MAX_NUMBER;
  acceptedGuesses.clear();
  score = 0;
  const saved = loadRecord();
  if (saved.wins > record.wins) record = saved;
  renderHud();
  renderRange();
  history.replaceChildren();
  emptyHistory.hidden = false;
  form.reset();
  input.removeAttribute('aria-invalid');
  result.textContent = `Hãy đoán một số từ ${MIN_NUMBER} đến ${MAX_NUMBER}.`;
  overlay.hidden = true;
  form.inert = false;
  input.focus({ preventScroll: true });
}

function endGame(won) {
  form.inert = true;
  status.textContent = won ? 'Bạn thắng!' : 'Bạn thua!';
  summary.textContent = won
    ? `Bạn đoán đúng số ${secret} sau ${acceptedGuesses.size} lượt và ghi được ${score} điểm.`
    : `Bạn đã hết ${TOTAL_GUESSES} lượt. Số bí mật là ${secret}.`;
  startButton.textContent = 'Chơi lại';
  overlay.hidden = false;
  startButton.focus({ preventScroll: true });
  beep(won ? 660 : 310, 0.1);
  beep(won ? 880 : 190, 0.2);
}

function rejectGuess(message) {
  input.setAttribute('aria-invalid', 'true');
  result.textContent = message;
  input.focus({ preventScroll: true });
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (form.inert) return;

  const guess = input.valueAsNumber;
  if (!Number.isInteger(guess) || guess < MIN_NUMBER || guess > MAX_NUMBER) {
    rejectGuess(`Hãy nhập một số nguyên từ ${MIN_NUMBER} đến ${MAX_NUMBER}.`);
    return;
  }

  if (guess < low || guess > high) {
    const reason = acceptedGuesses.has(guess) ? `Đã đoán ${guess}.` : `Số ${guess} đã bị loại.`;
    rejectGuess(`${reason} ${rangePrompt()} Không mất lượt.`);
    return;
  }

  acceptedGuesses.add(guess);
  const used = acceptedGuesses.size;
  const won = guess === secret;
  let hint = 'Chính xác!';
  if (won) {
    low = high = guess;
    score = (TOTAL_GUESSES + 1 - used) * 10;
    saveWin();
  } else if (guess < secret) {
    low = guess + 1;
    hint = 'Cao hơn';
  } else {
    high = guess - 1;
    hint = 'Thấp hơn';
  }

  const entry = document.createElement('li');
  entry.textContent = `${guess} · ${hint}`;
  history.append(entry);
  emptyHistory.hidden = true;
  renderHud();
  renderRange();
  beep(420);

  if (won || used === TOTAL_GUESSES) {
    endGame(won);
  } else {
    result.textContent = `Số bí mật ${hint.toLowerCase()} ${guess}. ${rangePrompt()}`;
    form.reset();
    input.removeAttribute('aria-invalid');
    input.focus({ preventScroll: true });
  }
});

input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
startButton.addEventListener('click', startGame);
renderHud();
status.textContent = 'Sẵn sàng đoán số?';
startButton.disabled = false;
