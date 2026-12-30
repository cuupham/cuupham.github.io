import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:hung-sao:best';
const ROUND_MS = 60_000;
const STARTING_LIVES = 3;
const BASKET_WIDTH = 72;
const BASKET_SPEED = 355;

const game = document.querySelector('.hung-sao-game');
const deck = document.querySelector('#star-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const sky = document.querySelector('#sky');
const { ctx: context, width: SKY_WIDTH, height: SKY_HEIGHT } = setupHiDpiCanvas(sky);
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const timerOutput = document.querySelector('#timer');
const livesOutput = document.querySelector('#lives');
const bestOutput = document.querySelector('#best');
const status = document.querySelector('#round-status');
const basketY = SKY_HEIGHT - 44;
const keys = new Set();

let round;
let audio;
let best = loadBest();
bestOutput.value = best;
const basketSprite = createBasketSprite();

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest() {
  if (round.score <= best) return;
  const saved = loadBest();
  best = Math.max(saved, round.score);
  bestOutput.value = best;
  if (best > saved) {
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
  }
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

function drawStar(radius) {
  context.beginPath();
  for (let point = 0; point < 10; point++) {
    const angle = point * Math.PI / 5 - Math.PI / 2;
    const length = point % 2 === 0 ? radius : radius * .47;
    context.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
  }
  context.closePath();
  context.fillStyle = '#ffdb78';
  context.fill();
  context.strokeStyle = '#fff1b3';
  context.lineWidth = 1.5;
  context.stroke();
}

function drawRock(radius) {
  context.beginPath();
  context.moveTo(-radius, -radius * .2);
  context.lineTo(-radius * .48, -radius * .86);
  context.lineTo(radius * .45, -radius);
  context.lineTo(radius, -radius * .23);
  context.lineTo(radius * .64, radius * .64);
  context.lineTo(-radius * .25, radius);
  context.lineTo(-radius * .85, radius * .48);
  context.closePath();
  context.fillStyle = '#a8b4cc';
  context.fill();

  context.beginPath();
  context.moveTo(-radius * .85, radius * .48);
  context.lineTo(radius * .22, -radius * .05);
  context.lineTo(radius, -radius * .23);
  context.lineTo(radius * .64, radius * .64);
  context.lineTo(-radius * .25, radius);
  context.closePath();
  context.fillStyle = '#697791';
  context.fill();
}

function createBasketSprite() {
  // Paint once in logical pixels. Its first row is the real catch rim, so
  // no art extends beyond the original collision width or above basketY.
  const sprite = document.createElement('canvas');
  sprite.width = BASKET_WIDTH;
  sprite.height = 25;
  const ink = sprite.getContext('2d');
  const right = sprite.width;
  const bottom = sprite.height;
  ink.beginPath();
  ink.moveTo(1, 4);
  ink.lineTo(right - 1, 4);
  ink.lineTo(right - 8, bottom - 7);
  ink.quadraticCurveTo(right - 10, bottom, right - 17, bottom);
  ink.lineTo(17, bottom);
  ink.quadraticCurveTo(10, bottom, 8, bottom - 7);
  ink.closePath();
  ink.fillStyle = '#315971';
  ink.fill();
  ink.save();
  ink.clip();
  ink.fillStyle = '#498ba1';
  ink.fillRect(0, 4, right, 11);
  ink.fillStyle = '#417689';
  ink.fillRect(0, 15, right, 6);
  ink.lineWidth = 1.5;
  ink.strokeStyle = '#244c65';
  ink.beginPath();
  for (let x = 8; x < right; x += 8) {
    ink.moveTo(x, 6);
    ink.lineTo(x + (right / 2 - x) * .29, bottom);
  }
  ink.stroke();
  ink.strokeStyle = '#77acb7';
  ink.beginPath();
  ink.moveTo(0, 10);
  ink.quadraticCurveTo(right / 2, 15, right, 10);
  ink.moveTo(0, 16);
  ink.quadraticCurveTo(right / 2, 22, right, 16);
  ink.stroke();
  ink.restore();
  ink.fillStyle = '#28445f';
  ink.fillRect(0, 2, right, 4);
  ink.fillStyle = '#cdeee6';
  ink.fillRect(0, 0, right, 2);
  ink.fillStyle = '#73aab9';
  ink.fillRect(2, 3, right - 4, 2);
  return sprite;
}

function drawBasket(x) {
  context.fillStyle = '#455176';
  context.fillRect(0, basketY + 29, SKY_WIDTH, 2);
  context.drawImage(basketSprite, x - BASKET_WIDTH / 2, basketY);
}

function draw() {
  context.clearRect(0, 0, SKY_WIDTH, SKY_HEIGHT);
  for (const item of round?.items ?? []) {
    context.save();
    context.translate(item.x, item.y);
    context.rotate(item.angle);
    if (item.isRock) drawRock(item.radius);
    else drawStar(item.radius);
    context.restore();
  }
  drawBasket(round?.basketX ?? SKY_WIDTH / 2);
}

function moveBasket(x) {
  const half = BASKET_WIDTH / 2;
  round.basketX = Math.max(half, Math.min(SKY_WIDTH - half, x));
}

function spawnItem(progress) {
  const isRock = Math.random() < .23;
  const radius = isRock ? 13 : 12;
  round.items.push({
    isRock,
    radius,
    x: radius + Math.random() * (SKY_WIDTH - 2 * radius),
    y: -radius,
    speed: (90 + 45 * Math.random()) * (1 + 1.15 * progress),
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - .5) * 3,
  });
}

function catchItem(item) {
  if (item.isRock) {
    round.lives--;
    livesOutput.value = round.lives;
    status.textContent = `Trúng đá. Còn ${round.lives} mạng.`;
    beep(210, 100, .18);
  } else {
    round.score += 10;
    scoreOutput.value = round.score;
    updateBest();
    beep(520, 880, .12);
  }
}

function updateItems(seconds) {
  for (let index = round.items.length - 1; index >= 0; index--) {
    const item = round.items[index];
    const previousBottom = item.y + item.radius;
    item.y += item.speed * seconds;
    item.angle += item.spin * seconds;

    // Mỗi vật chỉ có thể được hứng khi đi qua miệng giỏ.
    const reachesBasket = previousBottom < basketY && item.y + item.radius >= basketY;
    const overlapsBasket = Math.abs(item.x - round.basketX) < BASKET_WIDTH / 2 + item.radius;
    if (reachesBasket && overlapsBasket) {
      round.items.splice(index, 1);
      catchItem(item);
      if (round.lives === 0) return;
    } else if (item.y - item.radius > SKY_HEIGHT) {
      round.items.splice(index, 1);
    }
  }
}

function renderTimer(remaining) {
  const seconds = Math.ceil(Math.min(ROUND_MS, remaining) / 1_000);
  const label = `${seconds} giây`;
  if (timerOutput.value !== label) timerOutput.value = label;
  timerOutput.toggleAttribute('data-urgent', seconds <= 10);
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0);
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function startRound() {
  if (playArea.dataset.phase === 'playing') return;
  unlockAudio();
  showPlayDeck();

  const now = performance.now();
  round = {
    deadline: now + ROUND_MS,
    lastFrame: now,
    nextSpawn: now + 350,
    basketX: SKY_WIDTH / 2,
    items: [],
    score: 0,
    lives: STARTING_LIVES,
  };
  keys.clear();
  best = Math.max(best, loadBest());
  scoreOutput.value = round.score;
  livesOutput.value = round.lives;
  bestOutput.value = best;
  renderTimer(ROUND_MS);
  draw();

  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  sky.inert = false;
  status.textContent = 'Đang chơi. Hãy hứng sao và tránh đá!';
  sky.focus({ preventScroll: true });
  requestAnimationFrame(tick);
}

function finishRound(message) {
  playArea.dataset.phase = 'finished';
  keys.clear();
  sky.inert = true;
  gameStatus.textContent = message;
  summary.textContent = `Tổng điểm ${round.score}.`;
  status.textContent = `${message} ${summary.textContent} Kỷ lục ${best} điểm.`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  restartButton.focus({ preventScroll: true });
}

function tick(now) {
  const remaining = round.deadline - now;
  renderTimer(Math.max(0, remaining));
  if (remaining <= 0) {
    beep(365, 155, .3);
    finishRound('Hết giờ!');
    return;
  }

  const seconds = Math.max(0, Math.min(now - round.lastFrame, 50)) / 1_000;
  const progress = 1 - Math.min(remaining, ROUND_MS) / ROUND_MS;
  round.lastFrame = now;

  const direction = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
  moveBasket(round.basketX + direction * BASKET_SPEED * seconds);
  updateItems(seconds);
  if (round.lives === 0) {
    draw();
    finishRound('Hết mạng!');
    return;
  }

  if (now >= round.nextSpawn) {
    spawnItem(progress);
    round.nextSpawn = now + 850 - 550 * progress + Math.random() * 125;
  }
  draw();
  requestAnimationFrame(tick);
}

function moveToPointer(event) {
  const bounds = sky.getBoundingClientRect();
  moveBasket((event.clientX - bounds.left) * SKY_WIDTH / bounds.width);
}

sky.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  if (!keys.has(event.key)) {
    moveBasket(round.basketX + (event.key === 'ArrowLeft' ? -12 : 12));
    keys.add(event.key);
  }
});
sky.addEventListener('keyup', event => keys.delete(event.key));
sky.addEventListener('blur', () => keys.clear());

sky.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  sky.setPointerCapture(event.pointerId);
  moveToPointer(event);
});
sky.addEventListener('pointermove', event => {
  if (sky.hasPointerCapture(event.pointerId)) moveToPointer(event);
});

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);

draw();

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  if (playArea.dataset.phase === "playing" && (fullscreen || wasFullscreen)) {
    sky.focus({ preventScroll: true });
    requestAnimationFrame(showPlayDeck);
  }
  wasFullscreen = fullscreen;
});
