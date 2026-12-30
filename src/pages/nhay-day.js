import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:nhay-day:best';
const POINTS_PER_JUMP = 10;
const JUMPS_PER_SPEEDUP = 5;
const MAX_TRIPS = 3;
const FIRST_PERIOD = 1560;
const MIN_PERIOD = 650;
const EARLY_WINDOW = 180;
const LATE_WINDOW = 65;
const RECOVERY_TIME = 180;
const JUMP_DURATION = 420;
const GROUND = 246;
const CENTER = 260;
const HAND_Y = 167;

const game = document.querySelector('.nhay-day-game');
const deck = document.querySelector('#rope-deck');
const siteHeader = document.querySelector('.site-header');
const board = document.querySelector('#board');
const court = document.querySelector('#court');
const { ctx, width: COURT_WIDTH, height: COURT_HEIGHT } = setupHiDpiCanvas(court);
const scoreOutput = document.querySelector('#score');
const jumpsOutput = document.querySelector('#jumps');
const tripsOutput = document.querySelector('#trips');
const bestOutput = document.querySelector('#best');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const feedback = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const jumpButton = document.querySelector('#jump');

let best = loadBest();
let jumps = 0;
let trips = 0;
let period = FIRST_PERIOD;
let contactAt;
let inputReadyAt;
let jumpAt;
let jumpedThisTurn;
let turnResolved;
let frameId;
let pausedAt;
let audio;
let shortcutSpaceHeld = false;
let shortcutSpaceRelease;

const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
sky.addColorStop(0, '#122c3a');
sky.addColorStop(1, '#28596b');

function loadBest() {
  try {
    const saved = JSON.parse(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved?.jumps) && saved.jumps >= 0 &&
        Number.isSafeInteger(saved.score) && saved.score >= 0) return saved;
  } catch {}
  return { jumps: 0, score: 0 };
}

function saveBest() {
  const score = jumps * POINTS_PER_JUMP;
  if (jumps <= best.jumps && score <= best.score) return;
  const saved = loadBest();
  best = { jumps: Math.max(best.jumps, saved.jumps, jumps), score: Math.max(best.score, saved.score, score) };
  try {
    writeStorageText(STORAGE_KEY, JSON.stringify(best));
  } catch {}
}

function updateHud() {
  scoreOutput.value = jumps * POINTS_PER_JUMP;
  jumpsOutput.value = jumps;
  tripsOutput.value = trips;
  bestOutput.value = `${best.jumps} lần · ${best.score} điểm`;
}

function openAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(success) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
  const end = start + .15;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(success ? 520 : 250, start);
  oscillator.frequency.exponentialRampToValueAtTime(success ? 800 : 130, end);
  gain.gain.setValueAtTime(.055, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function finish() {
  board.dataset.phase = 'ended';
  restartButton.hidden = false;
  overlay.hidden = false;
  status.textContent = 'Kết thúc ván!';
  summary.textContent = `Qua ${jumps} lần · Vấp ${trips} lần · ${jumps * POINTS_PER_JUMP} điểm`;
  feedback.textContent = '';
  restartButton.focus({ preventScroll: true });
  jumpButton.disabled = true;
}

function resolveTurn(success, message) {
  turnResolved = true;
  if (success) {
    jumps += 1;
    saveBest();
    if (jumps % JUMPS_PER_SPEEDUP === 0) message += ' Dây nhanh hơn!';
  } else {
    trips += 1;
  }
  feedback.textContent = message;
  updateHud();
  beep(success);
  if (trips === MAX_TRIPS) finish();
}

function updateTurn(now) {
  if (jumpedThisTurn && !turnResolved && now >= contactAt) {
    resolveTurn(true, 'Qua dây! +10 điểm.');
  }
  if (now < contactAt + LATE_WINDOW) return;

  if (!turnResolved) resolveTurn(false, 'Vấp! Dây đã qua chân.');
  if (board.dataset.phase !== 'playing') return;

  const speedups = Math.floor(jumps / JUMPS_PER_SPEEDUP);
  period = MIN_PERIOD + (FIRST_PERIOD - MIN_PERIOD) * .83 ** speedups;
  inputReadyAt = contactAt + RECOVERY_TIME;
  contactAt = Math.max(contactAt + period, now + EARLY_WINDOW);
  jumpedThisTurn = false;
  turnResolved = false;
}

function jump() {
  if (board.dataset.phase !== 'playing' || document.hidden) return;
  const now = performance.now();
  updateTurn(now);
  if (board.dataset.phase !== 'playing' || turnResolved || jumpedThisTurn || now < inputReadyAt) return;

  jumpAt = now;
  jumpedThisTurn = true;
  if (now < contactAt - EARLY_WINDOW) {
    resolveTurn(false, 'Vấp! Bạn nhảy sớm quá.');
  } else if (now >= contactAt) {
    resolveTurn(true, 'Qua dây! +10 điểm.');
  }
}

function drawRope(angle, lift, inWindow) {
  const ropeY = HAND_Y + (GROUND - HAND_Y) * Math.cos(angle);
  const handY = HAND_Y - lift;
  const spread = 80 + 32 * Math.abs(Math.sin(angle));
  ctx.beginPath();
  ctx.moveTo(CENTER - 54, handY);
  ctx.bezierCurveTo(
    CENTER - spread, handY + (ropeY - handY) / .75,
    CENTER + spread, handY + (ropeY - handY) / .75,
    CENTER + 54, handY
  );
  ctx.strokeStyle = inWindow ? '#ffdb8c' : '#f6aa68';
  ctx.lineWidth = inWindow ? 6 : 4;
  ctx.stroke();
}

function drawJumper(lift, jumpProgress) {
  ctx.save();
  ctx.translate(CENTER, GROUND - lift);
  const bend = Math.sin(Math.PI * jumpProgress);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = '#c0e8f2';
  ctx.lineWidth = 11;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 9, -53);
    ctx.lineTo(side * (11 + bend * 9), -29 - bend * 9);
    ctx.lineTo(side * 14, -6 - bend * 10);
    ctx.lineTo(side * 22, -6 - bend * 10);
    ctx.stroke();
  }

  ctx.strokeStyle = '#66dec9';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-54, HAND_Y - GROUND);
  ctx.lineTo(-33, -68);
  ctx.lineTo(-14, -87);
  ctx.lineTo(14, -87);
  ctx.lineTo(33, -68);
  ctx.lineTo(54, HAND_Y - GROUND);
  ctx.stroke();

  ctx.fillStyle = '#38c7b0';
  ctx.beginPath();
  ctx.roundRect(-23, -98, 46, 50, 14);
  ctx.fill();
  ctx.fillStyle = '#ffdbac';
  ctx.beginPath();
  ctx.ellipse(0, -116, 19, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#182c46';
  ctx.beginPath();
  ctx.ellipse(-3, -129, 18, 10, -.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-8, -116, 3, 4);
  ctx.fillRect(6, -116, 3, 4);
  ctx.restore();
}

function draw(now) {
  const untilContact = contactAt - now;
  const angle = -untilContact / period * Math.PI * 2;
  const progress = Math.min(1, Math.max(0, (now - jumpAt) / JUMP_DURATION));
  const lift = Math.sin(Math.PI * progress) * 54;
  const inWindow = !turnResolved && untilContact <= EARLY_WINDOW && untilContact >= -LATE_WINDOW;

  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, COURT_WIDTH, GROUND);
  ctx.fillStyle = '#153644';
  ctx.fillRect(0, GROUND, COURT_WIDTH, COURT_HEIGHT - GROUND);
  ctx.fillStyle = '#407589';
  ctx.fillRect(0, GROUND, COURT_WIDTH, 2);

  ctx.fillStyle = '#102837';
  ctx.beginPath();
  ctx.ellipse(CENTER, GROUND + 8, 42 - lift / 4, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (inWindow) {
    ctx.fillStyle = '#ffdb8c';
    ctx.fillRect(CENTER - 28, GROUND + 17, 56, 4);
  }
  if (Math.sin(angle) >= 0) drawRope(angle, lift, inWindow);
  drawJumper(lift, progress);
  if (Math.sin(angle) < 0) drawRope(angle, lift, inWindow);
}

