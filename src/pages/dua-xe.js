import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { bestKey, readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { bindLaneControls } from '../features/shared/lane-controls.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.dua-xe');
const board = game.querySelector('#board');
const { ctx: context, width, height } = setupHiDpiCanvas(board);
const overlay = game.querySelector('#game-overlay');
const status = game.querySelector('#game-status');
const start = game.querySelector('#start');
const resume = game.querySelector('#resume-race');
const modeSelect = game.querySelector('#race-mode');
const scoreOutput = game.querySelector('#score');
const coinsOutput = game.querySelector('#coins');
const bestOutput = game.querySelector('#best-score');

const lanes = 3;
const laneWidth = 96;
const roadLeft = (width - lanes * laneWidth) / 2;
const roadRight = width - roadLeft;
const playerY = height - 70;
const rowSpacing = 180;
const coinBonus = 25;
const boostDuration = 1.2;
const PRACTICE_SPEED_SCALE = .65;
const storageKey = bestKey('dua-xe');
const car = { width: 46, height: 72 };
const cone = { width: 30, height: 32 };
const coin = { width: 26, height: 26 };

const roadShade = context.createLinearGradient(roadLeft, 0, roadRight, 0);
roadShade.addColorStop(0, '#252e3d');
roadShade.addColorStop(0.5, '#354050');
roadShade.addColorStop(1, '#252e3d');

let lane = Math.floor(lanes / 2);
let playerX = laneCenter(lane);
let distance = 0;
let coins = 0;
let score = 0;
let best = readGameScore(storageKey);
let boostLeft = 0;
let rows = [];
let phase = 'idle';
let practice = false;
let previousFrame;
let frameId;
let audio;

function laneCenter(index) {
  return roadLeft + (index + 0.5) * laneWidth;
}

function unlockAudio() {
  try {
    const AudioContext = getAudioContextConstructor();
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

function setPhase(next) {
  phase = next;
  controls.sync(phase);
}

function finish() {
  setPhase('over');
  modeSelect.disabled = false;
  if (!practice) writeGameRecord(storageKey, score);
  best = Math.max(best, readGameScore(storageKey), practice ? 0 : score);
  bestOutput.value = best;
  const record = practice ? ' Ván luyện không ghi kỷ lục.' : '';
  status.textContent = `Va chạm! Bạn ghi được ${score} điểm.${record}`;
  start.textContent = 'Chơi lại';
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (game.contains(document.activeElement)) start.focus({ preventScroll: true });
}

function togglePause() {
  if (phase === 'playing') {
    if (frameId !== undefined) cancelAnimationFrame(frameId);
    frameId = undefined;
    setPhase('paused');
    status.textContent = 'Đã tạm dừng. Tiếp tục khi bạn sẵn sàng.';
    overlay.dataset.gameState = 'interstitial';
    start.hidden = true;
    resume.hidden = false;
    overlay.hidden = false;
    if (game.contains(document.activeElement)) resume.focus({ preventScroll: true });
  } else if (phase === 'paused') {
    previousFrame = undefined;
    setPhase('playing');
    overlay.hidden = true;
    start.hidden = false;
    resume.hidden = true;
    game.focus({ preventScroll: true });
    frameId = requestAnimationFrame(frame);
  }
}

function frame(timestamp) {
  frameId = undefined;
  if (phase !== 'playing') return;
  const seconds = Math.min((timestamp - (previousFrame ?? timestamp)) / 1000, 1 / 30);
  previousFrame = timestamp;
  const speed = 165 + Math.min(distance / 85, 180) + (boostLeft > 0 ? 55 : 0);
  const step = speed * seconds * (practice ? PRACTICE_SPEED_SCALE : 1);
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
  else frameId = requestAnimationFrame(frame);
}

function startRound() {
  if (phase !== 'idle' && phase !== 'over') return;
  unlockAudio();
  practice = modeSelect.value === 'practice';
  modeSelect.disabled = true;
  lane = Math.floor(lanes / 2);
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
  setPhase('playing');
  overlay.hidden = true;
  game.focus({ preventScroll: true });
  draw();
  frameId = requestAnimationFrame(frame);
}

function changeLane(direction) {
  lane = Math.max(0, Math.min(lanes - 1, lane + direction));
}

const controls = bindLaneControls({
  game,
  canvas: board,
  laneCount: lanes,
  getLane: () => lane,
  moveBy: changeLane,
  chooseLaneAt: x => {
    const target = Math.max(0, Math.min(lanes - 1, Math.floor((x - roadLeft) / laneWidth)));
    changeLane(target - lane);
  },
  togglePause,
});

start.addEventListener('click', startRound);
resume.addEventListener('click', togglePause);

bestOutput.value = best;
draw();
// The native start action is armed only after the shared input bindings and
// first frame exist, including when the module graph takes time to load.
status.textContent = 'Sẵn sàng đua xe!';
start.disabled = false;
