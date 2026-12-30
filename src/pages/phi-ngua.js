import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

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
const { ctx: context, width, height } = setupHiDpiCanvas(canvas);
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

let round;
let lastFrame;
let pointer;
let best = loadBest();
let audio;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function saveBest() {
  const saved = loadBest();
  best = Math.max(best, saved);
  if (best <= saved) return;
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}
}

function unlockAudio() {
  const AudioContext = getAudioContextConstructor();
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
  // Native scrolling can round to whole pixels at enlarged text sizes.
  if (delta) scroller.scrollBy({ top: delta < 0 ? Math.floor(delta) : Math.ceil(delta), behavior: 'instant' });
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

function paintShape(ctx, path, fill, stroke, weight = 2) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(path);
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = weight;
    ctx.stroke(path);
  }
}

function artLayer(layerWidth, layerHeight, draw) {
  const layer = document.createElement('canvas');
  layer.width = layerWidth;
  layer.height = layerHeight;
  const ctx = layer.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  return layer;
}

function createTrackArt() {
  const sky = artLayer(width, GROUND, ctx => {
    const dawn = ctx.createLinearGradient(0, 0, 0, GROUND);
    dawn.addColorStop(0, '#465373');
    dawn.addColorStop(.56, '#c88480');
    dawn.addColorStop(1, '#efbc96');
    ctx.fillStyle = dawn;
    ctx.fillRect(0, 0, width, GROUND);
    ctx.fillStyle = '#fbd7a5';
    ctx.beginPath();
    ctx.arc(473, 99, 47, 0, Math.PI * 2);
    ctx.fill();
    paintShape(ctx, new Path2D('M0 81Q95 57 220 73Q261 75 319 69Q285 92 187 91L0 104Z M547 120Q583 107 640 109V128Q595 124 547 120Z'), '#d0a1a1');
    paintShape(ctx, new Path2D('M0 178Q62 147 111 160L170 127L220 177Q276 169 315 190L380 152L428 164L486 132L557 166Q597 145 640 157V295H0Z'), '#9b7c88');
    paintShape(ctx, new Path2D('M109 163L170 127L206 162L171 150L154 155Z M427 166L487 132L524 149L489 146L468 157Z'), '#c89a99');
  });
  // Edge profiles match so each small layer loops without clipping or a seam.
  const ridges = artLayer(width, GROUND, ctx => {
    paintShape(ctx, new Path2D('M0 226 C62 222 81 168 142 185 S234 243 293 227 S347 182 411 204 S501 219 547 210 S603 225 640 226 V295 H0Z'), '#6c7385');
    paintShape(ctx, new Path2D('M39 211Q105 177 144 185Q168 191 191 214Q133 196 105 207Z M308 220Q364 192 411 204Q440 214 469 215Q399 213 372 219Z'), '#8e818c');
  });
  const bank = artLayer(width, GROUND - 220, ctx => {
    paintShape(ctx, new Path2D('M0 46Q37 45 70 31Q105 20 152 33Q207 48 259 36Q302 27 339 38Q388 50 430 35Q477 21 525 34Q590 44 640 46V75H0Z'), '#566d66');
    paintShape(ctx, new Path2D('M0 63Q70 65 125 51Q174 42 229 52Q299 69 355 58Q401 50 435 62Q485 69 530 56Q572 44 640 63V75H0Z'), '#394d4b');
    paintShape(ctx, new Path2D('M18 65L13 55L21 59L24 49L29 63Z M153 57L150 46L157 52L166 45L163 54Z M482 64L478 50L487 58L490 51L495 64Z M566 62L561 51L570 57L574 48L578 62Z'), '#394d4b');
  });
  const dirt = artLayer(width, height - GROUND, ctx => {
    ctx.fillStyle = '#a76e59';
    ctx.fillRect(0, 0, width, height - GROUND);
    ctx.fillStyle = '#daa581';
    ctx.fillRect(0, 0, width, 4);
    paintShape(ctx, new Path2D('M0 34Q130 20 265 40T515 42Q585 36 640 41V67Q563 57 494 60T244 59Q122 44 0 62Z'), '#bd8065');
    ctx.fillStyle = '#996354';
    ctx.fillRect(0, 75, width, height - GROUND - 75);
  });
  return { sky, ridges, bank, dirt };
}

const horseInk = '#2b293a';
const horseCoat = '#d18956';
const horseShadow = '#9f543f';
const horseMane = '#523748';

function drawCelLeg(ctx, x, stride, tuck, far) {
  const front = x > 0;
  const footX = x + stride + tuck * (front ? -13 : 14);
  const footY = -2 - tuck * (front ? 20 : 13) - Math.max(0, stride) * .28;
  const path = new Path2D();
  path.moveTo(x, -39);
  path.quadraticCurveTo(x + stride * .31 + tuck * (front ? 11 : -6), -20, footX, footY);
  paintShape(ctx, path, null, horseInk, far ? 9 : 10);
  paintShape(ctx, path, null, far ? horseShadow : horseCoat, far ? 5 : 6);
  ctx.fillStyle = horseInk;
  ctx.fillRect(footX - 3, footY - 1, 8, 4);
}

