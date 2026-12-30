import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:hung-mua:best';
const GAME_MS = 60_000;
const BUCKET_HALF_WIDTH = .09;
const BUCKET_SPEED = .95;

const playArea = document.querySelector('#play-area');
const livePanels = [playArea, ...document.querySelectorAll('.hung-mua-hud')];
const field = document.querySelector('#field');
const dropLayer = document.querySelector('#drops');
const bucket = document.querySelector('#bucket');
const impact = document.querySelector('#catch-impact');
const button = document.querySelector('#start');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const scoreOutput = document.querySelector('#score');
const timeOutput = document.querySelector('#time');
const caughtOutput = document.querySelector('#caught');
const bestOutput = document.querySelector('#best');

const heldKeys = new Set();
const drops = [];
let audio;
let best = readBest();
let score = 0;
let caught = 0;
let strikes = 0;
let bucketX = .5;
let deadline = 0;
let previousFrame = 0;
let nextDropAt = 0;
let dropsUntilBolt = 0;
let impactTimer;

function readBest() {
  try {
    const saved = readStorageText(STORAGE_KEY);
    if (saved !== null && Number.isSafeInteger(Number(saved))) return Number(saved);
  } catch {}
  return null;
}

function unlockAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;

  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

function beep(isBolt) {
  if (audio?.state !== 'running') return;

  const now = audio.currentTime;
  const end = now + (isBolt ? .18 : .09);
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = isBolt ? 'triangle' : 'sine';
  oscillator.frequency.setValueAtTime(isBolt ? 180 : 740, now);
  oscillator.frequency.exponentialRampToValueAtTime(isBolt ? 85 : 990, end);
  gain.gain.setValueAtTime(.07, now);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(end);
}

function moveBucket(x) {
  bucketX = Math.max(BUCKET_HALF_WIDTH, Math.min(1 - BUCKET_HALF_WIDTH, x));
  bucket.style.left = `${bucketX * 100}%`;
}

function spawnDrop(now, progress) {
  const isBolt = dropsUntilBolt === 0;
  if (isBolt) {
    dropsUntilBolt = 5 + Math.floor(Math.random() * 5);
  } else {
    dropsUntilBolt--;
  }

  const x = .03 + Math.random() * .94;
  const element = document.createElement('span');
  element.className = isBolt ? 'hung-mua-bolt' : 'hung-mua-drop';
  element.style.left = `${x * 100}%`;
  dropLayer.append(element);
  drops.push({ element, x, isBolt, bornAt: now, travelMs: 2050 - 1270 * progress });
}

function dropIntervalAt(time) {
  const progress = 1 - (deadline - time) / GAME_MS;
  return 540 - 345 * progress;
}

function catchDrop(isBolt) {
  if (isBolt) {
    strikes++;
    score -= 10;
  } else {
    caught++;
    score += 10;
    caughtOutput.value = caught;
  }
  scoreOutput.value = score;
  clearTimeout(impactTimer);
  impact.textContent = isBolt ? '−10' : '+10';
  impact.dataset.kind = isBolt ? 'bolt' : 'drop';
  impact.hidden = false;
  impactTimer = setTimeout(() => { impact.hidden = true; }, 420);
  beep(isBolt);
}

function finishGame() {
  heldKeys.clear();
  clearTimeout(impactTimer);
  impact.hidden = true;
  drops.length = 0;
  dropLayer.replaceChildren();

  const saved = readBest();
  best = Math.max(score, best ?? score, saved ?? score);
  if (best !== saved) {
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
  }
  bestOutput.value = best;

  playArea.dataset.phase = 'finished';
  status.textContent = 'Hết giờ!';
  summary.textContent = `Tổng điểm ${score} · Số giọt hứng được ${caught} · Số lần dính sét ${strikes} · Kỷ lục ${best}`;
  button.textContent = 'Chơi lại';
  button.hidden = false;
  if (document.activeElement === field) button.focus({ preventScroll: true });
}

