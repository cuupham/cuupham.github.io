import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:phi-ngua:best';
const MAX_LIVES = 3;
const BEAT_SECONDS = .85;
const BEAT_START = .36;
const BEAT_END = .64;
const BOOST_SECONDS = 1.05;
const JUMP_SECONDS = .82;
const JUMP_HEIGHT = 87;
const GROUND = 295;
const HORSE_X = 110;
const HOOF_X = HORSE_X + 30;
const PIXELS_PER_METER = 10;
const FENCE_HEIGHT = 42;
const FENCE_WIDTH = 22;

const actionSurface = document.querySelector('.phi-ngua-action-surface');
const game = actionSurface.closest('.phi-ngua-game');
// A mixed-cache page with legacy CSS keeps the legacy scroll behavior.
const layout = getComputedStyle(game).getPropertyValue('--phi-ngua-layout').trim() === 'ready';
const siteHeader = document.querySelector('.site-header');
const toolbarRestart = game.querySelector('[data-game-restart]');
const hud = game.querySelector('.phi-ngua-hud');
const playArea = document.querySelector('#play-area');
const canvas = document.querySelector('#track');
const context = canvas.getContext('2d');
const { width, height } = canvas;
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const gameSummary = document.querySelector('#game-summary');
const status = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const speedUpButton = document.querySelector('#speed-up');
const jumpButton = document.querySelector('#jump');
const rhythm = document.querySelector('#rhythm');
const scoreOutput = document.querySelector('#score');
const distanceOutput = document.querySelector('#distance');
const livesOutput = document.querySelector('#lives');
const bestOutput = document.querySelector('#best');

const sky = context.createLinearGradient(0, 0, 0, GROUND);
sky.addColorStop(0, '#234451');
sky.addColorStop(1, '#9db698');

let round;
let lastFrame;
let pointer;
let best = loadBest();
let audio;

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function saveBest() {
  const saved = loadBest();
  best = Math.max(best, saved);
  if (best <= saved) return;
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}
}

function unlockAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

function beep(from, to, duration, delay = 0) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime + delay;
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

function isPlaying() {
  return playArea.dataset.phase === 'playing';
}

function setPhase(phase) {
  playArea.dataset.phase = phase;
  speedUpButton.disabled = jumpButton.disabled = !isPlaying();
}

function revealRace(primary, ...companions) {
  const fullscreen = document.fullscreenElement === game;
  const viewport = window.visualViewport;
  const offset = viewport?.offsetTop ?? 0;
  const top = Math.max(offset, fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom);
  const bottom = offset + (viewport?.height ?? window.innerHeight);
  const available = bottom - top;
  if (available <= 0) return;
  const rect = primary.getBoundingClientRect();
  const all = companions.map(element => element.getBoundingClientRect());
  let first = Math.min(rect.top, ...all.map(box => box.top));
  let last = Math.max(rect.bottom, ...all.map(box => box.bottom));
  const scroller = fullscreen ? game : window;
  if (last - first > available) {
    // Short/zoomed layouts remain scrollable. If even the board is too tall,
    // reveal the horse and the fence line, not just the decorative sky.
    if (primary === canvas && rect.height > available) {
      const horse = rect.top + rect.height * (GROUND - JUMP_HEIGHT / 2) / height;
      const inset = Math.min(32, available / 5);
      if (horse < top + inset || horse > bottom - inset) {
        scroller.scrollBy({ top: horse - (top + available / 2), behavior: 'instant' });
      }
      return;
    }
    first = rect.top;
    last = rect.bottom;
  }
  const delta = first < top ? first - top : Math.max(0, last - bottom);
  if (delta) scroller.scrollBy({ top: delta, behavior: 'instant' });
}

function focusActionSurface() {
  canvas.focus({ preventScroll: true });
  if (layout) revealRace(canvas, speedUpButton, jumpButton, rhythm, status, hud);
  else actionSurface.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
}

function addFence() {
  const previous = round.fences.at(-1);
  round.fences.push({
    distance: previous ? previous.distance + 27 + Math.random() * 17 : 31 + Math.random() * 8,
    hit: false,
    passed: false,
  });
}

function startRound() {
  if (isPlaying()) return;
  unlockAudio();
  best = Math.max(best, loadBest());
  round = {
    elapsed: 0,
    distance: 0,
    fences: [],
    lives: MAX_LIVES,
    cleared: 0,
    jumpAt: -Infinity,
    boostUntil: 0,
    attemptedBeat: -1,
  };
  addFence();
  addFence();
  lastFrame = performance.now();
  pointer = null;
  setPhase('playing');
  overlay.hidden = true;
  if (layout) status.classList.remove('sr-only');
  status.textContent = 'Đang phi ngựa.';
  focusActionSurface();
  render();
  requestAnimationFrame(tick);
}

