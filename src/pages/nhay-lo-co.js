import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:nhay-lo-co:best';
const LIVES = 3;
const JUMP_WINDOW = .58;
const TILE_SPACING = 88;
const TILE_SIZE = 70;
const TRACK_X = 172;
const TRACK_Y = 218;
const VISIBLE_TILES = 8;

const game = document.querySelector('.nhay-lo-co-game');
const siteHeader = document.querySelector('.site-header');
const deck = document.querySelector('.hop-deck');
const playArea = document.querySelector('#play-area');
const canvas = document.querySelector('#track');
const { ctx: context, width, height } = setupHiDpiCanvas(canvas);
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const status = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const distanceOutput = document.querySelector('#distance');
const livesOutput = document.querySelector('#lives');
const bestOutput = document.querySelector('#best');

const background = context.createLinearGradient(0, 0, 0, height);
background.addColorStop(0, '#385363');
background.addColorStop(.55, '#273f50');
background.addColorStop(1, '#1a2a39');

const fallMessages = {
  gap: 'Rơi vào ô trống',
  obstacle: 'Vấp chướng ngại',
};

let round;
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
  best = Math.max(best, saved, round.distance);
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

function beep(from, to, duration) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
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

function fillTrack(tiles) {
  while (tiles.length < VISIBLE_TILES) {
    const roll = Math.random();
    // Chừa một ô an toàn sau mỗi hiểm họa để luôn có chỗ đáp.
    const canAddHazard = tiles.at(-1) === 'safe';
    tiles.push(!canAddHazard || roll >= .46 ? 'safe' : roll < .23 ? 'gap' : 'obstacle');
  }
}

function isPlaying() {
  return playArea.dataset.phase === 'playing';
}

function updateHud() {
  scoreOutput.value = round?.score ?? 0;
  distanceOutput.value = round?.distance ?? 0;
  livesOutput.value = round?.lives ?? LIVES;
  bestOutput.value = best;
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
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
  if (isPlaying()) return;
  unlockAudio();
  best = Math.max(best, loadBest());
  round = {
    score: 0,
    distance: 0,
    lives: LIVES,
    tiles: ['safe', 'safe', 'safe'],
    approachAt: 0,
    motion: null,
  };
  fillTrack(round.tiles);
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  canvas.tabIndex = 0;
  canvas.focus({ preventScroll: true });
  status.textContent = 'Canh viền vàng để nhảy.';
  updateHud();
  showPlayDeck();
  round.approachAt = performance.now();
  paint(round.approachAt);
  requestAnimationFrame(tick);
}

function finishRound() {
  const ownedFocus = document.activeElement === canvas;
  playArea.dataset.phase = 'finished';
  canvas.tabIndex = -1;
  gameStatus.textContent = 'Hết ván!';
  summary.textContent = `Qua ${round.distance} ô · ${round.score} điểm.`;
  status.textContent = 'Hết ván.';
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  // A natural result should not interrupt navigation away from the canvas.
  if (ownedFocus) {
    showPlayDeck();
    restartButton.focus({ preventScroll: true });
  }
  beep(280, 82, .38);
}

function approachProgress(now) {
  const duration = Math.max(500, 1200 / (1 + round.distance / 24));
  return Math.max(0, (now - round.approachAt) / duration);
}

function fall(now, progress, triedToJump) {
  const reason = fallMessages[round.tiles[1]] ?? (triedToJump ? 'Nhảy sớm, hụt ô' : 'Lỡ nhịp, hụt ô');
  round.lives -= 1;
  round.motion = { at: now, duration: 560, scroll: Math.min(1, progress), cells: 0 };
  status.textContent = `${reason}. Mất 1 mạng.`;
  updateHud();
  beep(205, 95, .22);
}

function jump() {
  if (!isPlaying() || round.motion) return;
  const now = performance.now();
  const progress = approachProgress(now);
  if (progress < JUMP_WINDOW || progress >= 1) {
    fall(now, progress, true);
    return;
  }

  const cells = round.tiles[1] === 'safe' ? 1 : 2;
  round.motion = { at: now, duration: cells === 1 ? 260 : 330, scroll: progress, cells };
}

function tick(now) {
  const motion = round.motion;
  if (!motion && approachProgress(now) >= 1) fall(now, 1, false);
  if (motion && now >= motion.at + motion.duration) {
    if (motion.cells) {
      const points = 10 + motion.cells;
      round.tiles.splice(0, motion.cells);
      fillTrack(round.tiles);
      round.score += points;
      round.distance += motion.cells;
      saveBest();
      updateHud();
      status.textContent = `Vượt ${motion.cells} ô, +${points} điểm.`;
      beep(480, 760, .13);
    }
    if (round.lives === 0) finishRound();
    else {
      round.approachAt = now;
      round.motion = null;
    }
  }
  paint(now);
  if (isPlaying()) requestAnimationFrame(tick);
}

function roundedRect(x, y, w, h, radius, fill, stroke) {
  context.beginPath();
  context.roundRect(x, y, w, h, radius);
  if (fill) {
    context.fillStyle = fill;
    context.fill();
  }
  if (stroke) {
    context.strokeStyle = stroke;
    context.stroke();
  }
}

