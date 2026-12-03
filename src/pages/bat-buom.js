import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:bat-buom:best';
const ROUND_MS = 60000;
const MAX_LIVES = 3;
const HIT_RADIUS = 28;
const BUTTERFLY_COLORS = ['#ff9db8', '#aa98ff', '#7ae3cd'];

const board = document.querySelector('#board');
const ctx = board.getContext('2d');
const { width, height } = board;
const playArea = document.querySelector('#play-area');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const roundStatus = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const timeOutput = document.querySelector('#time');
const livesOutput = document.querySelector('#lives');
const bestOutput = document.querySelector('#best');

let insects = [];
let best = loadBest();
let score = 0;
let lives = MAX_LIVES;
let playing = false;
let deadline;
let lastFrame;
let nextSpawn;
let frameId;
let pointer;
let audio;

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest() {
  const saved = loadBest();
  best = Math.max(best, saved, score);
  if (best > saved) {
    try {
      localStorage.setItem(STORAGE_KEY, String(best));
    } catch {}
  }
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
  gain.gain.setValueAtTime(.06, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function random(min, max) {
  return min + Math.random() * (max - min);
}

function spawnInsect(bee) {
  const x = random(HIT_RADIUS, width - HIT_RADIUS);
  const y = random(HIT_RADIUS, height - HIT_RADIUS);
  const speed = random(48, 84);
  const direction = random(0, Math.PI * 2);
  const color = BUTTERFLY_COLORS[Math.floor(random(0, BUTTERFLY_COLORS.length))];
  insects.push({
    bee, x, y, speed, direction, color,
    turn: random(-1.6, 1.6),
    phase: random(0, Math.PI * 2),
  });
}

function replenishInsects(progress) {
  const beeCount = insects.filter(insect => insect.bee).length;
  const targetBees = 2 + Math.floor(progress * 3);
  const targetButterflies = 4 + Math.floor(progress * 8);
  for (let count = beeCount; count < targetBees; count += 1) spawnInsect(true);
  const butterflyCount = insects.length - Math.max(beeCount, targetBees);
  for (let count = butterflyCount; count < targetButterflies; count += 1) spawnInsect(false);
}

function moveInsect(insect, elapsed, progress, now) {
  insect.direction += insect.turn * Math.sin(now / 650 + insect.phase) * elapsed;
  const distance = insect.speed * (1 + 1.75 * progress) * elapsed;
  insect.x += Math.cos(insect.direction) * distance;
  insect.y += Math.sin(insect.direction) * distance;

  if (insect.x < HIT_RADIUS || insect.x > width - HIT_RADIUS) {
    insect.x = Math.max(HIT_RADIUS, Math.min(width - HIT_RADIUS, insect.x));
    insect.direction = Math.PI - insect.direction;
  }
  if (insect.y < HIT_RADIUS || insect.y > height - HIT_RADIUS) {
    insect.y = Math.max(HIT_RADIUS, Math.min(height - HIT_RADIUS, insect.y));
    insect.direction = -insect.direction;
  }
}

function ellipse(x, y, radiusX, radiusY, rotation, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, rotation, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawButterfly(color, flap) {
  for (const side of [-1, 1]) {
    const x = side * 12 * flap;
    ellipse(x, 7, 9 * flap, 11, side * .25, color);
    ellipse(x, -6, 12 * flap, 16, side * -.35, color);
    ellipse(x, -9, 4 * flap, 5, 0, '#fff2ce');
  }
  ellipse(0, 0, 3, 14, 0, '#432840');
  ctx.beginPath();
  ctx.moveTo(-6, -18);
  ctx.lineTo(0, -11);
  ctx.lineTo(6, -18);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffe7c8';
  ctx.stroke();
}

function drawBee(flap) {
  ellipse(-7, -10, 9, 8 * flap, .4, '#c9f5fc');
  ellipse(7, -10, 9, 8 * flap, -.4, '#c9f5fc');
  ellipse(0, 2, 20, 13, 0, '#2b202e');
  ellipse(0, 2, 16, 12, 0, '#ffc554');
  ellipse(-7, 2, 2.5, 10, 0, '#2b202e');
  ellipse(1, 2, 2.5, 12, 0, '#2b202e');
  ellipse(15, 0, 7, 8, 0, '#2b202e');
  ellipse(17, -2, 2, 2, 0, '#fff2ce');
}

function draw(now) {
  ctx.clearRect(0, 0, width, height);
  for (const insect of insects) {
    const flap = .79 + .21 * Math.sin(now / 32 + insect.phase);
    ctx.save();
    ctx.translate(insect.x, insect.y);
    ctx.rotate(insect.bee ? insect.direction : .28 * Math.cos(insect.direction));
    if (insect.bee) drawBee(flap);
    else drawButterfly(insect.color, flap);
    ctx.restore();
  }
}

function updateHud() {
  scoreOutput.value = String(score);
  livesOutput.value = String(lives);
  bestOutput.value = String(best);
}

function checkClock(now) {
  const remaining = Math.max(0, deadline - now);
  const label = `${Math.ceil(remaining / 1000)} giây`;
  if (timeOutput.value !== label) timeOutput.value = label;
  if (remaining === 0) finishRound(true);
  return remaining > 0;
}

function frame(now) {
  if (!checkClock(now)) return;
  const progress = (ROUND_MS - (deadline - now)) / ROUND_MS;
  const elapsed = Math.max(0, Math.min((now - lastFrame) / 1000, .05));
  lastFrame = now;
  for (const insect of insects) moveInsect(insect, elapsed, progress, now);
  if (now >= nextSpawn) {
    replenishInsects(progress);
    nextSpawn = now + 550;
  }
  draw(now);
  frameId = requestAnimationFrame(frame);
}

function startRound() {
  if (playing) return;
  openAudio();
  insects = [];
  pointer = undefined;
  score = 0;
  lives = MAX_LIVES;
  updateBest();
  updateHud();
  timeOutput.value = '60 giây';

  playing = true;
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  board.tabIndex = 0;
  board.focus({ preventScroll: true });
  roundStatus.textContent = 'Đang chơi. Bắt bướm và tránh ong!';

  lastFrame = performance.now();
  deadline = lastFrame + ROUND_MS;
  nextSpawn = lastFrame + 550;
  replenishInsects(0);
  draw(lastFrame);
  frameId = requestAnimationFrame(frame);
}

function finishRound(timedOut) {
  playing = false;
  cancelAnimationFrame(frameId);
  if (timedOut) beep(460, 130, .45);

  playArea.dataset.phase = 'finished';
  board.tabIndex = -1;
  status.textContent = timedOut ? 'Hết giờ!' : 'Bạn đã hết mạng!';
  summary.textContent = `Bạn ghi được ${score} điểm.`;
  roundStatus.textContent = `${status.textContent} ${summary.textContent}`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  restartButton.focus({ preventScroll: true });
}

function catchInsect(clientX, clientY) {
  const now = performance.now();
  if (!playing || !checkClock(now)) return;
  const bounds = board.getBoundingClientRect();
  const x = (clientX - bounds.left) * width / bounds.width;
  const y = (clientY - bounds.top) * height / bounds.height;
  if (x < 0 || x > width || y < 0 || y > height) return;

  const index = insects.findLastIndex(insect => Math.hypot(x - insect.x, y - insect.y) <= HIT_RADIUS);
  if (index === -1) return;
  const [insect] = insects.splice(index, 1);
  openAudio();
  if (insect.bee) {
    lives -= 1;
    beep(210, 95, .24);
    roundStatus.textContent = `Chạm vào ong. Còn ${lives} mạng.`;
  } else {
    score += 10;
    updateBest();
    beep(540, 910, .13);
    roundStatus.textContent = `Bắt được bướm. Bạn có ${score} điểm.`;
  }
  updateHud();
  draw(now);
  if (lives === 0) finishRound(false);
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
board.addEventListener('pointermove', event => {
  if (event.pointerType !== 'touch') pointer = event;
});
board.addEventListener('pointerleave', () => { pointer = undefined; });
board.addEventListener('click', event => {
  if (playing) board.focus({ preventScroll: true });
  catchInsect(event.clientX, event.clientY);
});
board.addEventListener('keydown', event => {
  if (!playing || event.code !== 'Space') return;
  event.preventDefault();
  if (!event.repeat && pointer) catchInsect(pointer.clientX, pointer.clientY);
});
updateHud();
