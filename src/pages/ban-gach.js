import { bestKey, readStorageText, writeStorageText } from '../features/shared/game-common.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.ban-gach');
const board = game.querySelector('#board');
const { ctx: context, width, height } = setupHiDpiCanvas(board);
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const startButton = game.querySelector('#start');
const toolbarRestart = game.querySelector('.game-toolbar > [data-game-restart="start"]');
const pauseButton = game.querySelector('#pause');
const soundToggle = game.querySelector('#sound-toggle');
const scoreOutput = game.querySelector('#score');
const bestOutput = game.querySelector('#best-score');
const livesOutput = game.querySelector('#lives');
const levelOutput = game.querySelector('#level');

const paddleWidth = 108;
const paddleY = height - 28;
const paddleSpeed = 580;
const radius = 7;
const brickWidth = 63;
const brickHeight = 19;
const rows = ['#ffc17b', '#f28bb3', '#84b7eb'];
const levelSpeeds = [300, 355, 410];
const storageKey = bestKey('ban-gach');
const background = context.createLinearGradient(0, 0, width, height);
background.addColorStop(0, '#223960');
background.addColorStop(0.75, '#102340');

const keys = new Set();
const ball = { x: 0, y: 0, vx: 0, vy: 0 };
let bricks;
let paddleX;
let level = 1;
let lives = 3;
let score = 0;
let best = readBest();
let state = 'ready';
let frameId;
let previousTime;
let soundEnabled = true;
let audio;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function readBest() {
  try {
    const value = Number(readStorageText(storageKey));
    if (Number.isSafeInteger(value) && value > 0) return value;
  } catch {}
  return 0;
}

function recordBrick() {
  score += 10;
  scoreOutput.value = score;
  if (score > best) {
    best = Math.max(score, readBest());
    bestOutput.value = best;
    try {
      writeStorageText(storageKey, String(best));
    } catch {}
  }
}

