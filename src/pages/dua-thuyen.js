import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { bindLaneControls } from '../features/shared/lane-controls.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:dua-thuyen:best';
const LANES = [68, 134, 200, 266, 332];
const BOAT_Y = 276;
const PIXELS_PER_METER = 4;
const HAZARDS = ['rock', 'log', 'whirlpool'];
const HIT_WIDTHS = { rock: 18, log: 25, whirlpool: 22, buoy: 12 };
const MODE = {
  classic: { lives: 3, speed: 18, speedGain: 40, startRow: 61, spacing: 28, hazards: 3, record: true },
  practice: { lives: 5, speed: 12, speedGain: 24, startRow: 72, spacing: 36, hazards: 2, record: false },
};
const OVERLAY_STATE = { idle: 'opening', playing: 'playing', paused: 'paused', over: 'result' };

const game = document.querySelector('.dua-thuyen-game');
const river = document.querySelector('#river');
const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const roundStatus = document.querySelector('#round-status');
const pauseButton = game.querySelector('[data-lane-pause]');
const guideDialog = game.querySelector('.dua-thuyen-guide-dialog');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const toolbarRestartButton = game.querySelector('.game-toolbar > [data-game-restart="restart"]');
const modeSelect = document.querySelector('#boat-mode');
const modeNote = document.querySelector('#boat-mode-note');
const scoreOutput = document.querySelector('#score');
const distanceOutput = document.querySelector('#distance');
const livesOutput = document.querySelector('#lives');
const bestOutput = document.querySelector('#best');

let mode = MODE.classic;
let phase = 'idle';
let syncGuideTrigger;
let frame;
let best = loadBest();
let distance = 0;
let bonus = 0;
let lives = mode.lives;
let lane = 2;
let boatX = LANES[lane];
let objects = [];
let nextRow = mode.startRow;
let row = 0;
let protection = 0;
let previousTime;
let audio;

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function saveBest() {
  if (!mode.record || best <= loadBest()) return;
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
  if (mode.record) best = Math.max(best, meters);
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
    const hazardCount = Math.min(mode.hazards, nextRow < 120 ? 1 : nextRow < 350 ? 2 : 3);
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
    nextRow += mode.spacing + Math.random() * 10;
  }
}

function objectY(object) {
  return BOAT_Y + (distance - object.at) * PIXELS_PER_METER;
}

function update(dt) {
  const speed = mode.speed + mode.speedGain * (distance / (distance + 520));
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

function inkPath(context, path, fill, stroke, width = 2) {
  if (fill) {
    context.fillStyle = fill;
    context.fill(path);
  }
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = width;
    context.stroke(path);
  }
}

function artTile(width, height, paint) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  const pen = image.getContext('2d');
  pen.lineCap = pen.lineJoin = 'round';
  paint(pen);
  return image;
}

function makeRiverArt() {
  const water = artTile(canvas.width, canvas.height, pen => {
    const gradient = pen.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, '#235d59');
    gradient.addColorStop(.28, '#286c69');
    gradient.addColorStop(.56, '#205d62');
    gradient.addColorStop(1, '#2b716b');
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, canvas.width, canvas.height);
    // Long, low-contrast reflections are deliberately unlike any game object.
    inkPath(pen, new Path2D('M38 0H122Q112 116 122 201Q128 294 109 352H43Q67 260 49 176Q34 81 38 0Z M275 0H331Q312 84 330 159Q348 245 334 352H281Q303 284 287 188Q269 99 275 0Z'), '#a4d7a30e');
    pen.strokeStyle = '#c6f2d83b';
    pen.lineWidth = 1;
    pen.setLineDash([7, 12]);
    pen.beginPath();
    for (let i = 1; i < LANES.length; i++) {
      const x = (LANES[i - 1] + LANES[i]) / 2;
      pen.moveTo(x, 0);
      pen.lineTo(x, canvas.height);
    }
    pen.stroke();
  });

  // A short quiet border repeats; all foliage stops outside the playable centers.
  const shore = artTile(48, 176, pen => {
    inkPath(pen, new Path2D('M0 0H28Q38 27 28 54Q22 77 32 101Q42 135 28 176H0Z'), '#2a4e48');
    inkPath(pen, new Path2D('M0 0H20Q32 23 20 54Q12 78 23 101Q34 139 20 176H0Z'), '#638064');
    inkPath(pen, new Path2D('M0 0H11Q20 35 12 53Q4 74 13 103Q19 133 11 176H0Z'), '#386050');
    inkPath(pen, new Path2D('M2 19Q7 6 20 17Q15 28 2 28Z M4 65Q10 49 21 54Q21 66 9 72Z M0 103Q8 85 19 97Q16 111 1 115Z M1 148Q12 131 23 142Q18 158 3 156Z'), '#8c9c6d');
    inkPath(pen, new Path2D('M1 29Q11 19 21 17 M1 74Q11 63 22 54 M1 116Q9 106 21 96 M2 158Q11 151 24 142'), null, '#3c6555', 1.5);
    inkPath(pen, new Path2D('M30 22Q31 35 28 46 M29 61Q27 69 29 78 M36 108Q40 124 36 138 M35 150L32 163'), null, '#a7d9b078', 1.5);
  });
  return { water, shore };
}