function createHorseArt() {
  const body = new Path2D('M-33-46C-28-55-20-56-12-53L9-50Q18-62 24-72L30-86L36-80L39-85L42-77L52-68Q58-63 51-56L45-55L35-59Q35-40 24-32C14-24 2-27-6-29L-20-28Q-35-29-35-39Z');
  const undercoat = new Path2D('M-34-40Q-26-40-20-34Q-7-40 9-38Q23-38 35-59Q34-40 24-32Q14-25-6-29L-20-28Q-34-30-34-40Z');
  const lit = new Path2D('M-27-47Q-20-55-9-50Q2-47 8-47Q-17-44-25-39Z M14-49Q24-63 29-72L37-76Q33-68 30-60L23-51Z');
  const mane = new Path2D('M37-77L30-79Q24-77 20-69Q14-70 11-64L15-62Q3-60 0-53L12-54L7-46Q17-47 25-56Q26-64 35-71L41-73Z');
  const blaze = new Path2D('M40-75L45-73L46-68L52-64Q54-60 50-58L45-59L43-65Z');
  const band = new Path2D('M27-61L30-60L34-52L31-46L28-51Z M29-49Q24-47 19-42L20-48L15-49Q21-53 28-53Z');
  const eye = new Path2D('M40-70Q43-72 45-69Q44-66 41-67Z');
  const glint = new Path2D('M43-70a1 1 0 1 0 .01 0Z');
  const nostril = new Path2D('M51-63a1.4 1.25 0 1 0 .01 0Z');
  const innerEar = new Path2D('M31-82L34-79L30-76Z');
  return artLayer(120 * 8, 96 * 2, ctx => {
    for (let pose = 0; pose < 16; pose++) {
      // Frame 0 is planted; the next eight cycle the stride; seven tuck into the real jump.
      const isJump = pose >= 9;
      const step = isJump || pose === 0 ? 0 : Math.sin((pose - 1) * Math.PI / 4) * 13;
      const tuck = isJump ? (pose - 8) / 7 : 0;
      const sway = isJump ? tuck * 5 : step * .28;
      ctx.save();
      ctx.translate((pose % 8) * 120 + 60, Math.floor(pose / 8) * 96 + 90);
      drawCelLeg(ctx, -21, -step, tuck, true);
      drawCelLeg(ctx, 19, step, tuck, true);
      const tail = new Path2D(
        `M-28-45Q-39-53-49 ${-46 + sway}L-58 ${-47 + sway}L-51 ${-40 + sway}
         L-57 ${-36 + sway}L-47 ${-37 + sway}L-51 ${-31 + sway}Q-40-34-29-37Z`
      );
      paintShape(ctx, tail, horseMane, horseInk, 2.5);
      paintShape(ctx, body, horseCoat, horseInk, 2.5);
      paintShape(ctx, undercoat, horseShadow);
      paintShape(ctx, lit, '#efb679');
      drawCelLeg(ctx, -18, step, tuck, false);
      drawCelLeg(ctx, 21, -step, tuck, false);
      paintShape(ctx, mane, horseMane, horseInk, 1.35);
      paintShape(ctx, blaze, '#ffe5b8');
      paintShape(ctx, innerEar, '#f6bd92');
      paintShape(ctx, band, '#548788', horseInk, 1.2);
      paintShape(ctx, eye, horseInk);
      paintShape(ctx, glint, '#fff9dd');
      paintShape(ctx, nostril, horseMane);
      ctx.restore();
    }
  });
}

const trackArt = createTrackArt();
const horseArt = createHorseArt();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function drawTrack(distance) {
  const scroll = distance * PIXELS_PER_METER;
  const midOffset = reducedMotion.matches ? 0 : Math.floor(scroll * .13) % width;
  const nearOffset = reducedMotion.matches ? 0 : Math.floor(scroll * .33) % width;
  context.drawImage(trackArt.sky, 0, 0);
  context.drawImage(trackArt.ridges, -midOffset, 0);
  if (midOffset) context.drawImage(trackArt.ridges, width - midOffset, 0);
  context.drawImage(trackArt.bank, -nearOffset, 220);
  if (nearOffset) context.drawImage(trackArt.bank, width - nearOffset, 220);
  context.drawImage(trackArt.dirt, 0, GROUND);
  context.fillStyle = '#c78d72';
  for (let x = -(scroll % 122); x < width; x += 122) {
    context.fillRect(x, GROUND + 21, 24, 2);
    context.fillRect(x + 49, GROUND + 62, 34, 2);
  }
}

function drawFence(fence) {
  const x = HOOF_X + fenceOffset(fence);
  if (x + FENCE_WIDTH < 0 || x > width) return;
  const top = GROUND - FENCE_HEIGHT;
  context.fillStyle = fence.hit ? '#75504a' : '#3a2d3a';
  context.fillRect(x, top, 5, FENCE_HEIGHT);
  context.fillRect(x + FENCE_WIDTH - 5, top, 5, FENCE_HEIGHT);
  context.fillRect(x, top, FENCE_WIDTH, 11);
  context.fillRect(x, top + 16, FENCE_WIDTH, 8);
  context.fillStyle = fence.hit ? '#b39179' : '#ffdfa9';
  context.fillRect(x + 1, top + 1, FENCE_WIDTH - 2, 8);
  context.fillRect(x + 2, top + 17, FENCE_WIDTH - 4, 5);
  context.fillStyle = '#9d4948';
  context.fillRect(x + 6, top + 1, 4, 8);
  context.fillRect(x + 14, top + 1, 4, 8);
}

function drawHorse(distance, elevation) {
  const pose = elevation > 1
    ? 8 + Math.ceil(7 * elevation / JUMP_HEIGHT)
    : round && !reducedMotion.matches ? 1 + Math.floor(distance * 1.35 * 4 / Math.PI) % 8 : 0;
  context.fillStyle = '#583c46';
  context.beginPath();
  context.ellipse(HORSE_X, GROUND + 5, 40 - elevation * .17, 4, 0, 0, Math.PI * 2);
  context.fill();
  context.drawImage(horseArt, (pose % 8) * 120, Math.floor(pose / 8) * 96, 120, 96,
    HORSE_X - 60, GROUND - elevation - 90, 120, 96);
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
