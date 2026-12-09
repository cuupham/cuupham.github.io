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
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const toolbarRestartButton = game.querySelector('.game-toolbar > [data-game-restart="restart"]');
const modeSelect = document.querySelector('#boat-mode');
const modeNote = document.querySelector('#boat-mode-note');
const scoreOutput = document.querySelector('#score');
const distanceOutput = document.querySelector('#distance');
const livesOutput = document.querySelector('#lives');
const bestOutput = document.querySelector('#best');
const water = ctx.createLinearGradient(30, 0, 370, 0);
water.addColorStop(0, '#127b87');
water.addColorStop(.48, '#10536b');
water.addColorStop(1, '#14818f');

let mode = MODE.classic;
let phase = 'idle';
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
  ctx.save();
  ctx.setLineDash([8, 14]);
  for (let index = 1; index < LANES.length; index += 1) {
    const divider = (LANES[index - 1] + LANES[index]) / 2;
    line([[divider, 0], [divider, canvas.height]], '#bcf7eb4a', 1);
  }
  ctx.restore();
  for (const object of objects) drawObject(object, objectY(object));
  drawBoat();
}

function updateModeNote() {
  const selectedMode = MODE[modeSelect.value] ?? MODE.classic;
  const detail = selectedMode.record
    ? 'Nước nhanh dần. Có ghi kỷ lục.'
    : 'Nước chậm, ít vật cản. Không ghi kỷ lục.';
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
}

function stopLoop() {
  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = undefined;
  previousTime = undefined;
}

function focusRaceAction(target) {
  target.focus({ preventScroll: true });
  // Only the stacked fallback can put the controls and river on different screens.
  if (getComputedStyle(overlay).position !== 'static') return;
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
  if (phase !== 'paused' || document.hidden) return;
  openAudio();
  setPhase('playing');
  roundStatus.textContent = mode.record ? 'Đang xuôi dòng.' : 'Đang luyện lái.';
  focusRaceAction(canvas);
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