function speedUp() {
  if (!isPlaying()) return;
  const beat = round.elapsed / BEAT_SECONDS;
  const cycle = Math.floor(beat);
  if (cycle === round.attemptedBeat) return;
  round.attemptedBeat = cycle;
  const phase = beat - cycle;
  if (phase >= BEAT_START && phase <= BEAT_END) {
    round.boostUntil = round.elapsed + BOOST_SECONDS;
    status.textContent = 'Đúng nhịp! Ngựa tăng tốc.';
  } else {
    status.textContent = 'Lệch nhịp. Hãy chờ lượt vạch tiếp theo.';
  }
}

function jump() {
  if (isPlaying() && round.elapsed - round.jumpAt >= JUMP_SECONDS) round.jumpAt = round.elapsed;
}

function jumpHeight() {
  const progress = (round.elapsed - round.jumpAt) / JUMP_SECONDS;
  return progress < 1 ? Math.sin(progress * Math.PI) * JUMP_HEIGHT : 0;
}

function score() {
  return Math.floor(round.distance / 10) + round.cleared * 10;
}

function finishRound() {
  const ownedFocus = [canvas, speedUpButton, jumpButton, toolbarRestart].includes(document.activeElement);
  saveBest();
  setPhase('finished');
  gameStatus.textContent = 'Hết ván!';
  gameSummary.textContent = `Bạn đã chạy ${Math.floor(round.distance)} m và ghi ${score()} điểm.`;
  if (layout) status.classList.add('sr-only');
  status.textContent = `${gameStatus.textContent} ${gameSummary.textContent}`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  if (ownedFocus) {
    restartButton.focus({ preventScroll: true });
    if (layout) requestAnimationFrame(() => {
      if (document.activeElement === restartButton) revealRace(restartButton);
    });
  }
  beep(260, 85, .35, .18);
}

function fenceOffset(fence) {
  return (fence.distance - round.distance) * PIXELS_PER_METER;
}

function tick(now) {
  // Bound the step after a stalled frame so the horse cannot skip a fence.
  const dt = Math.min(Math.max(0, now - lastFrame) / 1000, .04);
  lastFrame = now;
  round.elapsed += dt;

  const baseSpeed = 15 + Math.min(17, round.distance / 32);
  const boost = round.elapsed < round.boostUntil ? 8 : 0;
  round.distance += (baseSpeed + boost) * dt;
  best = Math.max(best, Math.floor(round.distance));

  const fence = round.fences.find(fence => !fence.passed);
  const offset = fenceOffset(fence);
  if (offset <= 0 && offset >= -FENCE_WIDTH && !fence.hit && jumpHeight() < FENCE_HEIGHT) {
    fence.hit = true;
    round.lives -= 1;
    round.boostUntil = 0;
    status.textContent = `Vấp rào! Còn ${round.lives} mạng.`;
    beep(220, 105, .16);
    if (round.lives === 0) finishRound();
  }
  if (offset < -FENCE_WIDTH) {
    if (!fence.hit) {
      round.cleared += 1;
      status.textContent = 'Qua rào! Thêm 10 điểm.';
      beep(560, 900, .18);
    }
    fence.passed = true;
    addFence();
  }
  if (HOOF_X + fenceOffset(round.fences[0]) + FENCE_WIDTH < 0) round.fences.shift();

  render();
  if (isPlaying()) requestAnimationFrame(tick);
}

function fillEllipse(color, x, y, rx, ry) {
  context.fillStyle = color;
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  context.fill();
}

function drawHills(color, base, size, scroll) {
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, GROUND);
  for (let x = 0; x <= width; x += 8) {
    const offset = x + scroll;
    const rise = Math.sin(offset / 87) + .45 * Math.sin(offset / 37);
    context.lineTo(x, base + rise * size);
  }
  context.lineTo(width, GROUND);
  context.fill();
}

function drawTrack(distance) {
  const scroll = distance * PIXELS_PER_METER;
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  fillEllipse('#ffe2a1', 483, 88, 37, 37);
  drawHills('#648e85', 190, 33, scroll * .12);
  drawHills('#407268', 245, 23, scroll * .25);

  context.fillStyle = '#496d48';
  context.fillRect(0, GROUND - 12, width, 12);
  context.fillStyle = '#b77547';
  context.fillRect(0, GROUND, width, height - GROUND);
  context.fillStyle = '#d49a63';
  context.fillRect(0, GROUND, width, 6);
  for (let x = -(scroll % 84); x < width; x += 84) {
    context.fillRect(x, GROUND + 35, 29, 3);
    context.fillRect(x + 30, GROUND + 64, 42, 3);
  }
}

function drawFence(fence) {
  const x = HOOF_X + fenceOffset(fence);
  if (x + FENCE_WIDTH < 0 || x > width) return;
  context.fillStyle = fence.hit ? '#7e5141' : '#633e33';
  context.fillRect(x, GROUND - FENCE_HEIGHT, 5, FENCE_HEIGHT);
  context.fillRect(x + FENCE_WIDTH - 5, GROUND - FENCE_HEIGHT, 5, FENCE_HEIGHT);
  context.fillStyle = fence.hit ? '#c89e7c' : '#fff1ce';
  context.fillRect(x, GROUND - FENCE_HEIGHT, FENCE_WIDTH, 9);
  context.fillRect(x, GROUND - FENCE_HEIGHT + 16, FENCE_WIDTH, 7);
  context.fillStyle = '#a34737';
  context.fillRect(x + 6, GROUND - FENCE_HEIGHT, 5, 9);
  context.fillRect(x + 14, GROUND - FENCE_HEIGHT, 5, 9);
}

