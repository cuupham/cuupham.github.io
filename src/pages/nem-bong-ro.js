import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Giữ nguyên khóa cũ để không làm mất kỷ lục đã có.
const STORAGE_KEY = 'tobirift:nem-bong-ro:best';
const SHOT_COUNT = 10;
const GRAVITY = 460;
const BALL_RADIUS = 9;
const FLOOR_Y = 282;
const THROW_Y = 242;
const RIM_LEFT = 416;
const RIM_RIGHT = 460;
const RIM_Y = 128;
const AIM_PREVIEW = { classic: { step: .029, maxDots: 7 }, practice: { step: .075, maxDots: 30 } };
const RIM_CENTER = (RIM_LEFT + RIM_RIGHT) / 2;
const THROW_POSITIONS = [54, 79, 104, 129, 154, 179, 204, 229, 254, 279, 304];
const RELEASE_SECONDS = .22;

const deck = document.querySelector('#basket-deck');
const intro = document.querySelector('.nem-bong-ro-intro');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const canvas = document.querySelector('#court');
const context = canvas.getContext('2d');
const { width, height } = canvas;
const density = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
canvas.width = Math.round(width * density);
canvas.height = Math.round(height * density);
context.scale(canvas.width / width, canvas.height / height);
const overlay = document.querySelector('#game-overlay');
const toolbarRestart = document.querySelector('[data-game-restart="restart"]');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const challengeOpening = summary.textContent;
const shotFeedback = document.querySelector('#shot-feedback');
const shotContext = document.querySelector('#shot-context');
const aimAnnouncement = document.querySelector('#aim-announcement');
const shotValue = document.querySelector('#shot-value');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const shootButton = document.querySelector('#shoot');
const controls = document.querySelector('#shot-controls');
const modeSelect = document.querySelector('#basket-mode');
const finishPracticeButton = document.querySelector('#finish-practice');
const angle = document.querySelector('#angle');
const angleOutput = document.querySelector('#angle-value');
const power = document.querySelector('#power');
const powerOutput = document.querySelector('#power-value');
const aimSteppers = [...controls.querySelectorAll('[data-aim-step]')].map(button => ({
  button, slider: document.getElementById(button.dataset.aim), step: Number(button.dataset.aimStep),
}));
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const hitsOutput = document.querySelector('#hits');
const bestOutput = document.querySelector('#best');
const guide = document.querySelector('#game-guide');
const guideTrigger = document.querySelector('.nem-bong-ro-mode .game-guide-link');
const guideHome = guideTrigger?.parentElement;
const guideRail = document.querySelector('#basket-help-rail');
const guideStrip = document.querySelector('.nem-bong-ro-hud');
const helpDialog = document.querySelector('#basket-help');

const court = document.createElement('canvas');
court.width = canvas.width;
court.height = canvas.height;

let positionIndex = 5;
let shotNumber = 1;
let score = 0;
let hits = 0;
let best = loadBest();
let audio;
let flight;
let animationFrame;
let practice = false;
let completedShots = 0;
let aimDotRadius = 2.5;
let art;
let pendingArt;

