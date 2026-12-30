import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { shuffle } from '../features/shared/shuffle.js';
import { createGameObjectImage, GAME_OBJECTS } from '../features/shared/game-object-art.js?v=5becb861fd74';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:dem-nhanh:best';
const QUESTION_COUNT = 10;
const CELL_COUNT = 16;
const QUESTION_MS = 10_000;
const FEEDBACK_MS = 850;
// Recognizable silhouettes stay countable even if the shared SVG files cannot load.
const FALLBACK_ART = {
  apple: ['#ff9a90', 'M31 24C24 16 8 18 8 32c0 10 7 24 15 24 4 0 5-3 9-3s6 3 10 3c8 0 14-14 14-24 0-14-16-16-23-8V15h-4l2 9ZM34 18c0-8 6-13 16-12-1 8-7 13-16 12Z'],
  star: ['#ffdc7c', 'm32 4 8 17 19 3-14 13 3 19-16-9-17 9 4-19L5 24l19-3Z'],
  flower: ['#ffaac8', 'M30 35C11 41 7 28 17 23 6 12 18 4 25 14c1-14 15-14 16 0 9-10 20 0 10 10 12 6 4 20-15 11v10c6-6 14-7 19-4-4 8-11 12-19 11v7h-6V35Zm8-11a6 6 0 1 0-12 0 6 6 0 1 0 12 0Z'],
  butterfly: ['#bfb0ff', 'M31 30 24 16l2-2 6 11 6-11 2 2-7 14C46 9 59 8 59 20c0 9-7 15-15 17 11 3 9 16 1 16-5 0-8-4-11-12l-2 12-2-12c-3 8-6 12-11 12-8 0-10-13 1-16C12 35 5 29 5 20 5 8 18 9 31 30Z'],
  strawberry: ['#ff91ae', 'M28 13c-1-6 2-10 6-12l3 3c-3 3-4 6-4 9 5-4 12-4 18 1l-9 4c8 1 13 5 13 13 0 12-17 28-23 28S9 43 9 31c0-8 5-12 13-13l-9-4c5-4 10-5 15-1Zm6 13a2 2 0 1 0-4 0 2 2 0 1 0 4 0Zm-11 8a2 2 0 1 0-4 0 2 2 0 1 0 4 0Zm22 0a2 2 0 1 0-4 0 2 2 0 1 0 4 0Zm-11 9a2 2 0 1 0-4 0 2 2 0 1 0 4 0Z'],
};
const OBJECTS = Object.entries(FALLBACK_ART).map(([id, fallback]) => ({ ...GAME_OBJECTS[id], fallback }));
const SVG_NS = 'http://www.w3.org/2000/svg';
const preparedArt = new Map();

