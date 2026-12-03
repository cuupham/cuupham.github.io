import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:dua-thuyen:best';
const LANES = [68, 134, 200, 266, 332];
const BOAT_Y = 276;
const PIXELS_PER_METER = 4;
const HAZARDS = ['rock', 'log', 'whirlpool'];
const HIT_WIDTHS = { rock: 18, log: 25, whirlpool: 22, buoy: 12 };

const river = document.querySelector('#river');
const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const roundStatus = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const distanceOutput = document.querySelector('#distance');
const livesOutput = document.querySelector('#lives');
const bestOutput = document.querySelector('#best');
const water = ctx.createLinearGradient(30, 0, 370, 0);
water.addColorStop(0, '#127b87');
water.addColorStop(.48, '#10536b');
water.addColorStop(1, '#14818f');

let best = loadBest();
let distance = 0;
let bonus = 0;
let lives = 3;
let lane = 2;
let boatX = LANES[lane];
let objects = [];
let nextRow = 61;
let row = 0;
let protection = 0;
let previousTime;
let gesture;
let audio;

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function saveBest() {
  if (best <= loadBest()) return;
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}
}

function openAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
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
  gain.gain.setValueAtTime(.055, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function setOutput(output, value) {
  if (output.value !== value) output.value = value;
}

function score() {
  return Math.floor(distance / 10) + bonus;
}

function updateHud() {
  const meters = Math.floor(distance);
  best = Math.max(best, meters);
  setOutput(scoreOutput, String(score()));
  setOutput(distanceOutput, `${meters} m`);
  setOutput(livesOutput, String(lives));
  setOutput(bestOutput, `${best} m`);
}

function randomIndex(length) {
  return Math.floor(Math.random() * length);
}

function spawnRows() {
  while (nextRow <= distance + (BOAT_Y + 30) / PIXELS_PER_METER) {
    const openLanes = [...LANES];
    const hazardCount = nextRow < 120 ? 1 : nextRow < 350 ? 2 : 3;
    for (let i = 0; i < hazardCount; i += 1) {
      const [x] = openLanes.splice(randomIndex(openLanes.length), 1);
      const type = HAZARDS[randomIndex(HAZARDS.length)];
      objects.push({ x, at: nextRow, type });
    }
    if (row % 2 === 0) {
      const x = openLanes[randomIndex(openLanes.length)];
      objects.push({ x, at: nextRow, type: 'buoy' });
    }
    row += 1;
    nextRow += 28 + Math.random() * 10;
  }
}

function objectY(object) {
  return BOAT_Y + (distance - object.at) * PIXELS_PER_METER;
}

function update(dt) {
  const speed = 18 + 40 * (distance / (distance + 520));
  distance += speed * dt;
  protection = Math.max(0, protection - dt);
  const delta = LANES[lane] - boatX;
  boatX += Math.sign(delta) * Math.min(Math.abs(delta), 480 * dt);
  spawnRows();

  objects = objects.filter(object => {
    const y = objectY(object);
    if (y > canvas.height + 30) return false;
    const hit = Math.abs(y - BOAT_Y) < 23
      && Math.abs(object.x - boatX) < HIT_WIDTHS[object.type] + 9;
    if (!hit) return true;
    if (object.type === 'buoy') {
      bonus += 20;
      beep(540, 880, .14);
      roundStatus.textContent = 'Nhặt được phao, thêm 20 điểm.';
      return false;
    }
    if (protection > 0) return true;
    lives -= 1;
    protection = .6;
    beep(165, 75, .12);
    roundStatus.textContent = `Va chạm. Còn ${lives} mạng.`;
    return false;
  });

  updateHud();
}

function ellipse(x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function line(points, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

function drawRiver() {
  const { width, height } = canvas;
  const scroll = distance * PIXELS_PER_METER;
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 34; i += 1) {
    const x = 40 + (i * 107) % 319;
    const y = (i * 53 + scroll) % (height + 52) - 26;
    line([[x, y], [x - 1, y + 8 + i % 15]], '#c4fcf536', 1 + i % 2);
  }

  for (const side of [0, 1]) {
    ctx.save();
    if (side) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.fillStyle = '#163f43';
    ctx.fillRect(0, 0, 28, height);
    ctx.fillStyle = '#518e71';
    ctx.fillRect(0, 0, 17, height);
    for (let i = -1; i < 10; i += 1) {
      const y = 40 * i + (scroll + side * 24) % 40;
      ellipse(4, y, 15, 19, '#306b57');
      ellipse(12, y + 14, 9, 12, '#407d63');
      line([[29, y], [32, y + 10], [30, y + 18]], '#8adfd3a6', 2);
    }
    ctx.restore();
  }
}

function drawObject({ x, type }, y) {
  ctx.save();
  ctx.translate(x, y);
  ellipse(0, 5, HIT_WIDTHS[type] + 6, 14, '#062f4666');

  switch (type) {
    case 'rock':
      ctx.fillStyle = '#273c4a';
      ctx.beginPath();
      ctx.moveTo(-19, 8);
      ctx.lineTo(-14, -7);
      ctx.lineTo(-2, -15);
      ctx.lineTo(12, -10);
      ctx.lineTo(19, 5);
      ctx.lineTo(10, 12);
      ctx.lineTo(-10, 12);
      ctx.closePath();
      ctx.fill();
      line([[-14, -5], [-2, -13], [11, -8]], '#b1c5c5', 4);
      break;
    case 'log':
      ctx.rotate(-.23);
      line([[-21, 0], [21, 0]], '#543830', 17);
      line([[-20, -3], [17, -3]], '#bd8158', 6);
      ellipse(20, 0, 6, 8, '#edae73');
      ellipse(20, 0, 2, 4, '#996144');
      break;
    case 'whirlpool':
      ctx.strokeStyle = '#abf1ef';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 13, 0, -.6, 4.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(1, 0, 13, 7, 0, 3.1, 8.5);
      ctx.stroke();
      ellipse(2, 0, 5, 3, '#102b48');
      break;
    case 'buoy':
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#ff8060';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff2ca';
      for (let i = 0; i < 4; i += 1) {
        const angle = Math.PI * i / 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, angle - .22, angle + .22);
        ctx.stroke();
      }
      break;
  }

  ctx.restore();
}

function drawBoat() {
  ctx.save();
  ctx.translate(boatX, BOAT_Y);
  const wake = 4 * Math.sin(distance / 6);
  line([[-8, 9], [-13, 24], [-19 - wake, 38]], '#a4efe2a8', 2);
  line([[8, 9], [13, 24], [19 + wake, 38]], '#a4efe2a8', 2);
  ctx.globalAlpha = protection > 0 && Math.floor(protection * 16) % 2 ? .45 : 1;
  ctx.rotate((LANES[lane] - boatX) * .002);
  ctx.fillStyle = '#ffb55f';
  ctx.strokeStyle = '#552f2b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.bezierCurveTo(15, -16, 15, 14, 0, 22);
  ctx.bezierCurveTo(-15, 14, -15, -16, 0, -25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ellipse(0, -1, 7, 13, '#804a3b');
  line([[-15, 9], [15, -4]], '#fff1cb', 3);
  ellipse(0, -5, 4, 4, '#e9faf0');
  ctx.restore();
}

function draw() {
  ctx.lineCap = 'round';
  drawRiver();
  for (const object of objects) drawObject(object, objectY(object));
  drawBoat();
}

function finish() {
  river.dataset.phase = 'over';
  gesture = undefined;
  saveBest();
  beep(120, 52, .36);
  status.textContent = 'Hết ván!';
  summary.textContent = `Bạn đã đi được ${Math.floor(distance)} m và ghi ${score()} điểm.`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  roundStatus.textContent = 'Đã hết mạng. Ván chơi kết thúc.';
  restartButton.focus({ preventScroll: true });
}

function tick(time) {
  if (previousTime !== undefined) update(Math.min((time - previousTime) / 1000, .04));
  previousTime = time;
  draw();
  if (lives === 0) {
    finish();
    return;
  }
  requestAnimationFrame(tick);
}

function start() {
  openAudio();
  best = Math.max(best, loadBest());
  distance = 0;
  bonus = 0;
  lives = 3;
  lane = 2;
  boatX = LANES[lane];
  objects = [];
  nextRow = 61;
  row = 0;
  protection = 0;
  previousTime = undefined;
  river.dataset.phase = 'playing';
  overlay.hidden = true;
  roundStatus.textContent = 'Đang xuôi dòng.';
  updateHud();
  spawnRows();
  draw();
  canvas.focus({ preventScroll: true });
  requestAnimationFrame(tick);
}

function steer(step) {
  lane = Math.max(0, Math.min(LANES.length - 1, lane + step));
}

const keySteps = new Map([['ArrowLeft', -1], ['KeyA', -1], ['ArrowRight', 1], ['KeyD', 1]]);
document.addEventListener('keydown', event => {
  const step = keySteps.get(event.code);
  if (!step || river.dataset.phase !== 'playing' || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  steer(step);
});

canvas.addEventListener('pointerdown', event => {
  if (river.dataset.phase !== 'playing' || gesture || event.button !== 0) return;
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  gesture = undefined;
  if (Math.abs(dx) >= 18 && Math.abs(dx) >= Math.abs(dy)) {
    steer(Math.sign(dx));
  } else if (Math.hypot(dx, dy) < 18) {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width * canvas.width;
    steer(Math.round((x - LANES[0]) / (LANES[1] - LANES[0])) - lane);
  }
});

canvas.addEventListener('lostpointercapture', event => {
  if (gesture?.id === event.pointerId) gesture = undefined;
});

startButton.addEventListener('click', start);
restartButton.addEventListener('click', start);
window.addEventListener('pagehide', saveBest);
document.addEventListener('visibilitychange', () => {
  previousTime = undefined;
  if (document.hidden) saveBest();
});

updateHud();
draw();
