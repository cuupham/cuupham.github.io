import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:chat-trai-cay:best';
const ROUND_MS = 60_000;
const COMBO_MS = 240;
const TRAIL_MS = 155;
const FRUITS = [
  { light: '#ffc28a', color: '#f15c56', shade: '#a1243d', shape: .94 },
  { light: '#fff0a1', color: '#ffab35', shade: '#bf5423', shape: 1 },
  { light: '#e8fa99', color: '#a0c74e', shade: '#496f32', shape: .82 },
];
const BOMB = { light: '#78858c', color: '#363d4c', shade: '#151a26', shape: 1 };
const DIRECTIONS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const canvas = document.querySelector('#game-canvas');
const { ctx: context, width, height } = setupHiDpiCanvas(canvas);
const board = document.querySelector('.chat-trai-cay-board');
const scoreOutput = document.querySelector('#score');
const timeOutput = document.querySelector('#time-left');
const livesOutput = document.querySelector('#lives');
const bestOutput = document.querySelector('#best-score');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const feedback = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const game = board.closest('[data-game-id]');
const toolbarRestart = game.querySelector('[data-game-restart]');

const sky = context.createLinearGradient(0, 0, 0, height);
sky.addColorStop(0, '#102b2b');
sky.addColorStop(.73, '#235040');
sky.addColorStop(1, '#152f2a');

let best = loadBest();
let score = 0;
let fruitCount = 0;
let lives = 3;
let seconds = 60;
let startedAt;
let nextWave;
let waveNumber;
let frameId;
let audio;
let targets = [];
let particles = [];
let trail = [];
let feedbackUntil = 0;
let pointerId;
let previousPoint;
let keyboardPoint;
let keyboardSlicing = false;
let comboCount = 0;
let lastFruitAt = -Infinity;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateScore() {
  if (score > best) {
    best = Math.max(score, loadBest());
    try {
      writeStorageText(STORAGE_KEY, best);
    } catch {}
  }
  scoreOutput.value = score;
  bestOutput.value = best;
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
  const stop = start + .15;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, stop);
  gain.gain.setValueAtTime(.055, start);
  gain.gain.exponentialRampToValueAtTime(.001, stop);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(stop);
}

function ellipse(x, y, radiusX, radiusY, fill, angle = 0) {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, angle, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
}

function drawBackdrop() {
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  context.lineWidth = 1;
  context.strokeStyle = '#b5d49125';
  for (const radius of [192, 252, 312]) {
    context.beginPath();
    context.arc(width / 2, height + 20, radius, Math.PI, Math.PI * 2);
    context.stroke();
  }
  for (const [x, y] of [[50, 92], [124, 183], [208, 69], [304, 126], [392, 54], [464, 165], [549, 95]]) {
    ellipse(x, y, 2, 2, '#d2e59b49');
  }
}

function drawTarget({ x, y, radius, angle, skin }) {
  const body = context.createRadialGradient(-9, -10, 2, 0, 2, radius + 5);
  body.addColorStop(0, skin.light);
  body.addColorStop(.48, skin.color);
  body.addColorStop(1, skin.shade);

  context.save();
  context.translate(x, y);
  context.rotate(angle);
  if (skin === BOMB) {
    context.fillStyle = '#aaa49b';
    context.fillRect(-7, -radius - 4, 14, 10);
    context.beginPath();
    context.moveTo(0, -radius - 4);
    context.quadraticCurveTo(1, -radius - 17, 12, -radius - 15);
    context.strokeStyle = '#f4c087';
    context.lineWidth = 3;
    context.stroke();
    ellipse(13, -radius - 15, 6, 6, '#ff9f4b');
    ellipse(13, -radius - 15, 2.5, 2.5, '#fff1af');
  } else {
    context.fillStyle = '#624530';
    context.fillRect(-2, -radius * skin.shape - 8, 4, 11);
    ellipse(8, -radius * skin.shape - 6, 10, 4, '#a8d76a', -.45);
    ellipse(7, -radius * skin.shape - 5, 6, 1, '#e6edaa', -.45);
  }
  ellipse(0, 0, radius, radius * skin.shape, body);
  ellipse(-radius * .38, -radius * .36, radius * .23, radius * .1, '#fff6dc65', -.65);
  context.restore();
}

function draw(now) {
  drawBackdrop();
  for (const target of targets) {
    if (target.x !== undefined) drawTarget(target);
  }
  for (const particle of particles) {
    const age = (now - particle.bornAt) / 400;
    context.globalAlpha = 1 - age;
    ellipse(particle.x + particle.dx * age, particle.y + particle.dy * age + 35 * age ** 2,
      particle.radius, particle.radius, particle.color);
  }

  context.lineCap = 'round';
  for (const { from, to, bornAt } of trail) {
    const opacity = 1 - (now - bornAt) / TRAIL_MS;
    context.globalAlpha = opacity;
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.lineWidth = 8 * opacity;
    context.strokeStyle = '#ffe29a';
    context.stroke();
    context.lineWidth = 3 * opacity;
    context.strokeStyle = '#fffdf3';
    context.stroke();
  }
  context.globalAlpha = 1;

  if (keyboardPoint) {
    const { x, y } = keyboardPoint;
    context.beginPath();
    context.arc(x, y, 9, 0, Math.PI * 2);
    context.lineWidth = 2;
    context.strokeStyle = keyboardSlicing ? '#ffd470' : '#fffdf3';
    context.stroke();
  }
}