function unlockAudio() {
  if (!soundEnabled) return;
  try {
    const AudioContext = getAudioContextConstructor();
    if (!AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {}
}

function beep(frequency, duration = 0.08) {
  if (!soundEnabled || audio?.state !== 'running') return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function resetBall() {
  const angle = 0.34 * (lives % 2 ? 1 : -1);
  const speed = levelSpeeds[level - 1];
  paddleX = (width - paddleWidth) / 2;
  ball.x = width / 2;
  ball.y = paddleY - radius - 2;
  ball.vx = speed * Math.sin(angle);
  ball.vy = -speed * Math.cos(angle);
}

function prepareLevel() {
  bricks = rows.flatMap((color, row) =>
    Array.from({ length: 6 }, (_, column) => ({
      x: 31 + column * (brickWidth + 8),
      y: 38 + row * (brickHeight + 8),
      color,
    })),
  );
  levelOutput.value = level;
  resetBall();
}

function drawBlock(x, y, blockWidth, blockHeight, color) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x, y, blockWidth, blockHeight, 4);
  context.fill();
  context.fillStyle = '#ffffff40';
  context.fillRect(x + 4, y + 2, blockWidth - 8, 2);
}

function draw() {
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  for (const { x, y, color } of bricks) drawBlock(x, y, brickWidth, brickHeight, color);
  drawBlock(paddleX, paddleY, paddleWidth, 11, '#9be3ce');
  context.beginPath();
  context.arc(ball.x, ball.y, radius, 0, 2 * Math.PI);
  context.fillStyle = '#fff5dd';
  context.fill();
}

function focusPlayTarget(target) {
  target.focus({ preventScroll: true });
  // Only the stacked layout can put a focused action and the board on different screens.
  if (getComputedStyle(overlay).position !== 'static') return;
  const fullscreen = document.fullscreenElement === game;
  const viewport = window.visualViewport;
  const viewportTop = viewport?.offsetTop ?? 0;
  const headerBottom = fullscreen ? 0 : document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
  const top = Math.max(viewportTop, headerBottom);
  const bottom = viewportTop + (viewport?.height ?? innerHeight);
  if (bottom <= top) return;

  const playing = target === game;
  const bounds = (playing ? board : target).getBoundingClientRect();
  const room = bottom - top;
  const seen = Math.min(bounds.bottom, bottom) - Math.max(bounds.top, top);
  const middle = (bounds.top + bounds.bottom) / 2;
  const required = playing && bounds.height > room ? room * .7 : Math.min(bounds.height, room) - 1;
  if (seen >= required && middle >= top && middle <= bottom) return;

  const spare = room - bounds.height;
  const offset = playing && spare >= 0 ? Math.min(8, spare) : spare / 2;
  (fullscreen ? game : window).scrollBy({ top: bounds.top - top - offset, behavior: 'instant' });
}

function showOverlay(nextState, message, actionLabel) {
  const active = document.activeElement;
  const ownsFocus = active === game || active === startButton || active === pauseButton
    || (nextState === 'finished' && active === toolbarRestart);
  state = nextState;
  keys.clear();
  if (frameId !== undefined) cancelAnimationFrame(frameId);
  frameId = undefined;
  pauseButton.disabled = true;
  status.textContent = message;
  startButton.textContent = actionLabel;
  overlay.hidden = false;
  if (ownsFocus) focusPlayTarget(startButton);
}

function loseLife() {
  lives -= 1;
  livesOutput.value = lives;
  beep(185, 0.2);
  if (lives === 0) {
    showOverlay('finished', `Hết mạng! Bạn ghi được ${score} điểm.`, 'Chơi lại');
    return;
  }
  resetBall();
  showOverlay('ready', `Trượt bóng! Bạn còn ${lives} mạng.`, 'Phát bóng');
}

function clearLevel() {
  beep(950, 0.18);
  if (level === levelSpeeds.length) {
    showOverlay('finished', `Bạn đã phá hết gạch! Tổng điểm: ${score}.`, 'Chơi lại');
    return;
  }
  level += 1;
  prepareLevel();
  showOverlay('ready', `Qua màn! Bóng sẽ nhanh hơn ở màn ${level}.`, `Chơi màn ${level}`);
}

function movePaddle(center) {
  paddleX = clamp(center - paddleWidth / 2, 0, width - paddleWidth);
}

function bounceFromPaddle(previousX, previousY) {
  const contactY = paddleY - radius;
  if (ball.vy <= 0 || previousY > contactY || ball.y < contactY) return;
  const fraction = (contactY - previousY) / (ball.y - previousY);
  const contactX = previousX + (ball.x - previousX) * fraction;
  if (contactX < paddleX - radius / 2 || contactX > paddleX + paddleWidth + radius / 2) return;

  const offset = clamp((contactX - paddleX) / (paddleWidth / 2) - 1, -1, 1);
  const angle = Math.abs(offset) < 0.14 ? 0.14 * Math.sign(ball.vx) : offset * 1.02;
  const speed = levelSpeeds[level - 1];
  ball.x = contactX;
  ball.y = contactY;
  ball.vx = speed * Math.sin(angle);
  ball.vy = -speed * Math.cos(angle);
  beep(380);
}

function hitBrick() {
  const index = bricks.findIndex(brick => {
    const dx = ball.x - clamp(ball.x, brick.x, brick.x + brickWidth);
    const dy = ball.y - clamp(ball.y, brick.y, brick.y + brickHeight);
    return dx * dx + dy * dy <= radius * radius;
  });
  if (index === -1) return;

  const [{ x, y }] = bricks.splice(index, 1);
  const dx = ball.x - clamp(ball.x, x, x + brickWidth);
  const dy = ball.y - clamp(ball.y, y, y + brickHeight);
  if (Math.abs(dx) > Math.abs(dy)) {
    ball.vx = Math.sign(dx) * Math.abs(ball.vx);
  } else {
    ball.vy = Math.sign(dy) * Math.abs(ball.vy);
  }
  recordBrick();
  if (bricks.length === 0) clearLevel();
  else beep(710);
}

function step(seconds) {
  const direction = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
  movePaddle(paddleX + paddleWidth / 2 + direction * paddleSpeed * seconds);
  const previousX = ball.x;
  const previousY = ball.y;
  ball.x += ball.vx * seconds;
  ball.y += ball.vy * seconds;

  if (ball.x < radius || ball.x > width - radius) {
    ball.x = clamp(ball.x, radius, width - radius);
    ball.vx = -ball.vx;
  }
  if (ball.y < radius) {
    ball.y = radius;
    ball.vy = Math.abs(ball.vy);
  }

  bounceFromPaddle(previousX, previousY);
  if (ball.y - radius > height) loseLife();
  else hitBrick();
}

function frame(time) {
  frameId = undefined;
  const elapsed = previousTime === undefined ? 0 : Math.min((time - previousTime) / 1000, 1 / 30);
  previousTime = time;
  // Keep each step shorter than the ball's radius, even on the fastest level.
  const steps = Math.ceil(elapsed * 240);
  for (let index = 0; index < steps && state === 'playing'; index += 1) step(elapsed / steps);
  draw();
  if (state === 'playing') frameId = requestAnimationFrame(frame);
}

function play() {
  if (state === 'finished') {
    level = 1;
    lives = 3;
    score = 0;
    livesOutput.value = lives;
    scoreOutput.value = score;
    prepareLevel();
    draw();
  }
  unlockAudio();
  state = 'playing';
  previousTime = undefined;
  overlay.hidden = true;
  pauseButton.disabled = false;
  focusPlayTarget(game);
  frameId = requestAnimationFrame(frame);
}

function pause() {
  if (state === 'playing') showOverlay('paused', 'Đã tạm dừng.', 'Chơi tiếp');
}

function moveFromPointer(event) {
  if (state !== 'playing') return;
  const rect = board.getBoundingClientRect();
  movePaddle((event.clientX - rect.left) * width / rect.width);
}

startButton.addEventListener('click', play);
pauseButton.addEventListener('click', pause);
soundToggle.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  soundToggle.setAttribute('aria-label', soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh');
  soundToggle.textContent = soundEnabled ? '♪ Âm thanh: Bật' : '♪ Âm thanh: Tắt';
  unlockAudio();
});

game.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (state === 'playing' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault();
    keys.add(event.key);
  }
  if (state === 'playing' && event.code === 'Space' && event.target === game) {
    event.preventDefault();
    if (!event.repeat) pause();
  }
});
window.addEventListener('keyup', event => keys.delete(event.key));
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

board.addEventListener('pointerdown', event => {
  if (state !== 'playing' || !event.isPrimary || event.button !== 0) return;
  game.focus({ preventScroll: true });
  board.setPointerCapture(event.pointerId);
  moveFromPointer(event);
});
board.addEventListener('pointermove', event => {
  if (event.isPrimary && (event.pointerType === 'mouse' || board.hasPointerCapture(event.pointerId))) {
    moveFromPointer(event);
  }
});

bestOutput.value = best;
prepareLevel();
draw();