function validRecord(value) {
  return Number.isInteger(value) && value >= 0 && value <= SHOT_COUNT * 3;
}
function loadBest() {
  return readGameScore(STORAGE_KEY, validRecord);
}
function saveBest() {
  if (practice) return;
  writeGameRecord(STORAGE_KEY, score, validRecord);
  best = Math.max(best, loadBest(), score);
  bestOutput.value = best;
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

function pointsForPosition(x) {
  const distance = RIM_CENTER - x;
  if (distance >= 300) return 3;
  if (distance >= 220) return 2;
  return 1;
}

function readAim() {
  const radians = angle.valueAsNumber * Math.PI / 180;
  const speed = 220 + 3 * power.valueAsNumber;
  return {
    x: THROW_POSITIONS[positionIndex],
    vx: speed * Math.cos(radians),
    vy: speed * Math.sin(radians),
  };
}

function ballAt({ x, vx, vy }, seconds) {
  return {
    x: x + vx * seconds,
    y: THROW_Y - vy * seconds + GRAVITY * seconds ** 2 / 2,
  };
}

function descendingTime(vy, y) {
  const discriminant = vy ** 2 + 2 * GRAVITY * (y - THROW_Y);
  return discriminant > 0 ? (vy + Math.sqrt(discriminant)) / GRAVITY : Infinity;
}

function strokeLine(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawCourt() {
  const ctx = court.getContext('2d');
  ctx.setTransform(court.width / width, 0, 0, court.height / height, 0, 0);
  if (art) {
    art.drawMangaCourt(ctx, { width, height, floorY: FLOOR_Y, rimLeft: RIM_LEFT, rimRight: RIM_RIGHT, rimY: RIM_Y });
    return;
  }
  const wall = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  wall.addColorStop(0, '#142842');
  wall.addColorStop(1, '#294662');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, FLOOR_Y);

  ctx.fillStyle = '#ffffff0e';
  ctx.strokeStyle = '#a7bdcf38';
  ctx.lineWidth = 2;
  for (let x = 88; x <= 344; x += 128) {
    ctx.fillRect(x, 45, 88, 63);
    ctx.strokeRect(x, 45, 88, 63);
    strokeLine(ctx, x + 44, 45, x + 44, 108);
  }
  ctx.fillRect(0, FLOOR_Y - 15, width, 15);

  ctx.fillStyle = '#a57050';
  ctx.fillRect(0, FLOOR_Y, width, height - FLOOR_Y);
  ctx.fillStyle = '#dfa671';
  ctx.fillRect(0, FLOOR_Y, width, 4);
  ctx.strokeStyle = '#633e34';
  ctx.lineWidth = 1;
  strokeLine(ctx, 0, 298, width, 298);
  for (let x = 34; x < width; x += 80) {
    strokeLine(ctx, x, FLOOR_Y + 4, x + 8, 298);
    strokeLine(ctx, x + 42, 298, x + 48, height);
  }

  ctx.fillStyle = '#6e91ad';
  ctx.fillRect(480, 104, 8, FLOOR_Y - 104);
  ctx.fillRect(464, 102, 21, 9);
  ctx.fillStyle = '#d7e7ec';
  ctx.fillRect(459, 67, 8, RIM_Y - 62);

  ctx.strokeStyle = '#d7e7ec';
  const netBottom = RIM_Y + 25;
  for (let i = 0; i <= 4; i++) {
    strokeLine(ctx, RIM_LEFT + i * 11, RIM_Y, RIM_CENTER - 12 + i * 6, netBottom);
  }
  strokeLine(ctx, RIM_LEFT + 3, RIM_Y + 8, RIM_RIGHT - 3, RIM_Y + 8);
  strokeLine(ctx, RIM_LEFT + 7, RIM_Y + 17, RIM_RIGHT - 7, RIM_Y + 17);
  strokeLine(ctx, RIM_CENTER - 12, netBottom, RIM_CENTER + 12, netBottom);
  ctx.strokeStyle = '#ff9a58';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  strokeLine(ctx, RIM_LEFT, RIM_Y, RIM_RIGHT, RIM_Y);
}

function drawBall({ x, y }, seconds) {
  if (art) {
    art.drawMangaBall(context, {
      x, y, radius: BALL_RADIUS, rotation: reducedMotion.matches ? 0 : seconds * 7,
    });
    return;
  }
  context.save();
  context.translate(x, y);
  context.beginPath();
  context.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
  context.fillStyle = '#ff9a58';
  context.fill();
  context.strokeStyle = '#582b24';
  context.lineWidth = 1.5;
  context.stroke();
  strokeLine(context, -BALL_RADIUS, 0, BALL_RADIUS, 0);
  context.beginPath();
  context.moveTo(0, -BALL_RADIUS);
  context.bezierCurveTo(-6, -4, -6, 4, 0, BALL_RADIUS);
  context.moveTo(0, -BALL_RADIUS);
  context.bezierCurveTo(6, -4, 6, 4, 0, BALL_RADIUS);
  context.stroke();
  context.restore();
}

function render(seconds = 0) {
  context.drawImage(court, 0, 0, width, height);
  const x = THROW_POSITIONS[positionIndex];
  if (art) {
    art.drawMangaPlayer(context, {
      x, floorY: FLOOR_Y, throwY: THROW_Y, seconds, reducedMotion: reducedMotion.matches,
      phase: flight ? (seconds < RELEASE_SECONDS ? 'release' : 'follow') : 'ready',
    });
  }
  context.fillStyle = '#ffe0aa';
  context.fillRect(x - 12, FLOOR_Y - 3, 24, 3);
  if (!flight && playArea.dataset.phase === 'playing') {
    const aim = readAim();
    const { step, maxDots } = AIM_PREVIEW[practice ? 'practice' : 'classic'];
    for (let i = 1; i <= maxDots; i++) {
      const dot = ballAt(aim, i * step);
      if (dot.x > width || dot.y >= FLOOR_Y) break;
      if (dot.y < 0) continue;
      context.beginPath();
      context.arc(dot.x, dot.y, aimDotRadius, 0, Math.PI * 2);
      if (art || aimDotRadius > 2.5) {
        context.strokeStyle = '#142842';
        context.lineWidth = 1.5;
        context.stroke();
      }
      context.fill();
    }
  }
  drawBall(flight ? ballAt(flight, seconds) : { x, y: THROW_Y }, seconds);
}

function applyPendingArt() {
  if (flight || !pendingArt) return;
  art = pendingArt;
  pendingArt = undefined;
  drawCourt();
  render();
}

function updateAim() {
  if (aimAnnouncement.textContent) aimAnnouncement.textContent = '';
  angleOutput.value = `${angle.value}°`;
  angle.setAttribute('aria-valuetext', `${angle.value} độ`);
  powerOutput.value = `${power.value}%`;
  power.setAttribute('aria-valuetext', `${power.value} phần trăm`);
  for (const { button, slider, step } of aimSteppers) {
    const limit = step > 0 ? Number(slider.max) : Number(slider.min);
    button.setAttribute('aria-disabled', String(slider.valueAsNumber === limit));
  }
  if (!flight) render();
}

function stepAim(slider, step) {
  if (step > 0) slider.stepUp();
  else slider.stepDown();
  updateAim();
}

function beginShot(message = '') {
  // Lấy vị trí mới trong danh sách, bỏ qua vị trí vừa dùng.
  const next = Math.floor(Math.random() * (THROW_POSITIONS.length - 1));
  positionIndex = next >= positionIndex ? next + 1 : next;
  const points = pointsForPosition(THROW_POSITIONS[positionIndex]);
  const round = practice ? String(shotNumber) : `${shotNumber}/${SHOT_COUNT}`;
  roundOutput.value = round;
  shotValue.textContent = `Vị trí ném ${points} điểm`;
  shotFeedback.textContent = message;
  shotContext.textContent = `Vị trí mới: ${points} điểm.`;
  shootButton.removeAttribute('aria-disabled');
  render();
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement;
  const topEdge = fullscreen ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0);
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  // Keep the score, court, and controls together, even if Start was clicked
  // after scrolling. If the viewport is extremely short, keep the deck top.
  const spaceNeeded = Math.max(0, bottom - window.innerHeight + 4);
  const tuckIntro = compactGuidePlacement() && spaceNeeded > 0
    ? intro.getBoundingClientRect().bottom - topEdge + 2 : 0;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(spaceNeeded, tuckIntro)),
    behavior: 'instant',
  };
  if (fullscreen) fullscreen.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function compactGuidePlacement() {
  return getComputedStyle(deck).getPropertyValue('--basket-compact-guide').trim();
}

