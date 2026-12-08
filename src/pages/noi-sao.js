import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:noi-sao:best';
const ROUND_SECONDS = 90;
const GOAL = 5;
const POINTS_PER_CONSTELLATION = 100;
const POINTS_PER_SECOND = 5;
const HIT_RADIUS = 44;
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
const context = canvas.getContext('2d');
const { width, height } = canvas;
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

const sky = context.createRadialGradient(430, 330, 16, 330, 230, 460);
sky.addColorStop(0, '#2c3a69');
sky.addColorStop(1, '#0b1129');
const backgroundStars = Array.from({ length: 95 }, () => ({
  x: Math.random() * width,
  y: Math.random() * height,
  size: .6 + Math.random() * 2,
  opacity: .22 + Math.random() * .55,
}));

let round;
let best = loadBest();
let audio;
let frameId;

function loadBest() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function saveBest() {
  const saved = loadBest();
  best = Math.max(best, saved, round.score);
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
  summary.textContent = won
    ? `Bạn được ${round.score} điểm, gồm ${bonus} điểm thưởng thời gian.`
    : `Bạn đã nối ${round.completed}/${GOAL} chòm sao và ghi ${round.score} điểm.`;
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
  } else if (round.stars.some(star => star.wrongUntil)) {
    for (const star of round.stars) {
      if (star.wrongUntil <= now) star.wrongUntil = 0;
    }
    draw(now);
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
  const label = `${seconds} giây`;
  if (timeOutput.value !== label) timeOutput.value = label;
}

function draw(now) {
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#d4e2ff';
  for (const star of backgroundStars) {
    context.globalAlpha = star.opacity;
    context.fillRect(star.x, star.y, star.size, star.size);
  }
  context.globalAlpha = 1;
  if (!round) return;

  if (round.linked > 1) {
    context.strokeStyle = '#9ed8ff';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(round.stars[0].x, round.stars[0].y);
    for (const star of round.stars.slice(1, round.linked)) context.lineTo(star.x, star.y);
    context.stroke();
  }
  for (const star of round.stars) drawStar(star, now);
}

function drawStar(star, now) {
  const { x, y, number, wrongUntil } = star;
  const linked = number <= round.linked;
  const selected = isPlaying() && !round.nextAt && star === round.selected;
  const wrong = wrongUntil > now && (reducedMotion.matches || Math.ceil((wrongUntil - now) / 120) % 2 === 0);
  const color = wrong ? '#ff9ba8' : linked ? '#a9dcff' : '#ffdfa0';

  context.fillStyle = color;
  context.beginPath();
  context.moveTo(x, y - 34);
  context.lineTo(x + 11, y - 11);
  context.lineTo(x + 34, y);
  context.lineTo(x + 11, y + 11);
  context.lineTo(x, y + 34);
  context.lineTo(x - 11, y + 11);
  context.lineTo(x - 34, y);
  context.lineTo(x - 11, y - 11);
  context.fill();

  context.beginPath();
  context.arc(x, y, 22, 0, Math.PI * 2);
  context.fillStyle = linked && !wrong ? color : '#172243';
  context.fill();
  context.lineWidth = 2;
  context.strokeStyle = color;
  context.stroke();

  if (selected || wrong) {
    context.beginPath();
    context.arc(x, y, 38, 0, Math.PI * 2);
    context.lineWidth = 3;
    context.strokeStyle = wrong ? color : '#fff4d8';
    context.stroke();
  }

  context.fillStyle = linked && !wrong ? '#172243' : color;
  context.font = 'bold 28px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(String(number), x, y);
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

updateHud(ROUND_SECONDS);
draw(0);
