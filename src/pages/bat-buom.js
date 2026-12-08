import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:bat-buom:best';
const ROUND_MS = 60000;
const MAX_LIVES = 3;
const HIT_RADIUS = 28;
const AIM_MARGIN = 18;
const AIM_STEP = 18;
const AIM_SPEED = 240;
const AIM_DIRECTIONS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const BUTTERFLY_COLORS = ['#ff9db8', '#aa98ff', '#7ae3cd'];

const board = document.querySelector('#board');
const ctx = board.getContext('2d');
const { width, height } = board;
const game = document.querySelector('.bat-buom-game');
const deck = document.querySelector('#butterfly-deck');
const siteHeader = document.querySelector('.site-header');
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
const aimMarker = document.querySelector('#keyboard-aim');
const heldArrows = new Set();

let insects = [];
let best = loadBest();
let score = 0;
let lives = MAX_LIVES;
let playing = false;
let deadline;
let lastFrame;
let nextSpawn;
let frameId;
let keyboardAim;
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

function moveAim(dx, dy) {
  const previous = keyboardAim ?? { x: width / 2, y: height / 2 };
  const x = Math.max(AIM_MARGIN, Math.min(width - AIM_MARGIN, previous.x + dx));
  const y = Math.max(AIM_MARGIN, Math.min(height - AIM_MARGIN, previous.y + dy));
  keyboardAim = { x, y };
  aimMarker.style.left = `${x / width * 100}%`;
  aimMarker.style.top = `${y / height * 100}%`;
  aimMarker.hidden = false;
}

function clearAim() {
  heldArrows.clear();
  keyboardAim = undefined;
  aimMarker.hidden = true;
}

function frame(now) {
  if (!checkClock(now)) return;
  const progress = (ROUND_MS - (deadline - now)) / ROUND_MS;
  const elapsed = Math.max(0, Math.min((now - lastFrame) / 1000, .05));
  lastFrame = now;
  if (heldArrows.size) {
    const dx = Number(heldArrows.has('ArrowRight')) - Number(heldArrows.has('ArrowLeft'));
    const dy = Number(heldArrows.has('ArrowDown')) - Number(heldArrows.has('ArrowUp'));
    const distance = Math.hypot(dx, dy);
    if (distance) moveAim(dx / distance * AIM_SPEED * elapsed, dy / distance * AIM_SPEED * elapsed);
  }
  for (const insect of insects) moveInsect(insect, elapsed, progress, now);
  if (now >= nextSpawn) {
    replenishInsects(progress);
    nextSpawn = now + 550;
  }
  draw(now);
  frameId = requestAnimationFrame(frame);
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
  if (playing) return;
  openAudio();
  insects = [];
  clearAim();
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
  showPlayDeck();

  lastFrame = performance.now();
  deadline = lastFrame + ROUND_MS;
  nextSpawn = lastFrame + 550;
  replenishInsects(0);
  draw(lastFrame);
  frameId = requestAnimationFrame(frame);
}

function finishRound(timedOut) {
  const revealResult = document.fullscreenElement === game || deck.contains(document.activeElement);
  playing = false;
  cancelAnimationFrame(frameId);
  clearAim();
  if (timedOut) beep(460, 130, .45);

  playArea.dataset.phase = 'finished';
  board.tabIndex = -1;
  status.textContent = timedOut ? 'Hết giờ!' : 'Bạn đã hết mạng!';
  summary.textContent = `Bạn ghi được ${score} điểm.`;
  roundStatus.textContent = `${status.textContent} ${summary.textContent}`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  if (revealResult) {
    restartButton.focus({ preventScroll: true });
    showPlayDeck();
  }
}

function catchInsect({ x, y }) {
  const now = performance.now();
  if (!playing || !checkClock(now)) return;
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
board.addEventListener('pointerdown', clearAim);
board.addEventListener('pointermove', event => {
  if (keyboardAim && event.pointerType !== 'touch') clearAim();
});
board.addEventListener('click', event => {
  if (!playing) return;
  board.focus({ preventScroll: true });
  const bounds = board.getBoundingClientRect();
  catchInsect({
    x: (event.clientX - bounds.left) * width / bounds.width,
    y: (event.clientY - bounds.top) * height / bounds.height,
  });
});
board.addEventListener('keydown', event => {
  if (!playing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const direction = Object.hasOwn(AIM_DIRECTIONS, event.key) ? AIM_DIRECTIONS[event.key] : null;
  const catchKey = event.key === 'Enter' || event.key === ' ';
  if (!direction && !catchKey) return;
  event.preventDefault();
  if (direction) {
    // Give a tap a small step, then use frame time for a held key rather
    // than moving at the device's key-repeat rate.
    if (!heldArrows.has(event.key)) {
      heldArrows.add(event.key);
      moveAim(direction[0] * AIM_STEP, direction[1] * AIM_STEP);
    }
  } else if (!event.repeat) {
    if (!keyboardAim) moveAim(0, 0);
    catchInsect(keyboardAim);
  }
});
board.addEventListener('keyup', event => heldArrows.delete(event.key));
board.addEventListener('blur', clearAim);
window.addEventListener('blur', clearAim);
let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  const exiting = wasFullscreen && !fullscreen;
  wasFullscreen = fullscreen;
  if (!fullscreen && !exiting) return;
  // Native exit can restore an old document scroll after leaving the
  // fullscreen layout. Refit once on the next frame, without moving focus.
  requestAnimationFrame(() => {
    if (playing || (exiting && playArea.dataset.phase === 'finished' &&
        deck.contains(document.activeElement))) showPlayDeck();
  });
});
updateHud();