function placeGuideTrigger() {
  if (!guideTrigger || !guideHome) return;
  const compactGuide = playArea.dataset.phase !== 'ready' && compactGuidePlacement();
  const compactContainer = compactGuide === 'strip' ? guideStrip :
    compactGuide === 'rail' ? guideRail : null;
  const container = compactContainer ?? guideHome;
  if (guideTrigger.parentElement === container) return;
  const wasFocused = document.activeElement === guideTrigger;
  container.append(guideTrigger);
  if (wasFocused) guideTrigger.focus({ preventScroll: true });
}

function updateOpeningMode() {
  if (playArea.dataset.phase !== 'ready') return;
  summary.textContent = modeSelect.value === 'practice'
    ? 'Ném không giới hạn. Kết quả không lưu kỷ lục.'
    : challengeOpening;
}

function startGame() {
  unlockAudio();
  best = Math.max(best, loadBest());
  bestOutput.value = best;
  completedShots = 0;
  shotNumber = 1;
  practice = modeSelect.value === 'practice';
  flight = undefined;
  score = 0;
  hits = 0;
  scoreOutput.value = score;
  hitsOutput.value = hits;
  angle.value = angle.defaultValue;
  power.value = power.defaultValue;
  playArea.dataset.phase = 'playing';
  shotValue.hidden = false;
  overlay.hidden = true;
  controls.disabled = false;
  finishPracticeButton.hidden = !practice;
  beginShot(practice ? 'Đang luyện, không ghi kỷ lục.' : 'Đang chơi.');
  updateAim();
  placeGuideTrigger();
  canvas.focus({ preventScroll: true });
  showPlayDeck();
}

