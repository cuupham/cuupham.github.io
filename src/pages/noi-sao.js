import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { restoreLibraryReturn } from '../features/catalog/return-link.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:noi-sao:best';
const ROUND_SECONDS = 90;
const GOAL = 5;
const POINTS_PER_CONSTELLATION = 100;
const POINTS_PER_SECOND = 5;
const HIT_RADIUS = 44;
const LINK_CUE_MS = 144;
const DIRECTIONS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

const game = document.querySelector('.noi-sao-game');
const deck = game.querySelector('.noi-sao-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const canvas = document.querySelector('#sky');
const { ctx: context, width, height } = setupHiDpiCanvas(canvas);
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const status = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const countOutput = document.querySelector('#constellations');
const timeOutput = document.querySelector('#time-left');
const bestOutput = document.querySelector('#best');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Keep the original pre-game RNG stream. Only flecks on the frame are painted.
const backgroundStars = Array.from({ length: 95 }, () => ({
  x: Math.random() * width,
  y: Math.random() * height,
  size: .6 + Math.random() * 2,
  opacity: .22 + Math.random() * .55,
}));
const backdrop = buildBackdrop();
const starFace = new Path2D('M0-33L10-16Q11-13 15-12L33 0L16 10Q13 11 12 15L0 33L-10 16Q-11 13-15 12L-33 0L-16-10Q-13-11-12-15Z');
const starFacet = new Path2D('M-29 0L-14-10L0-31L-4-13L-11-5Z M29 0L14 10L0 31L4 13L11 5Z');
const starInset = new Path2D('M-15-16Q0-22 15-16Q22 0 15 16Q0 22-15 16Q-22 0-15-16Z');
const palettes = {
  ready: ['#eab875', '#fff1c9', '#18243d', '#fff1c9'],
  linked: ['#66bed4', '#c3f3f2', '#a6e5ea', '#142945'],
  wrong: ['#df7f98', '#ffe1e8', '#42213e', '#ffe1e8'],
};

let round;
let best = loadBest();
let audio;
let frameId;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function saveBest() {
  const saved = loadBest();
  best = Math.max(best, saved, round.score);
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

function createStars() {
  // Mỗi ô có tối đa một sao để vùng chạm không chồng lên nhau.
  const slots = Array.from({ length: 12 }, (_, index) => index);
  const count = 5 + Math.floor(Math.random() * 4);
  return Array.from({ length: count }, (_, index) => {
    const slot = slots.splice(Math.floor(Math.random() * slots.length), 1)[0];
    return {
      number: index + 1,
      slot,
      x: 90 + (slot % 4) * 152 + (Math.random() - .5) * 42,
      y: 94 + Math.floor(slot / 4) * 146 + (Math.random() - .5) * 58,
      wrongUntil: 0,
    };
  });
}

function nextConstellation() {
  round.stars = createStars();
  round.readingOrder = [...round.stars].sort((first, second) => first.slot - second.slot);
  round.linked = 0;
  round.selected = round.stars[0];
  round.nextAt = 0;
  round.pulseUntil = 0;
}

function isPlaying() {
  return playArea.dataset.phase === 'playing';
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge - .25 && bottom <= window.innerHeight + .25) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function ownsGameFocus() {
  return document.fullscreenElement === game || deck.contains(document.activeElement);
}

function startRound() {
  if (isPlaying()) return;
  unlockAudio();
  best = Math.max(best, loadBest());
  round = { completed: 0, score: 0 };
  nextConstellation();
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  canvas.tabIndex = 0;
  status.textContent = 'Đang chơi. Hãy nối sao số 1.';
  canvas.focus({ preventScroll: true });
  showPlayDeck();
  const now = performance.now();
  round.deadline = now + ROUND_SECONDS * 1000;
  updateHud(ROUND_SECONDS);
  draw(now);
  frameId = requestAnimationFrame(tick);
}

function finishRound(won, now) {
  const revealResult = ownsGameFocus();
  cancelAnimationFrame(frameId);
  const remainingSeconds = Math.floor(Math.max(0, round.deadline - now) / 1000);
  const bonus = won ? remainingSeconds * POINTS_PER_SECOND : 0;
  round.score += bonus;
  saveBest();
  playArea.dataset.phase = 'finished';
  canvas.tabIndex = -1;
  gameStatus.textContent = won ? 'Bạn thắng!' : 'Hết giờ!';
  summary.textContent = won ? `${bonus} điểm thưởng thời gian.` : '';
  status.textContent = `${gameStatus.textContent} ${round.score} điểm.`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  if (revealResult) {
    restartButton.focus({ preventScroll: true });
    showPlayDeck();
  }
  updateHud(remainingSeconds);
  draw(now);
  if (won) {
    beep(660, 880, .16, .24);
    beep(880, 1320, .32, .39);
  } else {
    beep(290, 110, .34);
  }
}

function tick(now) {
  if (!isPlaying()) return;
  if (now >= round.deadline) {
    finishRound(false, now);
    return;
  }
  updateClock(Math.ceil((round.deadline - now) / 1000));

  if (round.nextAt && now >= round.nextAt) {
    nextConstellation();
    status.textContent = `Chòm sao ${round.completed + 1}. Hãy nối sao số 1.`;
    draw(now);
  } else {
    let shouldDraw = false;
    for (const star of round.stars) {
      if (star.wrongUntil && star.wrongUntil <= now) {
        star.wrongUntil = 0;
        shouldDraw = true;
      }
    }
    if (round.pulseUntil) {
      if (now >= round.pulseUntil) {
        round.pulseUntil = 0;
        shouldDraw = true;
      } else if (!reducedMotion.matches) {
        shouldDraw = true;
      }
    }
    if (shouldDraw) draw(now);
  }
  frameId = requestAnimationFrame(tick);
}

function connectStar(star, now) {
  if (now >= round.deadline) {
    finishRound(false, now);
    return;
  }
  round.selected = star;
  if (star.number !== round.linked + 1) {
    star.wrongUntil = now + 480;
    status.textContent = `Sao ${star.number} sai thứ tự. Hãy nối sao số ${round.linked + 1}.`;
    beep(240, 120, .15);
  } else {
    star.wrongUntil = 0;
    round.linked += 1;
    round.pulseUntil = now + LINK_CUE_MS;
    if (round.linked === round.stars.length) {
      round.completed += 1;
      round.score += POINTS_PER_CONSTELLATION;
      beep(530, 880, .22);
      if (round.completed === GOAL) {
        finishRound(true, now);
        return;
      }
      saveBest();
      updateHud(Math.ceil((round.deadline - now) / 1000));
      round.nextAt = now + 420;
      status.textContent = `Đã nối ${round.completed}/${GOAL} chòm sao. Thêm 100 điểm.`;
    } else {
      status.textContent = `Đã nối sao ${star.number}. Tiếp theo là sao số ${star.number + 1}.`;
      beep(380 + star.number * 60, 470 + star.number * 60, .11);
    }
  }
  draw(now);
}

function updateHud(seconds) {
  scoreOutput.value = round?.score ?? 0;
  countOutput.value = `${round?.completed ?? 0}/${GOAL}`;
  updateClock(seconds);
  bestOutput.value = best;
}

function updateClock(seconds) {
  const label = `${Math.min(ROUND_SECONDS, seconds)} giây`;
  if (timeOutput.value !== label) timeOutput.value = label;
}

function buildBackdrop() {
  // Static cel-painted observatory frame: cache once, never repaint on a tick.
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const art = layer.getContext('2d');
  const sky = art.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0, '#152641');
  sky.addColorStop(.6, '#24365d');
  sky.addColorStop(1, '#182a46');
  art.fillStyle = sky;
  art.fillRect(0, 0, width, height);
  function region(path, fill) {
    art.fillStyle = fill;
    art.fill(new Path2D(path));
  }

  // An instrument ring and cel-shaded foreground remain outside the play lanes.
  region('M0 108V0H131Q56 20 38 83L19 119V370L0 413Z M640 108V0H509Q584 20 602 83L621 119V370L640 413Z', '#314768');
  region('M0 109V0H87Q33 20 18 83L8 128V360L0 387Z M640 109V0H553Q607 20 622 83L632 128V360L640 387Z', '#0e2038');
  region('M0 447L96 426L180 449L279 442L343 453L445 436L512 446L640 421V480H0Z', '#304565');
  region('M0 464L149 451L241 464L351 459L424 469L520 452L640 452V480H0Z', '#13263e');
  region('M0 480V449H13V438H26Q30 416 48 411Q66 413 73 438H84V449H99V480Z', '#11243b');
  region('M23 441Q26 420 46 415Q59 417 64 429L62 436H42L34 444Z', '#435776');
  region('M45 428L53 416L81 404L87 410L58 423L51 437Z', '#5a647d');
  region('M514 480V466L542 452L557 457V468H577V444L589 435H620V455H640V480Z', '#0f2138');

  art.strokeStyle = '#8292b34c';
  art.lineWidth = 1.4;
  art.beginPath();
  art.moveTo(104, 18);
  art.lineTo(536, 18);
  art.moveTo(106, 463);
  art.lineTo(490, 463);
  for (let x = 112; x <= 528; x += 16) {
    art.moveTo(x, 18);
    art.lineTo(x, x % 32 ? 24 : 28);
  }
  art.stroke();
  art.fillStyle = '#8b9dbd';
  for (const { x, y, size, opacity } of backgroundStars) {
    if (x > 18 && x < width - 18 && y > 18 && y < height - 16) continue;
    art.globalAlpha = opacity * .6;
    art.fillRect(Math.round(x), Math.round(y), Math.min(1.4, size), Math.min(1.4, size));
  }
  return layer;
}

function draw(now) {
  context.drawImage(backdrop, 0, 0);
  if (!round) return;
  if (round.linked > 1) {
    context.lineJoin = context.lineCap = 'round';
    context.beginPath();
    context.moveTo(round.stars[0].x, round.stars[0].y);
    for (let index = 1; index < round.linked; index += 1) {
      const { x, y } = round.stars[index];
      context.lineTo(x, y);
    }
    context.strokeStyle = '#4a789c';
    context.lineWidth = 8;
    context.stroke();
    context.strokeStyle = '#bfeefa';
    context.lineWidth = 3;
    context.stroke();
  }
  for (const star of round.stars) drawStar(star, now);
  drawLinkCue(now);
}

function drawStar(star, now) {
  const { x, y, number, wrongUntil } = star;
  const linked = number <= round.linked;
  const selected = isPlaying() && !round.nextAt && star === round.selected;
  const wrong = wrongUntil > now;
  const [body, shine, center, lettering] = palettes[wrong ? 'wrong' : linked ? 'linked' : 'ready'];

  context.save();
  context.translate(x, y);
  context.fillStyle = body;
  context.fill(starFace);
  context.strokeStyle = '#142036';
  context.lineWidth = 2;
  context.stroke(starFace);
  context.fillStyle = shine;
  context.fill(starFacet);
  context.fillStyle = center;
  context.fill(starInset);
  context.strokeStyle = shine;
  context.lineWidth = 1.5;
  context.stroke(starInset);
  if (selected || wrong) {
    context.beginPath();
    context.arc(0, 0, 38, 0, Math.PI * 2);
    context.lineWidth = 2.5;
    context.strokeStyle = wrong ? '#ff9eaf' : '#fff1d2';
    context.stroke();
  }
  if (wrong) {
    context.beginPath();
    context.moveTo(26, -30);
    context.lineTo(34, -22);
    context.moveTo(34, -30);
    context.lineTo(26, -22);
    context.stroke();
  }
  context.restore();

  context.fillStyle = lettering;
  context.font = '750 31px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(String(number), x, y);
}

function drawLinkCue(now) {
  if (!isPlaying() || !round.pulseUntil || now >= round.pulseUntil) return;
  const star = round.stars[round.linked - 1];
  const previous = round.stars[round.linked - 2];
  const progress = reducedMotion.matches ? .82 : 1 - (round.pulseUntil - now) / LINK_CUE_MS;
  const x = previous ? previous.x + (star.x - previous.x) * progress : star.x;
  const y = previous ? previous.y + (star.y - previous.y) * progress : star.y - 34;
  context.beginPath();
  context.arc(x, y, 3.5, 0, Math.PI * 2);
  context.fillStyle = '#f8ffeb';
  context.fill();
}

function moveSelection(horizontal, vertical) {
  const current = round.selected;
  // Trái/phải đi theo từng hàng để bàn phím luôn đến được mọi sao.
  const order = round.readingOrder;
  const neighbor = horizontal
    ? order[order.indexOf(current) + horizontal]
    : verticalNeighbor(current, vertical);
  if (!neighbor) return;
  round.selected = neighbor;
  status.textContent = `Đang chọn sao ${neighbor.number}. Cần nối sao số ${round.linked + 1}.`;
  draw(performance.now());
}

function verticalNeighbor(current, direction) {
  let neighbor;
  let nearest = Infinity;
  for (const star of round.stars) {
    const rows = Math.floor(star.slot / 4) - Math.floor(current.slot / 4);
    if (rows * direction <= 0) continue;
    const distance = Math.abs(star.y - current.y) + Math.abs(star.x - current.x) * 2;
    if (distance >= nearest) continue;
    nearest = distance;
    neighbor = star;
  }
  return neighbor;
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);

canvas.addEventListener('keydown', event => {
  if (!isPlaying() || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = Object.hasOwn(DIRECTIONS, event.key) && DIRECTIONS[event.key];
  if (!direction && event.key !== 'Enter') return;
  event.preventDefault();
  if (round.nextAt) return;
  if (direction) moveSelection(...direction);
  else if (!event.repeat) connectStar(round.selected, performance.now());
});

canvas.addEventListener('click', event => {
  if (!isPlaying() || round.nextAt) return;
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * width / bounds.width;
  const y = (event.clientY - bounds.top) * height / bounds.height;
  const star = round.stars.find(star => Math.hypot(x - star.x, y - star.y) <= HIT_RADIUS);
  if (star) {
    canvas.focus({ preventScroll: true });
    connectStar(star, performance.now());
  }
});

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  const changed = fullscreen !== wasFullscreen;
  wasFullscreen = fullscreen;
  if (!changed) return;

  requestAnimationFrame(() => {
    if (isPlaying() || (playArea.dataset.phase === 'finished' && ownsGameFocus())) showPlayDeck();
  });
});

restoreLibraryReturn(game.querySelector('.noi-sao-return'));
updateHud(ROUND_SECONDS);
draw(0);