function launchWave(now) {
  const progress = Math.min(1, (now - startedAt) / ROUND_MS);
  const center = 175 + Math.random() * 250;
  const count = waveNumber % 3 === 1 ? 2 : 3;
  const duration = 1920 - 680 * progress;
  const lift = 320 + Math.random() * 75;
  for (let index = 0; index < count; index += 1) {
    const offset = index - (count - 1) / 2;
    targets.push({
      skin: FRUITS[(waveNumber + index) % FRUITS.length],
      radius: 26 + Math.random() * 4,
      bornAt: now + index * 25,
      fromX: center + offset * 44,
      dx: (width / 2 - center) * .38 + offset * 37,
      lift: lift + Math.random() * 24,
      duration,
      spin: (Math.random() - .5) * 2,
    });
  }
  if (waveNumber % 4 === 2) {
    const side = center < width / 2 ? 1 : -1;
    targets.push({
      skin: BOMB,
      radius: 24,
      bornAt: now + 115,
      fromX: center + side * 112,
      dx: -side * 72,
      lift: lift - 63,
      duration,
      spin: side,
    });
  }
  waveNumber += 1;
  nextWave = now + 1460 - 490 * progress;
}

function setFeedback(message, now) {
  feedback.textContent = message;
  feedbackUntil = now + 1100;
}

function filterEffects(now) {
  trail = trail.filter(({ bornAt }) => now - bornAt < TRAIL_MS);
  particles = particles.filter(({ bornAt }) => now - bornAt < 400);
}

function isPlaying() {
  return board.dataset.phase === 'playing';
}

function updateTime(now) {
  const remaining = Math.max(0, Math.ceil((startedAt + ROUND_MS - now) / 1000));
  if (remaining !== seconds) {
    seconds = remaining;
    timeOutput.value = `${seconds} giây`;
  }
  if (seconds === 0) finish('Hết giờ!');
}

function animate(now) {
  updateTime(now);
  if (!isPlaying()) return;
  if (now >= nextWave) launchWave(now);
  targets = targets.filter(({ bornAt, duration }) => now - bornAt < duration);
  for (const target of targets) {
    const progress = (now - target.bornAt) / target.duration;
    if (progress < 0) continue;
    target.x = target.fromX + target.dx * progress;
    target.y = height + target.radius + 18 - 4 * target.lift * progress * (1 - progress);
    target.angle = target.spin * (progress - .4);
  }
  if (feedbackUntil && now >= feedbackUntil) {
    feedback.textContent = '';
    feedbackUntil = 0;
  }
  filterEffects(now);
  draw(now);
  frameId = requestAnimationFrame(animate);
}

function resetCombo() {
  comboCount = 0;
  lastFruitAt = -Infinity;
}

function stopPointer() {
  const capturedId = pointerId;
  pointerId = undefined;
  previousPoint = undefined;
  if (capturedId !== undefined && canvas.hasPointerCapture(capturedId)) {
    canvas.releasePointerCapture(capturedId);
  }
  resetCombo();
}

function focusPlayTarget(target) {
  target.focus({ preventScroll: true });
  if (getComputedStyle(overlay).position !== 'static') return;

  // In the stacked fallback, only deliberate play or owned focus can reveal a target.
  const fullscreen = document.fullscreenElement === game;
  const viewport = window.visualViewport;
  const topEdge = viewport?.offsetTop ?? 0;
  const headerBottom = fullscreen ? 0 : document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
  const top = Math.max(topEdge, headerBottom);
  const bottom = topEdge + (viewport?.height ?? innerHeight);
  if (bottom <= top) return;

  const rect = target.getBoundingClientRect();
  const room = bottom - top;
  const visible = Math.min(rect.bottom, bottom) - Math.max(rect.top, top);
  if (visible >= Math.min(rect.height, room) - 1) return;

  const offset = Math.min(8, room - rect.height) / 2;
  (fullscreen ? game : window).scrollBy({ top: rect.top - top - offset, behavior: 'instant' });
}

function finish(message) {
  const focus = document.activeElement;
  const ownsFocus = focus === canvas || (focus === toolbarRestart && game.hasAttribute('data-fruit-slice-deck'));
  board.dataset.phase = 'finished';
  cancelAnimationFrame(frameId);
  stopPointer();
  keyboardPoint = undefined;
  keyboardSlicing = false;
  canvas.tabIndex = -1;
  feedback.textContent = '';
  status.textContent = message;
  summary.textContent = `Điểm: ${score} · Trái đã chém: ${fruitCount}`;
  overlay.hidden = false;
  if (ownsFocus) {
    // Shared result details become visible in a mutation observer before the fallback measures Replay.
    queueMicrotask(() => {
      if (!overlay.hidden) focusPlayTarget(restartButton);
    });
  }
}

