import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { bestKey, SWIPE_MIN_PX } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.dua-xe');
const board = game.querySelector('#board');
const context = board.getContext('2d');
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const start = game.querySelector('#start');
const scoreOutput = game.querySelector('#score');
const coinsOutput = game.querySelector('#coins');
const bestOutput = game.querySelector('#best-score');

const { width, height } = board;
const lanes = 3;
const laneWidth = 96;
const roadLeft = (width - lanes * laneWidth) / 2;
const roadRight = width - roadLeft;
const playerY = height - 70;
const rowSpacing = 180;
const coinBonus = 25;
const boostDuration = 1.2;
const storageKey = bestKey('dua-xe');
const car = { width: 46, height: 72 };
const cone = { width: 30, height: 32 };
const coin = { width: 26, height: 26 };

const roadShade = context.createLinearGradient(roadLeft, 0, roadRight, 0);
roadShade.addColorStop(0, '#252e3d');
roadShade.addColorStop(0.5, '#354050');
roadShade.addColorStop(1, '#252e3d');

let lane = 1;
let playerX = laneCenter(lane);
let distance = 0;
let coins = 0;
let score = 0;
let best = readBest();
let boostLeft = 0;
let rows = [];
let running = false;
let previousFrame;
let swipe;
let audio;

function laneCenter(index) {
  return roadLeft + (index + 0.5) * laneWidth;
}

function readBest() {
  try {
    const value = Number(localStorage.getItem(storageKey));
    if (Number.isSafeInteger(value) && value > 0) return value;
  } catch {}
  return 0;
}

function unlockAudio() {
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {}
}

function playCoinSound() {
  if (audio?.state !== 'running') return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(740, now);
  oscillator.frequency.exponentialRampToValueAtTime(1120, now + 0.1);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.13);
}

function addRow(y, hasCoin) {
  const obstacleLane = Math.floor(Math.random() * lanes);
  const obstacle = Math.random() < 0.65 ? car : cone;
  const offset = Math.random() < 0.5 ? 1 : 2;
  rows.push({
    y,
    obstacle,
    obstacleX: laneCenter(obstacleLane),
    coinX: hasCoin ? laneCenter((obstacleLane + offset) % lanes) : null,
  });
}

function touchesPlayer(x, y, shape) {
  return Math.abs(playerX - x) < (car.width + shape.width) / 2 - 4 &&
    Math.abs(playerY - y) < (car.height + shape.height) / 2 - 4;
}

function drawRoad() {
  context.fillStyle = '#205249';
  context.fillRect(0, 0, width, height);
  context.fillStyle = roadShade;
  context.fillRect(roadLeft, 0, roadRight - roadLeft, height);

  const scroll = distance % 64;
  for (let y = scroll - 64; y < height; y += 64) {
    context.fillStyle = '#2c6154';
    context.fillRect(0, y, roadLeft - 9, 32);
    context.fillRect(roadRight + 9, y, roadLeft - 9, 32);

    context.fillStyle = '#f4dfb3';
    context.fillRect(roadLeft - 6, y, 6, 32);
    context.fillRect(roadRight, y, 6, 32);
    context.fillStyle = '#df7562';
    context.fillRect(roadLeft - 6, y + 32, 6, 32);
    context.fillRect(roadRight, y + 32, 6, 32);

    context.fillStyle = '#a4b3bf';
    for (let i = 1; i < lanes; i += 1) {
      context.fillRect(roadLeft + i * laneWidth - 1, y, 2, 25);
    }
  }
}

function roundedRect(x, y, w, h, radius, color) {
  context.beginPath();
  context.roundRect(x, y, w, h, radius);
  context.fillStyle = color;
  context.fill();
}

function drawCar(x, y, color) {
  const left = x - car.width / 2;
  const top = y - car.height / 2;
  roundedRect(left - 2, top + 9, car.width + 4, 16, 4, '#141d2c');
  roundedRect(left - 2, top + 49, car.width + 4, 16, 4, '#141d2c');
  roundedRect(left, top, car.width, car.height, 10, color);
  roundedRect(left + 7, top + 15, 32, 16, 4, '#182e45');
  roundedRect(left + 9, top + 48, 28, 11, 3, '#182e45');
  roundedRect(left + 7, top + 5, 8, 4, 2, '#fff1c8');
  roundedRect(left + 31, top + 5, 8, 4, 2, '#fff1c8');
  roundedRect(left + 7, top + 64, 8, 4, 2, '#9f383a');
  roundedRect(left + 31, top + 64, 8, 4, 2, '#9f383a');
}