const artInk = '#26383d';
const objectDrawings = {
  rock: pen => {
    inkPath(pen, new Path2D('M-19 8L-14-7L-2-15L12-10L19 5L10 12H-10Z'), '#597179', artInk, 2.4);
    inkPath(pen, new Path2D('M-14-7L-2-15L12-10L8-2L-3 1Z'), '#c9d4c2');
    inkPath(pen, new Path2D('M8-2L12-10L19 5L10 12L-3 1Z'), '#405861');
  },
  log: pen => {
    pen.rotate(-.23);
    inkPath(pen, new Path2D('M-24-7H19Q28-6 27 2Q26 9 19 9H-22Q-28 8-27 2Q-27-4-24-7Z'), '#8c5744', artInk, 2.4);
    inkPath(pen, new Path2D('M-23-5H19L17-1H-24Z'), '#bc805b');
    inkPath(pen, new Path2D('M-19 5H12 M-14 0L3-1 M8 3L15 1'), null, '#65453b', 1.3);
    inkPath(pen, new Path2D('M26 1a6 7 0 1 1-12 0a6 7 0 1 1 12 0Z'), '#e2a26d', '#6d493e', 1.2);
    inkPath(pen, new Path2D('M23 1a3 4 0 1 1-6 0a3 4 0 1 1 6 0Z'), null, '#9d614b', 1);
  },
  whirlpool: pen => {
    inkPath(pen, new Path2D('M-23 0Q-18-15 4-15Q25-13 22 4Q17 16-5 14Q-22 11-23 0Z'), '#174852', '#24484d', 2);
    inkPath(pen, new Path2D('M19-5C9-17-18-14-21-2C-25 9-4 15 10 7C21 0 9-7-3-5C-13-4-14 3-6 5C1 7 8 3 7 1'), null, '#c6f4df', 2.6);
    inkPath(pen, new Path2D('M-10-13Q-6-14-1-14 M14 11L17 9'), null, '#85c5bf', 1.3);
  },
  buoy: pen => {
    const ring = new Path2D('M10 0a10 10 0 1 1-20 0a10 10 0 1 1 20 0Z');
    inkPath(pen, ring, null, artInk, 9);
    inkPath(pen, ring, null, '#f47d64', 6);
    pen.strokeStyle = '#fff5ce';
    pen.lineWidth = 6;
    for (let i = 0; i < 4; i++) {
      const angle = Math.PI * i / 2;
      pen.beginPath();
      pen.arc(0, 0, 10, angle - .18, angle + .18);
      pen.stroke();
    }
  },
};

const riverArt = makeRiverArt();
const objectArt = Object.fromEntries(Object.entries(objectDrawings).map(([type, paint]) =>
  [type, artTile(68, 42, pen => {
    pen.translate(34, 21);
    inkPath(pen, new Path2D('M-19 7Q0-2 19 7Q15 17 0 17Q-15 17-19 7Z'), '#224b5066');
    paint(pen);
  })]));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const hull = new Path2D('M0-25C10-20 13-8 12 2Q12 16 0 22Q-12 16-12 2C-13-8-10-20 0-25Z');
