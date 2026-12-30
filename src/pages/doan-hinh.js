import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:doan-hinh:best';
const QUESTION_COUNT = 10;
const MAX_MISTAKES = 3;
const ROUND_TIME = 15000;
const FEEDBACK_TIME = 1400;
const TILE_SIZE = 52;
const TILE_COLUMNS = 4;
const TILE_COUNT = TILE_COLUMNS * 3;
const tiles = Array.from({ length: TILE_COUNT }, (_, index) => index);

// Each pair is a fill color and a canvas path in the picture's coordinate space.
const pictures = [
  ['Cái ô', [
    ['#ffda94', 'M156 41 Q160 31 164 41 V150 Q164 166 179 166 Q191 166 191 154 H200 Q200 175 179 175 Q156 175 156 151Z'],
    ['#ff947d', 'M65 109 Q74 43 160 43 Q246 43 255 109 Q232 96 208 109 Q184 96 160 109 Q136 96 112 109 Q88 96 65 109Z'],
    ['#ffb193', 'M112 109 Q121 58 160 43 Q199 58 208 109 Q184 96 160 109 Q136 96 112 109Z'],
  ]],
  ['Quả táo', [
    ['#e3af76', 'M154 75 Q153 48 177 35 L182 43 Q163 55 164 77Z'],
    ['#8cdd9d', 'M157 64 Q120 69 107 40 Q143 34 157 64Z'],
    ['#ff746c', 'M160 77 C117 52 74 74 84 119 C92 156 116 185 145 171 Q160 163 175 171 C204 185 228 156 236 119 C246 74 203 52 160 77Z'],
    ['#ffb09b', 'M98 111 Q95 86 125 83 Q109 95 106 113 Q102 121 98 111Z'],
  ]],
  ['Con cá', [
    ['#ffb366', 'M195 99 L252 65 V146 L195 118Z M138 81 L166 55 L183 83Z'],
    ['#ffda86', 'M67 107 Q116 31 213 107 Q116 183 67 107Z'],
    ['#efa261', 'M139 107 Q171 91 180 114 Q157 139 139 107Z'],
    ['#172e37', 'M109 99 A7 7 0 1 0 95 99 A7 7 0 1 0 109 99Z'],
  ]],
  ['Ngôi nhà', [
    ['#df775f', 'M192 48 H218 V96 H192Z'],
    ['#ffda99', 'M88 94 H232 V169 H88Z'],
    ['#ff927c', 'M66 99 L160 34 L254 99Z'],
    ['#a75e55', 'M146 169 V120 Q160 106 174 120 V169Z'],
    ['#65cfee', 'M102 112 H129 V139 H102Z M191 112 H218 V139 H191Z'],
    ['#f1ecda', 'M113 112 H118 V139 H113Z M202 112 H207 V139 H202Z'],
  ]],
  ['Ô tô', [
    ['#73c6ed', 'M106 105 L133 60 H197 L226 105Z'],
    ['#ff927c', 'M96 105 L125 57 Q129 51 138 51 H196 Q203 51 208 60 L233 102 L224 106 L193 65 H137 L111 105Z M155 63 H165 V106 H155Z'],
    ['#ff927c', 'M65 118 Q65 99 87 99 H232 Q254 99 254 119 V144 H65Z'],
    ['#ffda94', 'M234 113 H254 V127 H234Z M65 114 H82 V126 H65Z'],
    ['#172e37', 'M124 143 A21 21 0 1 0 82 143 A21 21 0 1 0 124 143Z M237 143 A21 21 0 1 0 195 143 A21 21 0 1 0 237 143Z'],
    ['#a7ced5', 'M112 143 A9 9 0 1 0 94 143 A9 9 0 1 0 112 143Z M225 143 A9 9 0 1 0 207 143 A9 9 0 1 0 225 143Z'],
  ]],
  ['Đồng hồ', [
    ['#66d6bf', 'M226 104 A66 66 0 1 0 94 104 A66 66 0 1 0 226 104Z'],
    ['#f9e5b6', 'M214 104 A54 54 0 1 0 106 104 A54 54 0 1 0 214 104Z'],
    ['#a86a56', 'M157 57 H163 V66 H157Z M157 142 H163 V151 H157Z M113 101 H122 V107 H113Z M198 101 H207 V107 H198Z'],
    ['#213e49', 'M155 73 Q160 68 165 73 V102 L188 120 L182 128 L155 107Z'],
  ]],
  ['Cốc nước', [
    ['#72d5d0', 'M215 68 H230 A30 30 0 0 1 230 128 H207 V117 H230 A19 19 0 0 0 230 79 H215Z'],
    ['#83e0d3', 'M76 56 H220 V106 A52 52 0 0 1 168 158 H128 A52 52 0 0 1 76 106Z'],
    ['#16525f', 'M76 56 A72 13 0 1 0 220 56 A72 13 0 1 0 76 56Z'],
    ['#c7f3df', 'M90 79 Q95 81 102 82 V108 Q102 124 113 134 Q91 127 90 105Z'],
    ['#ffda99', 'M65 159 H236 Q222 175 150 175 Q78 175 65 159Z'],
  ]],
  ['Cánh diều', [
    ['#ffda94', 'M159 128 L173 130 Q162 146 181 151 Q203 162 191 179 H183 Q194 166 177 158 Q155 148 159 128Z'],
    ['#ff927c', 'M160 32 L227 77 L160 139 L93 77Z'],
    ['#ffd489', 'M160 32 L160 77 H93Z M160 77 H227 L160 139Z'],
    ['#ffe6b5', 'M202 156 L210 166 L199 168 L194 177 L186 168 L190 161Z'],
  ]],
  ['Cây xương rồng', [
    ['#76dba3', 'M145 131 V53 A17 17 0 0 1 179 53 V105 H188 Q198 105 198 95 V78 A11 11 0 0 1 220 78 V100 Q220 126 193 126 H179 V144 H145 V117 H129 Q105 117 105 94 V79 A11 11 0 0 1 127 79 V89 Q127 98 136 98 H145Z'],
    ['#45b893', 'M160 47 H165 V139 H160Z M152 67 H157 V77 H152Z M167 89 H172 V99 H167Z'],
    ['#ec8d72', 'M108 137 H211 L198 174 H121Z'],
    ['#ffba8d', 'M101 132 H218 V146 H101Z'],
  ]],
  ['Đèn bàn', [
    ['#6fccdb', 'M149 95 H167 V159 H149Z M111 171 Q111 154 128 154 H188 Q205 154 205 171Z'],
    ['#f5c56c', 'M184 99 H190 V123 H184Z M192 124 A5 5 0 1 0 182 124 A5 5 0 1 0 192 124Z'],
    ['#ffda94', 'M114 39 H202 L229 102 H87Z'],
    ['#ffae73', 'M139 39 H151 L137 102 H113Z M185 39 H202 L229 102 H204Z'],
    ['#ffe8b3', 'M87 97 H229 V102 H87Z'],
  ]],
  ['Cây kem', [
    ['#d99361', 'M115 100 H205 L166 176 Q160 183 154 176Z'],
    ['#ffd18b', 'M124 115 L128 122 L181 147 L185 140Z M138 145 L142 153 L194 119 L200 109Z'],
    ['#f99daf', 'M114 91 A46 46 0 0 1 206 91 Q218 105 203 113 Q192 118 182 110 Q170 121 160 110 Q146 121 136 110 Q120 120 111 108 Q104 99 114 91Z'],
    ['#ffe2bc', 'M133 80 L141 74 L145 80 L137 86Z M162 60 L171 64 L168 70 L159 66Z M176 92 L184 85 L188 90 L180 97Z'],
  ]],
  ['Kính mắt', [
    ['#8ce1e4', 'M82 82 H137 Q151 82 151 99 Q151 131 120 137 H106 Q74 137 72 100 Q71 87 82 82Z M183 82 H238 Q249 87 248 100 Q246 137 214 137 H200 Q169 131 169 99 Q169 82 183 82Z'],
    ['#ffb68c', 'M63 74 H138 Q153 74 158 87 H162 Q167 74 182 74 H257 V88 H250 Q246 82 238 82 H183 Q170 82 169 97 H151 Q150 82 137 82 H82 Q74 82 70 88 H63Z'],
    ['#d0f2e9', 'M88 111 L117 87 H133 L94 121Z M183 115 L218 87 H233 L191 124Z'],
  ]],
];