function drawGround(scroll) {
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#1c3040';
  context.fillRect(0, TRACK_Y - 58, width, 116);

  const stripeOffset = ((round?.distance ?? 0) + scroll) * TILE_SPACING % TILE_SPACING;
  context.fillStyle = '#446071';
  for (let x = -stripeOffset; x < width; x += TILE_SPACING) {
    context.fillRect(x, TRACK_Y - 57, 16, 2);
    context.fillRect(x, TRACK_Y + 55, 16, 2);
  }
}

function drawTile(x, type, highlight) {
  const left = x - TILE_SIZE / 2;
  const top = TRACK_Y - TILE_SIZE / 2;
  context.lineWidth = 2;
  if (type === 'gap') {
    context.setLineDash([5, 5]);
    roundedRect(left, top, TILE_SIZE, TILE_SIZE, 8, '#172735', '#75919b');
    context.setLineDash([]);
  } else {
    const obstacle = type === 'obstacle';
    roundedRect(left, top + 5, TILE_SIZE, TILE_SIZE, 8, '#142433');
    roundedRect(left, top, TILE_SIZE, TILE_SIZE, 8,
      obstacle ? '#71484b' : '#32675f', obstacle ? '#f6a78d' : '#8dd5ba');
    context.strokeStyle = obstacle ? '#f6a78d' : '#8dd5ba';
    context.beginPath();
    if (obstacle) {
      context.moveTo(x - 18, TRACK_Y + 12);
      context.lineTo(x - 7, TRACK_Y - 12);
      context.lineTo(x, TRACK_Y + 1);
      context.lineTo(x + 7, TRACK_Y - 12);
      context.lineTo(x + 18, TRACK_Y + 12);
      context.closePath();
      context.fillStyle = '#f6a78d';
      context.fill();
    } else {
      context.arc(x, TRACK_Y, 9, 0, 2 * Math.PI);
      context.stroke();
    }
  }

  if (highlight) {
    context.lineWidth = 4;
    roundedRect(left - 4, top - 4, TILE_SIZE + 8, TILE_SIZE + 8, 11, null, '#ffe08d');
  }
}

function drawPlayer(x, lift, fallProgress) {
  context.save();
  context.translate(x, TRACK_Y + 10 - lift);
  context.rotate(fallProgress * 1.4);
  context.globalAlpha = 1 - fallProgress;
  context.lineWidth = 3;
  context.strokeStyle = '#fff1ca';
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(-2, -12);
  context.lineTo(-13, -2);
  context.moveTo(6, -7);
  context.lineTo(14, 4);
  context.lineTo(22, 4);
  context.stroke();
  roundedRect(-10, -33, 25, 25, 8, '#f9c873', '#fff1ca');
  context.beginPath();
  context.arc(6, -45, 11, 0, 2 * Math.PI);
  context.fillStyle = '#fff1ca';
  context.fill();
  context.fillStyle = '#223547';
  context.fillRect(10, -47, 3, 4);
  context.restore();
}

function drawTiming(progress, inWindow) {
  const barX = 220;
  const barWidth = 200;
  const barY = 298;
  const windowX = barX + JUMP_WINDOW * barWidth;
  roundedRect(barX, barY, barWidth, 8, 4, '#152634');
  roundedRect(windowX, barY, barWidth * (1 - JUMP_WINDOW), 8, 4, '#ffe08d');
  roundedRect(barX + progress * barWidth - 4, barY - 4, 8, 16, 4, '#fff8e5', '#223547');
  context.font = 'bold 30px system-ui, sans-serif';
  context.textAlign = 'center';
  context.fillStyle = inWindow ? '#ffe08d' : '#e0e9ec';
  context.fillText(inWindow ? 'Nhảy!' : 'Canh nhịp', width / 2, 114);
}

function paint(now) {
  const tiles = round?.tiles ?? ['safe', 'safe', 'safe', 'gap', 'safe', 'obstacle', 'safe'];
  const motion = round?.motion;
  const progress = round ? Math.min(1, approachProgress(now)) : 0;
  const inWindow = !motion && progress >= JUMP_WINDOW && progress < 1;
  let scroll = progress;
  let playerPosition = 0;
  let lift = 0;
  let fallProgress = 0;
  if (motion) {
    const animation = Math.min(1, Math.max(0, (now - motion.at) / motion.duration));
    if (motion.cells) {
      playerPosition = motion.cells * animation;
      scroll = motion.scroll + (motion.cells - motion.scroll) * animation;
      lift = Math.sin(Math.PI * animation) * (motion.cells === 1 ? 44 : 68);
    } else {
      fallProgress = Math.min(1, animation * 1.6);
      playerPosition = .8 * fallProgress;
      lift = -30 * fallProgress;
      scroll = motion.scroll * (1 - animation);
    }
  }

  drawGround(scroll);
  for (const [index, tile] of tiles.entries()) {
    drawTile(TRACK_X + (index - scroll) * TILE_SPACING, tile, index === 1 && inWindow);
  }
  drawPlayer(TRACK_X + (playerPosition - scroll) * TILE_SPACING, lift, fallProgress);
  if (isPlaying() && !motion) drawTiming(progress, inWindow);
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
document.addEventListener('fullscreenchange', () => {
  if (isPlaying()) requestAnimationFrame(showPlayDeck);
});

canvas.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey || !isPlaying()) return;
  event.preventDefault();
  if (!event.repeat) jump();
});

canvas.addEventListener('pointerdown', event => {
  if (!isPlaying() || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  jump();
});

updateHud();
paint(0);