function drawLeg(x, stride, lift, color) {
  context.strokeStyle = color;
  context.lineWidth = 6;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x, -30);
  context.lineTo(x + stride * .4 + lift * 3, -15);
  context.lineTo(x + stride, -3 - lift * 11);
  context.stroke();
}

function drawHorse(distance, elevation) {
  const stride = round ? Math.sin(distance * 1.35) * 14 : 0;
  fillEllipse('rgba(64, 42, 34, .3)', HORSE_X, GROUND + 4, 42 - elevation * .2, 5);
  context.save();
  context.translate(HORSE_X, GROUND - elevation);

  const coat = '#d5874e';
  const mane = '#57362d';
  const tuck = elevation / JUMP_HEIGHT;
  drawLeg(-21, -stride + tuck * 13, tuck, mane);
  drawLeg(20, stride - tuck * 15, tuck, mane);

  context.strokeStyle = mane;
  context.lineWidth = 7;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(-24, -43);
  context.quadraticCurveTo(-41, -48, -49, -27 + stride * .3);
  context.stroke();

  fillEllipse(coat, -2, -37, 31, 15);
  context.fillStyle = mane;
  context.beginPath();
  context.moveTo(8, -47);
  context.quadraticCurveTo(12, -69, 29, -74);
  context.lineTo(33, -56);
  context.fill();
  context.fillStyle = coat;
  context.beginPath();
  context.moveTo(12, -43);
  context.lineTo(28, -73);
  context.lineTo(29, -83);
  context.lineTo(36, -74);
  context.lineTo(50, -63);
  context.quadraticCurveTo(53, -57, 46, -56);
  context.lineTo(34, -61);
  context.lineTo(27, -39);
  context.fill();
  fillEllipse(mane, 37, -68, 2.2, 2.2);
  fillEllipse('#f5d3a0', 46, -61, 4.5, 3);

  drawLeg(-19, stride + tuck * 13, tuck, coat);
  drawLeg(19, -stride - tuck * 15, tuck, coat);
  context.restore();
}

function render() {
  const distance = round?.distance ?? 0;
  drawTrack(distance);
  if (round) {
    round.fences.forEach(drawFence);
    drawHorse(distance, jumpHeight());
    const beat = (round.elapsed / BEAT_SECONDS) % 1;
    rhythm.style.setProperty('--beat', `${beat * 100}%`);
    rhythm.toggleAttribute('data-hit', round.elapsed < round.boostUntil);
    updateOutput(scoreOutput, String(score()));
    updateOutput(distanceOutput, `${Math.floor(distance)} m`);
    updateOutput(livesOutput, String(round.lives));
  } else {
    drawHorse(0, 0);
  }
  updateOutput(bestOutput, `${best} m`);
}

function updateOutput(output, value) {
  if (output.value !== value) output.value = value;
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
speedUpButton.addEventListener('click', speedUp);
jumpButton.addEventListener('click', jump);
window.addEventListener('pagehide', saveBest);
document.addEventListener('fullscreenchange', () => {
  if (isPlaying()) focusActionSurface();
  else if (layout && document.activeElement === restartButton) revealRace(restartButton);
});

document.addEventListener('keydown', event => {
  if (!isPlaying() || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  const controlFocused = event.target === speedUpButton || event.target === jumpButton;
  // Space still activates a focused native button; jump shortcuts also work there.
  if (controlFocused && key === ' ') return;
  if (!controlFocused && event.target !== canvas && event.target !== document.body) return;
  if (key !== ' ' && key !== 'arrowup' && key !== 'w') return;

  event.preventDefault();
  if (event.repeat) return;
  if (key === ' ') speedUp();
  else jump();
});

canvas.addEventListener('pointerdown', event => {
  if (!isPlaying() || pointer || event.button !== 0) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, swiped: false };
  canvas.setPointerCapture(event.pointerId);
});

function detectSwipe(event) {
  if (!isPlaying() || pointer?.id !== event.pointerId || pointer.swiped) return;
  const rise = pointer.y - event.clientY;
  if (rise < 22 || rise < Math.abs(event.clientX - pointer.x)) return;
  pointer.swiped = true;
  jump();
}

canvas.addEventListener('pointermove', detectSwipe);
canvas.addEventListener('pointerup', event => {
  if (pointer?.id !== event.pointerId) return;
  detectSwipe(event);
  const movement = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
  if (isPlaying() && !pointer.swiped && movement < 18) speedUp();
  pointer = null;
});
canvas.addEventListener('lostpointercapture', event => {
  if (pointer?.id === event.pointerId) pointer = null;
});

rhythm.style.setProperty('--target-start', `${BEAT_START * 100}%`);
rhythm.style.setProperty('--target-end', `${BEAT_END * 100}%`);
render();