const game = document.querySelector('.doan-hinh-game');
const deck = game.querySelector('.doan-hinh-deck');
const siteHeader = document.querySelector('.site-header');
const board = document.querySelector('#board');
const canvas = document.querySelector('#picture');
const { ctx, width: PICTURE_WIDTH, height: PICTURE_HEIGHT } = setupHiDpiCanvas(canvas);
const scoreOutput = document.querySelector('#score');
const questionOutput = document.querySelector('#question');
const correctOutput = document.querySelector('#correct');
const bestOutput = document.querySelector('#best');
const livesOutput = document.querySelector('#lives');
const timer = document.querySelector('#timer');
const seconds = document.querySelector('#seconds');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const finishAnswer = document.querySelector('#finish-answer');
const feedback = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const answerGroup = document.querySelector('.doan-hinh-answers');
const answerButtons = [...answerGroup.querySelectorAll('button')];

let best = loadBest();
let score = 0;
let correct = 0;
let lives = MAX_MISTAKES;
let questionIndex = 0;
let questions = [];
let currentQuestion;
let answers;
let tileOrder = tiles;
let roundStart;
let frameId;
let visibleTiles;
let displayedSeconds;
let audio;

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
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

function updateHud() {
  scoreOutput.value = score;
  questionOutput.value = `${questionIndex}/${QUESTION_COUNT}`;
  correctOutput.value = correct;
  bestOutput.value = best;
  livesOutput.value = lives;
}

function openAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(from, to) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
  const end = start + .17;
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

function drawPicture(revealed) {
  visibleTiles = revealed;
  ctx.fillStyle = '#132e36';
  ctx.fillRect(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);

  const paths = currentQuestion?.[1] ?? [];
  for (const [color, path] of paths) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }

  const hiddenTiles = tileOrder.slice(revealed);
  for (const tile of hiddenTiles) {
    const x = 56 + (tile % TILE_COLUMNS) * TILE_SIZE;
    const y = 26 + Math.floor(tile / TILE_COLUMNS) * TILE_SIZE;
    ctx.fillStyle = '#274951';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = '#52767b';
    ctx.strokeRect(x + .5, y + .5, TILE_SIZE - 1, TILE_SIZE - 1);
  }
}

function updateTimer(milliseconds) {
  const remaining = Math.max(0, milliseconds) / 1000;
  timer.value = remaining;
  const wholeSeconds = Math.ceil(remaining);
  if (wholeSeconds === displayedSeconds) return;
  displayedSeconds = wholeSeconds;
  seconds.textContent = `${wholeSeconds} giây`;
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge - .25 && bottom <= window.innerHeight + .25) return;
  const options = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(options);
  else window.scrollBy(options);
}

function finish() {
  const revealResult = board.contains(document.activeElement);
  board.dataset.phase = 'ended';
  answerGroup.inert = true;
  restartButton.hidden = false;
  status.textContent = lives === 0 ? 'Đã hết lượt sai!' : 'Kết thúc ván!';
  finishAnswer.textContent = feedback.textContent;
  finishAnswer.hidden = false;
  summary.textContent = `Điểm ${score} · Đúng ${correct}/${QUESTION_COUNT} · Kỷ lục ${best}`;
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (revealResult) {
    restartButton.focus({ preventScroll: true });
    showPlayDeck();
  }
}

