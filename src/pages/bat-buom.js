import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import '../features/shared/game-common.js';
import { restoreLibraryReturn } from '../features/catalog/return-link.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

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
const WING_SHADES = { '#ff9db8': '#b85983', '#aa98ff': '#685aae', '#7ae3cd': '#31867b' };
const IMPACT_MS = 125;

const board = document.querySelector('#board');
const { ctx, width, height } = setupHiDpiCanvas(board);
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
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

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
let impact;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest() {
  const saved = loadBest();
  best = Math.max(best, saved, score);
  if (best > saved) {
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
  }
}

function openAudio() {
  const AudioContext = getAudioContextConstructor();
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

const INK = '#24303c';
function inkShape(surface, path, fill, stroke = INK, weight = 1.65) {
  const shape = new Path2D(path);
  surface.lineJoin = surface.lineCap = 'round';
  if (fill) {
    surface.fillStyle = fill;
    surface.fill(shape);
  }
  if (stroke) {
    surface.strokeStyle = stroke;
    surface.lineWidth = weight;
    surface.stroke(shape);
  }
}

function makeSprite(paint) {
  // Cache the cel artwork once; the existing simulation only transforms/blits it.
  const image = document.createElement('canvas');
  image.width = image.height = 112;
  const surface = image.getContext('2d');
  surface.setTransform(2, 0, 0, 2, 56, 56);
  paint(surface);
  return image;
}

const butterflySprites = new Map(BUTTERFLY_COLORS.map(color => [color, makeSprite(surface => {
  for (const side of [-1, 1]) {
    surface.save();
    surface.scale(side, 1);
    inkShape(surface, 'M1 0Q8-18 18-19Q26-18 24-9Q23-2 18 2Q24 4 21 11L19 15Q18 19 13 17Q7 19 3 11Z', WING_SHADES[color]);
    inkShape(surface, 'M3 0Q13-17 20-15Q23-14 21-7Q18-1 10 3Q16 2 19 6Q18 11 15 13Q8 14 4 8Z', color, null);
    inkShape(surface, 'M9-5Q12-11 17-11M10 8L13 10', null, '#fff1d1', 2.2);
    surface.restore();
  }
  inkShape(surface, 'M-2-7Q-3-12-6-14M2-7Q3-12 6-14', null, '#fff1d1', 1.8);
  inkShape(surface, 'M0-10Q4-8 3-1L2 10Q0 15-2 10L-3-1Q-4-8 0-10Z', '#5a394e');
})]));

const beeWings = makeSprite(surface => {
  inkShape(surface, 'M0-4Q-14-4-16-13Q-16-20-9-18Q-4-17 0-8Q3-19 10-20Q16-20 14-13Q12-6 0-4Z', '#cedeea');
  inkShape(surface, 'M-12-15L-5-9M10-16L5-9', null, '#f6f2de', 1.4);
});
const beeBody = makeSprite(surface => {
  inkShape(surface, 'M-15-2L-23 4L-16 7Q-9 15 1 14Q12 13 17 6L17-3Q8-12-3-9Q-11-9-15-2Z', '#d28036');
  inkShape(surface, 'M-15 1Q-9-10 6-7L12-3L10 4Q-2 9-15 5Z', '#ffc85d', null);
  inkShape(surface, 'M-8-6Q-6 4-11 10M1-8Q6 3 1 13', null, INK, 4);
  inkShape(surface, 'M14-6Q21-7 23-1Q25 5 20 9Q13 12 9 5Q8-2 14-6Z', '#544451');
  inkShape(surface, 'M16-2L18 0M17-5Q21-11 24-10', null, '#fff1d1', 1.9);
});

function drawSprite(surface, sprite) {
  surface.drawImage(sprite, -28, -28, 56, 56);
}

function drawImpact(now) {
  if (!impact || now >= impact.until) return;
  const progress = reducedMotion.matches ? 0 : 1 - (impact.until - now) / IMPACT_MS;
  ctx.save();
  ctx.translate(impact.x, impact.y);
  const radius = 14 + 7 * progress;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = impact.bee ? '#ffae92' : '#eaf8ca';
  ctx.beginPath();
  if (impact.bee) {
    // Crossed strokes read as a mistake without depending on color.
    ctx.moveTo(-radius * .52, -radius * .52);
    ctx.lineTo(radius * .52, radius * .52);
    ctx.moveTo(radius * .52, -radius * .52);
    ctx.lineTo(-radius * .52, radius * .52);
  } else {
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.moveTo(-radius * .35, 0);
    ctx.lineTo(-radius * .07, radius * .24);
    ctx.lineTo(radius * .38, -radius * .28);
  }
  ctx.stroke();
  ctx.restore();
}

function draw(now) {
  ctx.clearRect(0, 0, width, height);
  for (const insect of insects) {
    const flap = .79 + .21 * Math.sin(now / 32 + insect.phase);
    ctx.save();
    ctx.translate(insect.x, insect.y);
    ctx.rotate(insect.bee ? insect.direction : .28 * Math.cos(insect.direction));
    if (insect.bee) {
      ctx.save();
      ctx.scale(1, flap);
      drawSprite(ctx, beeWings);
      ctx.restore();
      drawSprite(ctx, beeBody);
    } else {
      ctx.scale(flap, 1);
      drawSprite(ctx, butterflySprites.get(insect.color));
    }
    ctx.restore();
  }
  drawImpact(now);
}

function updateHud() {
  scoreOutput.value = String(score);
  livesOutput.value = String(lives);
  bestOutput.value = String(best);
}

function checkClock(now) {
  const remaining = Math.max(0, deadline - now);
  // The first animation timestamp may precede the start click.
  const label = `${Math.ceil(Math.min(remaining, ROUND_MS) / 1000)} giây`;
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
  impact = undefined;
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
  roundStatus.textContent = 'Bắt bướm. Tránh ong.';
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
  if (impact) {
    impact = undefined;
    draw(performance.now());
  }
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
  impact = { x: insect.x, y: insect.y, until: now + IMPACT_MS, bee: insect.bee };
  openAudio();
  if (insect.bee) {
    lives -= 1;
    beep(210, 95, .24);
    roundStatus.textContent = 'Ong · −1 mạng';
  } else {
    score += 10;
    updateBest();
    beep(540, 910, .13);
    roundStatus.textContent = 'Bướm · +10 điểm';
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
restoreLibraryReturn(game.querySelector('.bat-buom-return'));

const guideLink = game.querySelector('.bat-buom-help-link');
const dialog = game.querySelector('#butterfly-help');
const guide = game.querySelector('#game-guide');
if (guideLink && guide && typeof dialog?.showModal === 'function') {
  dialog.querySelector('header').prepend(guide.querySelector('h2'));
  dialog.append(guide);
  guideLink.setAttribute('aria-haspopup', 'dialog');
  guideLink.setAttribute('aria-controls', dialog.id);
  function containBackdrop(event) {
    if (event.target !== dialog || event.ctrlKey || event.metaKey || event.touches?.length > 1) return;
    const { clientX, clientY } = event.touches?.[0] ?? event;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) event.preventDefault();
  }
  dialog.addEventListener('touchmove', containBackdrop, { passive: false });
  function openGuide() {
    if (dialog.open) return;
    guideLink.focus({ preventScroll: true });
    dialog.showModal();
    dialog.scrollTop = 0;
    document.addEventListener('wheel', containBackdrop, { capture: true, passive: false });
  }
  dialog.addEventListener('close', () => {
    if (!dialog.open) document.removeEventListener('wheel', containBackdrop, true);
  });
  guideLink.addEventListener('click', event => {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    openGuide();
  });
  if (['#game-guide', '#game-hint'].includes(location.hash)) openGuide();
}
updateHud();