function startRound() {
  cancelAnimationFrame(frameId);
  stopPointer();
  openAudio();
  startedAt = performance.now();
  nextWave = startedAt + 250;
  waveNumber = 0;
  score = 0;
  fruitCount = 0;
  lives = 3;
  seconds = ROUND_MS / 1000;
  targets = [];
  trail = [];
  particles = [];
  updateScore();
  timeOutput.value = `${seconds} giây`;
  livesOutput.value = lives;
  board.dataset.phase = 'playing';
  canvas.tabIndex = 0;
  overlay.hidden = true;
  startButton.hidden = true;
  restartButton.hidden = false;
  setFeedback('Đang chơi', startedAt);
  draw(startedAt);
  focusPlayTarget(canvas);
  frameId = requestAnimationFrame(animate);
}

function slice(from, to, now) {
  updateTime(now);
  if (!isPlaying()) return;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx ** 2 + dy ** 2;
  if (lengthSquared === 0) return;
  trail.push({ from, to, bornAt: now });

  // Check the whole swipe segment, including gaps between input samples.
  const hits = [];
  for (const target of targets) {
    if (target.y === undefined || target.y > height) continue;
    const offsetX = target.x - from.x;
    const offsetY = target.y - from.y;
    const projection = (offsetX * dx + offsetY * dy) / lengthSquared;
    const closest = Math.max(0, Math.min(1, projection));
    const distance = Math.hypot(offsetX - dx * closest, offsetY - dy * closest);
    if (distance <= target.radius) hits.push({ target, closest });
  }
  hits.sort((a, b) => a.closest - b.closest);

  for (const { target } of hits) {
    const bomb = target.skin === BOMB;
    targets.splice(targets.indexOf(target), 1);
    for (let index = 0; index < 7; index += 1) {
      const angle = index * Math.PI * 2 / 7 + Math.random() * .4;
      particles.push({
        x: target.x,
        y: target.y,
        dx: Math.cos(angle) * (35 + Math.random() * 35),
        dy: Math.sin(angle) * 55,
        radius: 2 + Math.random() * 4,
        color: bomb ? '#ff9f4b' : target.skin.color,
        bornAt: now,
      });
    }

    if (bomb) {
      lives -= 1;
      livesOutput.value = lives;
      beep(190, 65);
      if (lives === 0) {
        filterEffects(now);
        draw(now);
        finish('Hết mạng!');
        return;
      }
      setFeedback('Trúng bom! −1 mạng', now);
      continue;
    }

    fruitCount += 1;
    score += 10;
    comboCount = now - lastFruitAt <= COMBO_MS ? comboCount + 1 : 1;
    lastFruitAt = now;
    if (comboCount === 3) {
      score += 30;
      resetCombo();
      setFeedback('Combo 3 trái! +30 điểm thưởng', now);
      beep(620, 950);
    } else {
      beep(430, 640);
    }
    updateScore();
  }
}

function pointerPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * width / rect.width,
    y: (event.clientY - rect.top) * height / rect.height,
  };
}

canvas.addEventListener('pointerdown', event => {
  if (!isPlaying() || event.button !== 0 || pointerId !== undefined) return;
  keyboardPoint = undefined;
  keyboardSlicing = false;
  resetCombo();
  canvas.setPointerCapture(event.pointerId);
  pointerId = event.pointerId;
  previousPoint = pointerPoint(event);
});

function extendSwipe(event) {
  if (event.pointerId !== pointerId) return;
  const point = pointerPoint(event);
  const from = previousPoint;
  previousPoint = point;
  slice(from, point, performance.now());
}

canvas.addEventListener('pointermove', extendSwipe);
canvas.addEventListener('pointerup', event => {
  extendSwipe(event);
  if (event.pointerId === pointerId) stopPointer();
});
canvas.addEventListener('pointercancel', event => {
  if (event.pointerId === pointerId) stopPointer();
});
canvas.addEventListener('lostpointercapture', event => {
  if (event.pointerId === pointerId) stopPointer();
});

canvas.addEventListener('keydown', event => {
  const direction = DIRECTIONS[event.key];
  if (!isPlaying() || pointerId !== undefined || (!direction && event.code !== 'Space')) return;
  event.preventDefault();
  keyboardPoint ??= { x: width / 2, y: height / 2 };
  if (!direction) {
    keyboardSlicing = true;
    return;
  }
  const from = keyboardPoint;
  const [dx, dy] = direction;
  keyboardPoint = {
    x: Math.max(0, Math.min(width, from.x + dx * 24)),
    y: Math.max(0, Math.min(height, from.y + dy * 24)),
  };
  if (keyboardSlicing) slice(from, keyboardPoint, performance.now());
});
canvas.addEventListener('keyup', event => {
  if (event.code === 'Space' && keyboardSlicing) {
    keyboardSlicing = false;
    resetCombo();
  }
});
canvas.addEventListener('blur', () => {
  keyboardPoint = undefined;
  keyboardSlicing = false;
  stopPointer();
});

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);

updateScore();
draw(performance.now());