function finishGame(message, explicitFinish = false) {
  // Disabling the aim controls can drop their focus to the document body.
  // A user-activated Finish is also owned by the game even on browsers that
  // do not move focus to a button on click.
  const previousFocus = document.activeElement;
  const returnFocus = explicitFinish || previousFocus === canvas || controls.contains(previousFocus);
  saveBest();
  playArea.dataset.phase = 'finished';
  controls.disabled = true;
  shotValue.hidden = true;
  finishPracticeButton.hidden = true;
  gameStatus.textContent = practice ? 'Đã kết thúc luyện tập!' : `Đã ném hết ${SHOT_COUNT} lượt!`;
  const record = practice ? 'Không ghi kỷ lục' : `Kỷ lục ${best}`;
  summary.textContent = `Tổng điểm ${score} · Trúng ${hits}/${completedShots} · ${record}`;
  shotFeedback.textContent = message;
  shotContext.textContent = '';
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  const currentFocus = document.activeElement;
  if (returnFocus && [previousFocus, document.body, document.documentElement].includes(currentFocus)) {
    restartButton.focus({ preventScroll: true });
  }
  beep(460, 700, .14, .2);
  beep(700, 920, .18, .34);
}

function resolveShot() {
  const { points, miss } = flight;
  completedShots++;
  flight = undefined;
  const message = points ? `Cú trước · Ném trúng! +${points} điểm.` : `Cú trước · Ném trượt: ${miss}.`;
  if (points) {
    score += points;
    hits++;
    scoreOutput.value = score;
    hitsOutput.value = hits;
    beep(540, 880, .16);
  } else {
    beep(320, 145, .19);
  }

  if (!practice && shotNumber === SHOT_COUNT) {
    finishGame(message);
    applyPendingArt();
    return;
  }
  shotNumber++;
  beginShot(message);
  applyPendingArt();
}

function animate(now) {
  const seconds = Math.min((now - flight.launchedAt) / 1000, flight.endTime);
  render(Math.max(0, seconds));
  if (seconds < flight.endTime) {
    animationFrame = requestAnimationFrame(animate);
  } else {
    resolveShot();
  }
}

function shoot() {
  if (playArea.dataset.phase !== 'playing' || flight) return;
  unlockAudio();
  const aim = readAim();
  // Chỉ tính điểm khi cả bóng lọt qua miệng rổ trên nhánh đi xuống.
  const rimTime = descendingTime(aim.vy, RIM_Y);
  const rimX = aim.x + aim.vx * rimTime;
  const nearEdge = RIM_LEFT + BALL_RADIUS;
  const farEdge = RIM_RIGHT - BALL_RADIUS;
  // Use the same descending crossing and clearance for scoring and feedback.
  // A miss reason describes this path; it does not imply a simulated rim bounce.
  const insideRim = rimX >= nearEdge && rimX <= farEdge;
  let miss = '';
  if (!insideRim) {
    if (!Number.isFinite(rimTime)) miss = 'bóng thấp hơn vành';
    else if (rimX >= RIM_LEFT && rimX <= RIM_RIGHT) miss = 'sát vành, chưa lọt';
    else miss = rimX < nearEdge ? 'bóng rơi trước rổ' : 'bóng bay quá xa';
  }
  const groundTime = descendingTime(aim.vy, FLOOR_Y - BALL_RADIUS);
  const exitTime = (width + BALL_RADIUS - aim.x) / aim.vx;
  flight = {
    ...aim,
    launchedAt: performance.now(),
    endTime: Math.min(groundTime, exitTime),
    points: insideRim ? pointsForPosition(aim.x) : 0,
    miss,
  };
  shootButton.setAttribute('aria-disabled', 'true');
  shotFeedback.textContent = 'Bóng đang bay…';
  shotContext.textContent = '';
  animationFrame = requestAnimationFrame(animate);
}