function tick(now) {
  // The first animation timestamp can predate the click that started the run.
  const frameTime = Math.min(Math.max(now, previousFrame), deadline);
  const direction = Number(heldKeys.has('ArrowRight')) - Number(heldKeys.has('ArrowLeft'));
  if (direction) {
    const elapsed = Math.min(frameTime - previousFrame, 50) / 1000;
    moveBucket(bucketX + direction * elapsed * BUCKET_SPEED);
  }
  previousFrame = frameTime;

  for (let i = drops.length - 1; i >= 0; i--) {
    const { element, x, isBolt, bornAt, travelMs } = drops[i];
    const fall = (frameTime - bornAt) / travelMs;
    if (fall < 1) {
      element.style.top = `${fall * 100}%`;
      continue;
    }

    if (Math.abs(x - bucketX) <= BUCKET_HALF_WIDTH) catchDrop(isBolt);
    element.remove();
    drops.splice(i, 1);
  }

  const remaining = deadline - frameTime;
  const timeLabel = `${Math.ceil(remaining / 1000)} giây`;
  if (timeOutput.value !== timeLabel) timeOutput.value = timeLabel;
  if (remaining === 0) {
    finishGame();
    return;
  }

  if (frameTime >= nextDropAt) {
    const followingDropAt = nextDropAt + dropIntervalAt(nextDropAt);
    // Keep the scheduled beat through ordinary frame delays, but after a
    // missed interval resume from this frame rather than replaying unseen rain.
    nextDropAt = frameTime < followingDropAt ? followingDropAt : frameTime + dropIntervalAt(frameTime);
    // A drop always begins its original flight on the frame that shows it.
    spawnDrop(frameTime, 1 - remaining / GAME_MS);
  }
  requestAnimationFrame(tick);
}

function restorePlayView() {
  if (!window.scrollY || document.fullscreenElement) return;
  const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
  const needsReset = livePanels.some(panel => {
    const { top, bottom } = panel.getBoundingClientRect();
    return top < headerBottom || bottom > window.innerHeight;
  });
  // A partially scrolled Start must not run the timer with the controls offscreen.
  if (needsReset) window.scrollTo({ top: 0, behavior: 'instant' });
}

function startGame() {
  unlockAudio();
  score = 0;
  caught = 0;
  strikes = 0;
  scoreOutput.value = 0;
  caughtOutput.value = 0;
  timeOutput.value = '60 giây';
  moveBucket(.5);
  dropsUntilBolt = 5 + Math.floor(Math.random() * 5);

  const now = performance.now();
  previousFrame = now;
  nextDropAt = now;
  deadline = now + GAME_MS;
  playArea.dataset.phase = 'playing';
  status.textContent = 'Đang chơi';
  summary.textContent = '';
  button.hidden = true;
  restorePlayView();
  field.focus({ preventScroll: true });
  requestAnimationFrame(tick);
}

function aimAtPointer(event) {
  const { left, width } = field.getBoundingClientRect();
  moveBucket((event.clientX - left) / width);
}

button.addEventListener('click', startGame);

field.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'playing' || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

  event.preventDefault();
  if (heldKeys.has(event.key)) return;
  heldKeys.add(event.key);
  moveBucket(bucketX + (event.key === 'ArrowLeft' ? -.035 : .035));
});
field.addEventListener('keyup', event => heldKeys.delete(event.key));
field.addEventListener('blur', () => heldKeys.clear());
window.addEventListener('blur', () => heldKeys.clear());

field.addEventListener('pointerdown', event => {
  if (playArea.dataset.phase !== 'playing' || !event.isPrimary || event.button !== 0) return;
  field.setPointerCapture(event.pointerId);
  aimAtPointer(event);
});
field.addEventListener('pointermove', event => {
  if (playArea.dataset.phase === 'playing' && field.hasPointerCapture(event.pointerId)) aimAtPointer(event);
});

field.style.setProperty('--bucket-width', `${BUCKET_HALF_WIDTH * 200}%`);
bestOutput.value = best ?? 0;