function frame(now) {
  updateTurn(now);
  draw(now);
  if (board.dataset.phase === 'playing') frameId = requestAnimationFrame(frame);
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

function start() {
  openAudio();
  jumps = trips = 0;
  period = FIRST_PERIOD;
  inputReadyAt = -Infinity;
  jumpAt = -Infinity;
  jumpedThisTurn = turnResolved = false;
  updateHud();
  feedback.textContent = 'Canh lúc vạch sáng để nhảy.';
  board.dataset.phase = 'playing';
  startButton.hidden = true;
  restartButton.hidden = true;
  overlay.hidden = true;
  jumpButton.disabled = false;
  jumpButton.focus({ preventScroll: true });
  // Restore the complete play deck before beginning the first rope turn.
  showPlayDeck();
  contactAt = performance.now() + 1250;
  frameId = requestAnimationFrame(frame);
}

startButton.addEventListener('click', start);
restartButton.addEventListener('click', start);
jumpButton.addEventListener('click', event => {
  if (shortcutSpaceRelease && event.detail === 0) {
    shortcutSpaceRelease = undefined;
    return;
  }
  jump();
});
jumpButton.addEventListener('keyup', event => {
  if (event.code !== 'Space' || !shortcutSpaceHeld) return;
  shortcutSpaceHeld = false;
  // Only this Space release can generate the click to ignore. While it is
  // held, other native actions (such as Enter) must still work.
  shortcutSpaceRelease = event;
  setTimeout(() => {
    if (shortcutSpaceRelease === event) shortcutSpaceRelease = undefined;
  }, 0);
});
jumpButton.addEventListener('blur', () => {
  shortcutSpaceHeld = false;
  shortcutSpaceRelease = undefined;
});
court.addEventListener('pointerdown', event => {
  if (event.isPrimary && event.button === 0) jump();
});
document.addEventListener('keydown', event => {
  if (event.target === jumpButton && event.code === 'Enter') shortcutSpaceRelease = undefined;
  if (event.code !== 'Space' || board.dataset.phase !== 'playing' || event.defaultPrevented ||
      event.target.closest('button:not(#jump), a, input, textarea, select, [contenteditable]')) return;
  if (event.ctrlKey || event.altKey || event.metaKey) {
    // Releasing the modifier before Space can produce a click with no modifier
    // flags. Remember the keydown without canceling the browser's shortcut.
    if (event.target === jumpButton) shortcutSpaceHeld = true;
    return;
  }
  if (event.repeat && shortcutSpaceHeld) return;
  shortcutSpaceHeld = false;
  shortcutSpaceRelease = undefined;
  event.preventDefault();
  if (!event.repeat) jump();
});

document.addEventListener('visibilitychange', () => {
  if (board.dataset.phase !== 'playing') return;
  const now = performance.now();
  if (document.hidden) {
    pausedAt = now;
    cancelAnimationFrame(frameId);
  } else if (pausedAt !== undefined) {
    const pause = now - pausedAt;
    contactAt += pause;
    inputReadyAt += pause;
    jumpAt += pause;
    pausedAt = undefined;
    frameId = requestAnimationFrame(frame);
  }
});

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  if (board.dataset.phase === 'playing' && (fullscreen || wasFullscreen)) requestAnimationFrame(showPlayDeck);
  wasFullscreen = fullscreen;
});

updateHud();
contactAt = FIRST_PERIOD / 4;
jumpAt = -Infinity;
draw(0);