const shellLight = new Path2D('M0-22Q-10-13-10 0Q-10 11-3 16Q-6 7-5-1Q-4-12 0-22Z');
const shellShade = new Path2D('M1-23Q12-14 11 1Q11 16 0 20Q7 10 7-1Q7-15 1-23Z');
const seat = new Path2D('M0-13Q7-9 8-1L6 12Q0 16-6 12L-8-1Q-7-9 0-13Z');
const vest = new Path2D('M-6-2Q0-6 6-2L6 5Q0 10-6 5Z');
const hood = new Path2D('M-5-10Q-4-15 0-14Q5-15 6-9Q5-5 0-5Q-5-6-5-10Z');
const fringe = new Path2D('M-5-10Q-5-15 0-15Q4-15 6-10L3-11L1-9L-2-11Z');
const sleeves = new Path2D('M-5-2L-8 1L-10-1 M5-2L8 0L10-2');
const oar = new Path2D('M-19 4L19-4');
const blades = new Path2D('M-17 3Q-23 0-27 4L-27 7Q-23 11-17 6Z M17-3Q23 0 27-4L27-7Q23-11 17-6Z');

function drawRiver() {
  ctx.drawImage(riverArt.water, 0, 0);
  const shore = riverArt.shore;
  const offset = reducedMotion.matches ? 0 : Math.floor(distance * PIXELS_PER_METER * .7) % shore.height;
  ctx.save();
  for (let y = offset - shore.height; y < canvas.height; y += shore.height) ctx.drawImage(shore, 0, y);
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  const right = (offset + 64) % shore.height;
  for (let y = right - shore.height; y < canvas.height; y += shore.height) ctx.drawImage(shore, 0, y);
  ctx.restore();
}

function drawBoat() {
  const turning = Math.max(-1, Math.min(1, (LANES[lane] - boatX) / (LANES[1] - LANES[0])));
  const reduced = reducedMotion.matches;
  const bank = turning * (reduced ? .075 : .18);
  const wake = reduced ? 0 : 3 * Math.sin(distance / 7);
  ctx.save();
  ctx.translate(boatX, BOAT_Y);
  ctx.strokeStyle = '#c8f2d58a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-8, 14);
  ctx.quadraticCurveTo(-11 - turning * 4, 26, -16 - wake - turning * 7, 38);
  ctx.moveTo(8, 14);
  ctx.quadraticCurveTo(12 - turning * 4, 26, 17 + wake - turning * 7, 36);
  ctx.stroke();
  if (protection > 0) ctx.globalAlpha = reduced ? .75 : Math.floor(protection * 16) % 2 ? .45 : 1;
  ctx.rotate(bank);
  inkPath(ctx, hull, '#e5a35e', '#493635', 2.5);
  inkPath(ctx, shellLight, '#fff0be');
  inkPath(ctx, shellShade, '#a96046');
  inkPath(ctx, seat, '#70483c', '#5b3a39', 1.1);
  inkPath(ctx, vest, '#62a39d', artInk, 1.25);
  inkPath(ctx, hood, '#e9b085', artInk, 1.25);
  inkPath(ctx, fringe, '#3b3442');

  const plant = turning * (reduced ? .13 : .38);
  ctx.save();
  ctx.translate(turning * 3, turning * 2 + 3);
  ctx.rotate(plant);
  inkPath(ctx, oar, null, '#533e42', 3.4);
  inkPath(ctx, oar, null, '#e2c294', 1.6);
  inkPath(ctx, blades, '#fff0c8', artInk, 1.2);
  ctx.restore();
  inkPath(ctx, sleeves, null, '#c5e2cf', 2.1);
  ctx.restore();
}

function draw() {
  ctx.lineCap = 'round';
  drawRiver();
  for (const object of objects) {
    const art = objectArt[object.type];
    const y = objectY(object);
    if (y >= -21 && y < canvas.height + 21) ctx.drawImage(art, object.x - 34, y - 21);
  }
  drawBoat();
}