const arrowControls = {
  ArrowLeft: [angle, -1],
  ArrowRight: [angle, 1],
  ArrowDown: [power, -1],
  ArrowUp: [power, 1],
};

document.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'playing' || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target !== document.body && event.target !== canvas) return;
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    if (!event.repeat) shoot();
    return;
  }
  const adjustment = arrowControls[event.key];
  if (!Array.isArray(adjustment)) return;
  event.preventDefault();
  stepAim(...adjustment);
});

for (const { button, slider, step } of aimSteppers) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    stepAim(slider, step);
    aimAnnouncement.textContent = `${slider.labels[0].textContent}: ${slider.getAttribute('aria-valuetext')}.`;
  });
}

angle.addEventListener('input', updateAim);
power.addEventListener('input', updateAim);
shootButton.addEventListener('click', shoot);
startButton.addEventListener('click', startGame);
restartButton.addEventListener('click', startGame);
modeSelect.addEventListener('change', updateOpeningMode);
if (guide && guideTrigger && typeof helpDialog?.showModal === 'function') {
  helpDialog.querySelector('header').prepend(guide.querySelector('h2'));
  helpDialog.append(guide);
  guideTrigger.setAttribute('aria-haspopup', 'dialog');
  guideTrigger.setAttribute('aria-controls', helpDialog.id);
  function containBackdrop(event) {
    // Native backdrop events can still scroll the document. Limit only
    // gestures outside the panel, without trapping pinch or browser zoom.
    if (event.target !== helpDialog || event.ctrlKey || event.metaKey || event.touches?.length > 1) return;
    const { clientX, clientY } = event.touches?.[0] ?? event;
    const { left, top, right, bottom } = helpDialog.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) event.preventDefault();
  }
  helpDialog.addEventListener('touchmove', containBackdrop, { passive: false });
  function openGuide() {
    if (helpDialog.open) return;
    // Let the native dialog restore its opener synchronously on close.
    // An async close handler must not steal a newer focus on the court.
    guideTrigger.focus({ preventScroll: true });
    helpDialog.showModal();
    document.addEventListener('wheel', containBackdrop, { capture: true, passive: false });
    helpDialog.scrollTop = 0;
  }
  guideTrigger.addEventListener('click', event => {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    openGuide();
  });
  helpDialog.addEventListener('close', () => {
    if (!helpDialog.open) document.removeEventListener('wheel', containBackdrop, true);
  });
  if (location.hash === '#game-guide') openGuide();
}
window.addEventListener('resize', placeGuideTrigger);
finishPracticeButton.addEventListener('click', event => {
  if (!practice || playArea.dataset.phase !== 'playing') return;
  if (animationFrame !== undefined) cancelAnimationFrame(animationFrame);
  flight = undefined;
  render();
  finishGame('Đã dừng ván luyện.', event.isTrusted);
  applyPendingArt();
});

// Keep preview dots discernible on a small court without changing their
// centres, spacing, or how far the classic/practice previews reach.
new ResizeObserver(([entry]) => {
  const displayedWidth = entry.contentRect.width;
  if (!displayedWidth) return;
  aimDotRadius = Math.max(2.5, 2 * width / displayedWidth);
  if (!flight) render();
}).observe(canvas);

bestOutput.value = best;
drawCourt();
render();
updateOpeningMode();
startButton.disabled = false;
toolbarRestart.disabled = false;

// Paint the playable original court first. Apply the optional anime scene
// between throws, so a slow or failed request cannot block or interrupt play.
void import('./nem-bong-ro-art.js?v=cda7d1e53135').then(scene => {
  pendingArt = scene;
  applyPendingArt();
}).catch(() => {});