function drawCone(x, y) {
  roundedRect(x - 15, y + 9, 30, 7, 2, '#ff8b4e');
  context.beginPath();
  context.moveTo(x, y - 16);
  context.lineTo(x + 11, y + 10);
  context.lineTo(x - 11, y + 10);
  context.closePath();
  context.fillStyle = '#ff8b4e';
  context.fill();
  context.fillStyle = '#ffead0';
  context.fillRect(x - 6, y - 1, 12, 5);
}

function drawCoin(x, y) {
  context.beginPath();
  context.arc(x, y, coin.width / 2 - 1, 0, Math.PI * 2);
  context.fillStyle = '#f6b94c';
  context.fill();
  context.lineWidth = 2;
  context.strokeStyle = '#ffe68f';
  context.stroke();
  roundedRect(x - 2, y - 6, 4, 12, 2, '#a9602e');
}

function draw() {
  drawRoad();
  for (const row of rows) {
    if (row.obstacle === car) drawCar(row.obstacleX, row.y, '#fa795e');
    else drawCone(row.obstacleX, row.y);
    if (row.coinX !== null) drawCoin(row.coinX, row.y);
  }
  if (boostLeft > 0) {
    roundedRect(playerX - 14, playerY + 29, 6, 22, 3, '#f6b94c');
    roundedRect(playerX + 8, playerY + 29, 6, 22, 3, '#f6b94c');
  }
  drawCar(playerX, playerY, '#43d5de');
}

function finish() {
  running = false;
  swipe = undefined;
  best = Math.max(best, readBest());
  if (score > best) {
    best = score;
    try {
      localStorage.setItem(storageKey, String(best));
    } catch {}
  }
  bestOutput.value = best;
  status.textContent = `Va chạm! Bạn ghi được ${score} điểm.`;
  start.textContent = 'Chơi lại';
  overlay.hidden = false;
  if (game.contains(document.activeElement)) start.focus({ preventScroll: true });
}

function frame(timestamp) {
  const seconds = Math.min((timestamp - (previousFrame ?? timestamp)) / 1000, 1 / 30);
  previousFrame = timestamp;
  const speed = 165 + Math.min(distance / 85, 180) + (boostLeft > 0 ? 55 : 0);
  const step = speed * seconds;
  distance += step;
  boostLeft = Math.max(0, boostLeft - seconds);

  const targetX = laneCenter(lane);
  const maxTravel = 820 * seconds;
  playerX += Math.max(-maxTravel, Math.min(maxTravel, targetX - playerX));

  let crashed = false;
  for (const row of rows) {
    row.y += step;
    if (touchesPlayer(row.obstacleX, row.y, row.obstacle)) crashed = true;
  }

  if (!crashed) {
    for (const row of rows) {
      if (row.coinX === null || !touchesPlayer(row.coinX, row.y, coin)) continue;
      row.coinX = null;
      coins += 1;
      coinsOutput.value = coins;
      boostLeft = boostDuration;
      playCoinSound();
    }
  }

  const nextScore = Math.floor(distance / 10) + coins * coinBonus;
  if (nextScore !== score) {
    score = nextScore;
    scoreOutput.value = score;
  }

  if (rows[0].y > height + car.height / 2) rows.shift();
  const lastRow = rows.at(-1);
  if (lastRow.y >= rowSpacing - car.height / 2) {
    addRow(lastRow.y - rowSpacing, Math.random() < 0.75);
  }

  draw();
  if (crashed) finish();
  else requestAnimationFrame(frame);
}

function startRound() {
  if (running) return;
  unlockAudio();
  lane = 1;
  playerX = laneCenter(lane);
  distance = 0;
  coins = 0;
  score = 0;
  boostLeft = 0;
  rows = [];
  previousFrame = undefined;
  scoreOutput.value = 0;
  coinsOutput.value = 0;
  addRow(55, true);
  running = true;
  overlay.hidden = true;
  game.focus({ preventScroll: true });
  draw();
  requestAnimationFrame(frame);
}

function changeLane(direction) {
  lane = Math.max(0, Math.min(lanes - 1, lane + direction));
}

start.addEventListener('click', startRound);
const directions = new Map([['arrowleft', -1], ['a', -1], ['arrowright', 1], ['d', 1]]);
game.addEventListener('keydown', event => {
  if (!running || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = directions.get(event.key.toLowerCase());
  if (!direction) return;
  event.preventDefault();
  if (!event.repeat) changeLane(direction);
});

board.addEventListener('pointerdown', event => {
  if (!running || !event.isPrimary || event.button !== 0) return;
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  board.setPointerCapture(event.pointerId);
});
board.addEventListener('pointermove', event => {
  if (swipe?.id !== event.pointerId) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= Math.abs(dy)) return;
  changeLane(Math.sign(dx));
  swipe = undefined;
});
board.addEventListener('lostpointercapture', event => {
  if (swipe?.id === event.pointerId) swipe = undefined;
});

bestOutput.value = best;
draw();