function updateModeNote() {
  const selectedMode = MODE[modeSelect.value] ?? MODE.classic;
  const detail = selectedMode.record
    ? 'Nhanh dần. Có kỷ lục.'
    : 'Chậm, ít vật cản. Không ghi kỷ lục.';
  modeNote.textContent = `${selectedMode.lives} mạng. ${detail}`;
}

function setPhase(next) {
  phase = next;
  river.dataset.phase = next;
  overlay.dataset.gameState = OVERLAY_STATE[next];
  modeSelect.disabled = next === 'playing' || next === 'paused';
  startButton.hidden = next !== 'idle';
  restartButton.hidden = next !== 'over';
  overlay.hidden = next === 'playing';
  controls.sync(next);
  syncGuideTrigger?.();
}

function stopLoop() {
  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = undefined;
  previousTime = undefined;
}

function focusRaceAction(target, checkOverlayBounds = false) {
  target.focus({ preventScroll: true });
  // An explicit resume may follow document scrolling even with an overlaid river.
  if (!checkOverlayBounds && getComputedStyle(overlay).position !== 'static') return;
  const fullscreen = document.fullscreenElement === game;
  const viewport = window.visualViewport;
  const viewportTop = viewport?.offsetTop ?? 0;
  const headerBottom = fullscreen ? 0 : document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
  const top = Math.max(viewportTop, headerBottom);
  const bottom = viewportTop + (viewport?.height ?? innerHeight);
  if (bottom <= top) return;
  const bounds = target.getBoundingClientRect();
  const room = bottom - top;
  const visible = Math.min(bounds.bottom, bottom) - Math.max(bounds.top, top);
  const middle = (bounds.top + bounds.bottom) / 2;
  const isBoard = target === canvas;
  const required = isBoard ? Math.min(bounds.height, room) * .7 : Math.min(bounds.height, room) - 1;
  if (visible >= required && middle >= top && middle <= bottom) return;
  // On a tall-enough screen leave room below the river for the steering pad.
  const spare = room - bounds.height;
  const offset = isBoard && spare >= 0 ? Math.min(8, spare) : spare / 2;
  (fullscreen ? game : window).scrollBy({ top: bounds.top - top - offset, behavior: 'instant' });
}

function finish() {
  const active = document.activeElement;
  const raceHadFocus = active === canvas || active === toolbarRestartButton
    || (game.contains(active) && active?.matches('button:is([data-lane-step], [data-lane-pause])'));
  stopLoop();
  saveBest();
  beep(120, 52, .36);
  status.textContent = 'Hết ván!';
  const result = `Bạn đã đi được ${Math.floor(distance)} m và ghi ${score()} điểm.`;
  summary.textContent = mode.record ? result : `${result} Ván luyện không ghi kỷ lục.`;
  setPhase('over');
  roundStatus.textContent = 'Đã hết mạng. Ván chơi kết thúc.';
  if (raceHadFocus) focusRaceAction(restartButton);
}

function tick(time) {
  frame = undefined;
  if (phase !== 'playing') return;
  if (previousTime !== undefined) update(Math.min((time - previousTime) / 1000, .04));
  previousTime = time;
  draw();
  if (lives === 0) {
    finish();
    return;
  }
  frame = requestAnimationFrame(tick);
}

function start() {
  stopLoop();
  saveBest();
  openAudio();
  best = Math.max(best, loadBest());
  mode = MODE[modeSelect.value] ?? MODE.classic;
  distance = 0;
  bonus = 0;
  lives = mode.lives;
  lane = Math.floor(LANES.length / 2);
  boatX = LANES[lane];
  objects = [];
  nextRow = mode.startRow;
  row = 0;
  protection = 0;
  setPhase('playing');
  roundStatus.textContent = mode.record ? 'Đang xuôi dòng.' : 'Đang luyện lái.';
  updateHud();
  spawnRows();
  draw();
  focusRaceAction(canvas);
  frame = requestAnimationFrame(tick);
}

function pause(automatic = false) {
  if (phase !== 'playing') return;
  stopLoop();
  status.textContent = 'Đã tạm dừng';
  summary.textContent = automatic
    ? 'Ván được giữ nguyên khi bạn rời thẻ. Chọn Tiếp tục để xuống sông lại.'
    : 'Quãng đường và số mạng đã được giữ nguyên.';
  setPhase('paused');
  roundStatus.textContent = 'Đã tạm dừng.';
}