function resolveAnswer(choice, now) {
  if (board.dataset.phase !== 'playing') return;
  const elapsed = Math.max(0, now - roundStart);
  const timedOut = elapsed >= ROUND_TIME;
  const [label] = currentQuestion;
  const correctIndex = answers.indexOf(label);
  board.dataset.phase = 'feedback';
  cancelAnimationFrame(frameId);
  updateTimer(ROUND_TIME - elapsed);
  drawPicture(TILE_COUNT);
  answerButtons.forEach(button => button.setAttribute('aria-disabled', 'true'));
  answerButtons[correctIndex].dataset.result = 'correct';

  if (timedOut) {
    feedback.textContent = `Hết giờ! Đáp án là ${label}.`;
    beep(400, 270);
  } else if (choice === correctIndex) {
    const points = elapsed < 5000 ? 100 : elapsed < 10000 ? 60 : 30;
    score += points;
    correct += 1;
    saveBest();
    feedback.textContent = `Đúng! ${label} · +${points} điểm.`;
    beep(520, 800);
  } else {
    lives -= 1;
    answerButtons[choice].dataset.result = 'wrong';
    feedback.textContent = `Sai! Đáp án là ${label}.`;
    beep(250, 130);
  }
  updateHud();

  if (questionIndex === QUESTION_COUNT || lives === 0) finish();
  else window.setTimeout(nextQuestion, FEEDBACK_TIME);
}

function frame(now) {
  const elapsed = Math.max(0, now - roundStart);
  if (elapsed >= ROUND_TIME) {
    resolveAnswer(undefined, now);
    return;
  }
  const revealed = Math.min(TILE_COUNT, 2 + Math.floor(elapsed / 1400));
  if (revealed !== visibleTiles) drawPicture(revealed);
  updateTimer(ROUND_TIME - elapsed);
  frameId = requestAnimationFrame(frame);
}

function nextQuestion(initial = false) {
  currentQuestion = questions[questionIndex];
  questionIndex += 1;
  const [label] = currentQuestion;
  const distractors = shuffle(pictures.filter(picture => picture !== currentQuestion)).slice(0, 3);
  answers = shuffle([label, ...distractors.map(([name]) => name)]);
  // Every picture crosses the middle row, so there is a clue from the start.
  const clue = TILE_COLUMNS + (Math.random() < .5 ? 1 : 2);
  tileOrder = [clue, ...shuffle(tiles.filter(tile => tile !== clue))];
  answerButtons.forEach((button, index) => {
    button.lastElementChild.textContent = answers[index];
    delete button.dataset.result;
    button.removeAttribute('aria-disabled');
  });
  feedback.textContent = 'Chọn một đáp án.';
  board.dataset.phase = 'playing';
  updateHud();
  updateTimer(ROUND_TIME);
  drawPicture(2);
  if (initial) {
    board.focus({ preventScroll: true });
    showPlayDeck();
  }
  roundStart = performance.now();
  frameId = requestAnimationFrame(frame);
}

function start() {
  if (board.dataset.phase === 'playing' || board.dataset.phase === 'feedback') return;
  openAudio();
  best = Math.max(best, loadBest());
  score = correct = questionIndex = 0;
  lives = MAX_MISTAKES;
  questions = shuffle(pictures).slice(0, QUESTION_COUNT);
  startButton.hidden = true;
  restartButton.hidden = true;
  overlay.hidden = true;
  answerGroup.inert = false;
  nextQuestion(true);
}

startButton.addEventListener('click', start);
restartButton.addEventListener('click', start);
answerButtons.forEach((button, index) => {
  button.addEventListener('click', () => resolveAnswer(index, performance.now()));
});
board.addEventListener('keydown', event => {
  if (board.dataset.phase !== 'playing' || event.altKey || event.ctrlKey || event.metaKey ||
      event.repeat || !['1', '2', '3', '4'].includes(event.key)) return;
  event.preventDefault();
  resolveAnswer(Number(event.key) - 1, performance.now());
});

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  const changed = fullscreen !== wasFullscreen;
  wasFullscreen = fullscreen;
  if (!changed) return;
  requestAnimationFrame(() => {
    if (fullscreen || deck.contains(document.activeElement)) showPlayDeck();
  });
});

updateHud();
drawPicture(0);