const game = document.querySelector('[data-game-id="dem-nhanh"]');
const siteHeader = document.querySelector('.site-header');
const deck = game.querySelector('.count-deck');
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
void prepareObjectArt(OBJECTS[0]);

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function unlockAudio() {
  const AudioContext = getAudioContextConstructor();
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

function createFallbackObject({ name, fallback: [color, outline] }) {
  const icon = document.createElementNS(SVG_NS, 'svg');
  icon.classList.add('dem-nhanh-object-fallback');
  icon.setAttribute('viewBox', '0 0 64 64');
  icon.setAttribute('role', 'img');
  icon.setAttribute('aria-label', name);
  icon.style.setProperty('--dem-nhanh-fallback-color', color);

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-rule', 'evenodd');
  path.setAttribute('d', outline);
  icon.append(path);
  return icon;
}

async function prepareObjectArt({ src, name }) {
  if (preparedArt.has(src)) return;
  preparedArt.set(src, null);

  async function decodedImage() {
    const image = createGameObjectImage(name);
    image.src = src;
    await image.decode();
    return image;
  }

  try {
    // Probe each source once before preparing its other detached nodes. A
    // broken or unavailable source keeps its fallback without more decodes.
    const first = await decodedImage();
    const rest = await Promise.all(Array.from({ length: CELL_COUNT - 1 }, decodedImage));
    preparedArt.set(src, [first, ...rest]);
  } catch {
    // Leave the whole source unavailable for this page; no live DOM to update.
  }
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

function showQuestion(refit = board.contains(document.activeElement)) {
  const count = round.counts[round.index];
  const art = OBJECTS[round.index % OBJECTS.length];
  const distractors = shuffle([-2, -1, 1, 2, 3]).slice(0, 3);
  round.answers = shuffle([count, ...distractors.map(offset => count + offset)]);
  question.textContent = `Có bao nhiêu ${art.name}?`;

  const cells = shuffle(Array.from({ length: CELL_COUNT }, (_, index) => index)).slice(0, count);
  // Take one complete snapshot. Decode completion can only affect a later
  // question, never the stimuli the player is already counting.
  const images = preparedArt.get(art.src);
  const stimuli = cells.sort((a, b) => a - b).map((cell, index) => {
    const stimulus = images ? images[index] : createFallbackObject(art);
    stimulus.style.gridArea = `${Math.floor(cell / 4) + 1} / ${cell % 4 + 1}`;
    return stimulus;
  });
  objects.replaceChildren(...stimuli);

  for (const [index, button] of buttons.entries()) {
    button.lastElementChild.textContent = round.answers[index];
    button.removeAttribute('aria-disabled');
    delete button.dataset.result;
  }

  updateHud();
  status.textContent = `Đang chơi. Câu ${round.index + 1}/${QUESTION_COUNT}.`;
  if (refit) showPlayDeck();
  round.deadline = performance.now() + QUESTION_MS;
  tick();
  if (round.index + 1 < QUESTION_COUNT) {
    void prepareObjectArt(OBJECTS[(round.index + 1) % OBJECTS.length]);
  }
}

function startRound() {
  if (playArea.dataset.phase === 'playing') return;
  unlockAudio();
  best = Math.max(best, loadBest());
  round = {
    counts: shuffle(Array.from({ length: CELL_COUNT - 2 }, (_, index) => index + 3)).slice(0, QUESTION_COUNT),
    index: 0,
    score: 0,
    correct: 0,
  };
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  board.inert = false;
  showQuestion(true);
  buttons[0].focus({ preventScroll: true });
}

function finishRound() {
  const restoreFocus = board.contains(document.activeElement);
  const saved = loadBest();
  best = Math.max(saved, best, round.score);
  if (best > saved) {
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
  }
  updateHud();

  playArea.dataset.phase = 'finished';
  board.inert = true;
  gameStatus.textContent = 'Hết ván!';
  summary.textContent = `Tổng điểm ${round.score}. Đúng ${round.correct}/${QUESTION_COUNT} câu. Kỷ lục ${best} điểm.`;
  status.textContent = 'Hết ván.';
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  if (restoreFocus) {
    restartButton.focus({ preventScroll: true });
    showPlayDeck();
  }
}

function settleAnswer(selected, seconds, focusTarget) {
  clearTimeout(timerId);
  round.deadline = 0;
  focusTarget?.focus({ preventScroll: true });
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

function chooseAnswer(index, focusTarget) {
  if (!round?.deadline) return;
  const remaining = round.deadline - performance.now();
  if (remaining <= 0) {
    settleAnswer(null, 0);
    return;
  }
  settleAnswer(index, Math.ceil(remaining / 1_000), focusTarget);
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
document.addEventListener('fullscreenchange', () => {
  if (round) requestAnimationFrame(showPlayDeck);
});
buttons.forEach((button, index) => button.addEventListener('click', event => {
  // A native click or tap may not focus its button (e.g. Safari).
  chooseAnswer(index, event.isTrusted ? button : undefined);
}));

board.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target !== document.activeElement || !round?.deadline || !/^[1-4]$/.test(event.key)) return;
  event.preventDefault();
  chooseAnswer(Number(event.key) - 1);
});