function resume() {
  if (phase !== 'paused' || document.hidden || guideDialog?.open) return;
  openAudio();
  setPhase('playing');
  roundStatus.textContent = mode.record ? 'Đang xuôi dòng.' : 'Đang luyện lái.';
  focusRaceAction(canvas, true);
  frame = requestAnimationFrame(tick);
}

function togglePause() {
  if (phase === 'playing') pause(document.hidden);
  else if (phase === 'paused') resume();
}

function steer(step) {
  if (phase !== 'playing') return;
  lane = Math.max(0, Math.min(LANES.length - 1, lane + step));
  controls.sync(phase);
}

const controls = bindLaneControls({
  game,
  canvas,
  laneCount: LANES.length,
  getLane: () => lane,
  moveBy: steer,
  chooseLaneAt: x => steer(Math.round((x - LANES[0]) / (LANES[1] - LANES[0])) - lane),
  togglePause,
});

function setupGuide() {
  const link = game.querySelector('.game-guide-link[href="#game-guide"]');
  const guide = game.querySelector('#game-guide');
  if (!link || !guide) return;

  const modalSupported = typeof guideDialog?.showModal === 'function';
  const scroll = guideDialog?.querySelector('.dua-thuyen-guide-scroll');
  const close = guideDialog?.querySelector('button');
  const placeholder = document.createElement('div');
  placeholder.hidden = true;
  placeholder.setAttribute('aria-hidden', 'true');
  guide.before(placeholder);

  syncGuideTrigger = () => {
    if (modalSupported && (phase === 'playing' || phase === 'paused')) {
      link.setAttribute('aria-haspopup', 'dialog');
    } else {
      link.removeAttribute('aria-haspopup');
    }
  };
  syncGuideTrigger();

  function containBackdrop(event) {
    if (event.target !== guideDialog || event.ctrlKey || event.metaKey || event.touches?.length > 1) return;
    const { clientX, clientY } = event.touches?.[0] ?? event;
    const { left, top, right, bottom } = guideDialog.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) event.preventDefault();
  }

  function restoreGuide() {
    if (guideDialog?.open) return;
    document.removeEventListener('wheel', containBackdrop, true);
    placeholder.after(guide);
    placeholder.hidden = true;
  }

  guideDialog?.addEventListener('close', () => {
    if (guideDialog.open) return;
    restoreGuide();
    if (phase === 'paused' && document.activeElement === pauseButton) {
      focusRaceAction(pauseButton, true);
    }
  });
  guideDialog?.addEventListener('touchmove', containBackdrop, { passive: false });
  guideDialog?.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'p') event.stopPropagation();
  });
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (phase !== 'playing' && phase !== 'paused') return;
    pause();
    // Browsers without dialog still get the original instructions, now safely paused.
    if (!modalSupported) return;

    if (guideDialog.contains(guide)) restoreGuide();
    const style = getComputedStyle(guide);
    placeholder.style.blockSize = guide.getBoundingClientRect().height + 'px';
    placeholder.style.marginBlock = style.marginBlock;
    placeholder.hidden = false;
    scroll.append(guide);
    // Return to the available next action after reading, without resuming by itself.
    pauseButton.focus({ preventScroll: true });
    try {
      guideDialog.showModal();
    } catch {
      restoreGuide();
      link.focus({ preventScroll: true });
      return;
    }
    event.preventDefault();
    document.addEventListener('wheel', containBackdrop, { capture: true, passive: false });
    if (scroll.scrollHeight > scroll.clientHeight + 1) guide.focus({ preventScroll: true });
    else close.focus({ preventScroll: true });
    scroll.scrollTop = 0;
  });
}

document.addEventListener('DOMContentLoaded', setupGuide, { once: true });
startButton.addEventListener('click', start);
restartButton.addEventListener('click', start);
modeSelect.addEventListener('change', updateModeNote);
window.addEventListener('pagehide', () => {
  saveBest();
  pause(true);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveBest();
});

updateModeNote();
setPhase('idle');
updateHud();
draw();
