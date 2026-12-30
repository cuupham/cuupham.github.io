import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { setupHiDpiCanvas } from '../features/shared/canvas-dpr.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:tim-diem-khac:best';
const WIDTH = 480;
const HEIGHT = 360;
const ROUND_SECONDS = 90;
const DIFFERENCE_COUNT = 5;

function ellipse(context, color, x, y, width, height, angle = 0) {
  context.beginPath();
  context.ellipse(x, y, width, height, angle, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
}

function box(context, color, x, y, width, height, radius = 0) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fillStyle = color;
  context.fill();
}

function polygon(context, color, points) {
  context.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.closePath();
  context.fillStyle = color;
  context.fill();
}

function line(context, color, width, points) {
  context.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke();
}

function backdrop(context, top, bottom) {
  const gradient = context.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  box(context, gradient, 0, 0, WIDTH, HEIGHT);
}

function meadow(context) {
  backdrop(context, '#80cdd6', '#fff0c5');
  polygon(context, '#759eab', [[0, 184], [92, 96], [188, 171], [285, 102], [392, 174], [480, 142], [480, 360], [0, 360]]);
  polygon(context, '#e8f7e8', [[63, 123], [92, 96], [133, 128], [108, 122], [94, 131], [87, 117]]);
  polygon(context, '#79a979', [[0, 189], [116, 158], [223, 191], [338, 151], [480, 187], [480, 360], [0, 360]]);
  ellipse(context, '#acc37e', 253, 321, 315, 111);
  polygon(context, '#e3cd91', [[277, 214], [309, 214], [277, 268], [359, 360], [255, 360], [232, 280]]);
}

function garden(context) {
  backdrop(context, '#b7dec6', '#fcf0ba');
  for (const x of [25, 147, 267, 389, 477]) {
    ellipse(context, '#a7c995', x, 131, 30, 115, .08);
    ellipse(context, '#d4e6ad', x + 18, 141, 28, 94, -.09);
  }
  ellipse(context, '#8db477', 240, 349, 315, 143);
  ellipse(context, '#bad18a', 232, 415, 300, 175);
  ellipse(context, '#94ad72', 243, 348, 90, 10);
  ellipse(context, '#f6f0d1', 242, 291, 83, 56);
  ellipse(context, '#fbf5da', 236, 207, 68, 62);
  ellipse(context, '#f0aa91', 200, 228, 11, 6);
  ellipse(context, '#f0aa91', 274, 228, 11, 6);
  ellipse(context, '#594a55', 212, 207, 4, 7);
  ellipse(context, '#594a55', 260, 207, 4, 7);
  polygon(context, '#ae6371', [[230, 219], [242, 219], [236, 226]]);
  line(context, '#96777a', 2, [[228, 235], [236, 231], [244, 235]]);
  for (const y of [222, 232]) {
    line(context, '#96777a', 2, [[177, y + 2], [152, y - 2]]);
    line(context, '#96777a', 2, [[294, y + 2], [319, y - 2]]);
  }
}

function desk(context) {
  backdrop(context, '#e6bb97', '#f9dfac');
  for (const y of [122, 240, 350]) box(context, '#ae775d55', 0, y, WIDTH, 2);
  for (const [x, y] of [[50, 117], [390, 123], [157, 237], [425, 351]]) {
    box(context, '#fff2ce77', x, y, 65, 2, 1);
  }
  box(context, '#527d7d', 12, 14, 456, 330, 22);
  box(context, '#659794', 19, 21, 442, 316, 18);
  context.beginPath();
  context.roundRect(27, 29, 426, 300, 13);
  context.setLineDash([3, 5]);
  context.strokeStyle = '#e6edcb';
  context.lineWidth = 2;
  context.stroke();
  context.setLineDash([]);
}

const scenes = [
  {
    name: 'Phong cảnh · Đồi nắng',
    paint: meadow,
    spots: [
      [66, 62, 30, (c, changed) => {
        ellipse(c, '#fff3b75e', 0, 0, 29, 29);
        ellipse(c, changed ? '#e98d63' : '#ffd471', 0, 0, 22, 22);
      }],
      [202, 52, 39, (c, changed) => {
        ellipse(c, '#fff8e6', -13, 5, 23, 10);
        ellipse(c, '#fff8e6', 4, -2, 16, 15);
        if (!changed) ellipse(c, '#fff8e6', 20, 5, 18, 10);
      }],
      [367, 75, 34, (c, changed) => {
        line(c, '#3d6271', 4, [[-31, -3], [-22, 2], [-14, -4]]);
        line(c, '#3d6271', 4, [[11, -5], [21, 2], [31, -4]]);
        if (!changed) line(c, '#3d6271', 4, [[-7, 12], [1, 17], [9, 11]]);
      }],
      [78, 199, 46, (c, changed) => {
        ellipse(c, '#60826966', 5, 36, 47, 7);
        box(c, '#fff0d0', -33, -5, 66, 40, 2);
        polygon(c, changed ? '#456d82' : '#b85449', [[-43, -3], [0, -36], [43, -3]]);
        box(c, '#586f6a', -7, 11, 15, 24, 2);
        box(c, '#8bbab2', 16, 8, 10, 11, 1);
      }],
      [411, 188, 44, (c, changed) => {
        box(c, '#7a5846', -5, 4, 10, 34, 2);
        ellipse(c, changed ? '#759f55' : '#387968', 0, -8, 31, 30);
        ellipse(c, changed ? '#aecd70' : '#55957a', -9, -17, 17, 15);
      }],
      [91, 301, 39, (c, changed) => {
        ellipse(c, '#76a4aa', 0, 0, 44, 19);
        ellipse(c, '#a9d0c2', -7, -6, 28, 5);
        if (!changed) {
          ellipse(c, '#f8d471', 14, 3, 12, 6);
          ellipse(c, '#f8d471', 22, -4, 5, 6);
          polygon(c, '#b5654f', [[26, -5], [33, -3], [26, 0]]);
        }
      }],
      [199, 242, 30, (c, changed) => {
        box(c, '#80644a', -3, -7, 6, 36, 2);
        polygon(c, '#f6e2ad', [[-24, -14], [12, -14], [24, -4], [12, 6], [-24, 6]]);
        if (changed) line(c, '#957348', 2, [[2, -10], [11, 1]]);
      }],
      [408, 298, 29, (c, changed) => {
        line(c, '#457957', 4, [[0, 19], [0, -6]]);
        ellipse(c, '#5e9966', 8, 10, 10, 4, -.46);
        for (const [x, y] of [[-9, -7], [9, -7], [0, -16], [0, 2]]) {
          ellipse(c, changed ? '#f8d574' : '#d86f79', x, y, 7, 7);
        }
        ellipse(c, '#804d44', 0, -7, 5, 5);
      }],
    ],
  },
  {
    name: 'Con vật · Thỏ trong vườn',
    paint: garden,
    spots: [
      [67, 73, 32, (c, changed) => {
        ellipse(c, '#596759', 0, 0, 4, 15);
        for (const side of [-1, 1]) {
          ellipse(c, changed ? '#dd8276' : '#847eb6', side * 10, -6, 14, 9, side * .65);
          ellipse(c, '#efbc8d', side * 9, 7, 10, 6, side * -.45);
        }
      }],
      [198, 95, 59, (c, changed) => {
        ellipse(c, '#fbf5da', 0, 0, changed ? 18 : 20, changed ? 42 : 58, -.27);
        ellipse(c, '#e9a49e', 0, 0, 9, changed ? 30 : 43, -.27);
      }],
      [268, 98, 56, (c, changed) => {
        ellipse(c, '#fbf5da', 0, 0, 20, 55, changed ? .65 : .26);
        ellipse(c, changed ? '#d098ae' : '#e9a49e', 0, 0, 9, 41, changed ? .65 : .26);
      }],
      [406, 103, 35, (c, changed) => {
        line(c, '#638857', 4, [[-4, 24], [-4, -7]]);
        ellipse(c, '#729b64', 6, 12, 13, 6, -.48);
        for (const [x, y] of [[-13, -7], [5, -7], [-4, -16], [-4, 2]]) {
          ellipse(c, changed ? '#cd7383' : '#fff3d9', x, y, 7, 7);
        }
        ellipse(c, '#c28548', -4, -7, 6, 6);
      }],
      [59, 240, 34, (c, changed) => {
        box(c, '#f0d1a3', -7, -5, 14, 34, 5);
        ellipse(c, changed ? '#b98950' : '#b66559', 0, -7, 24, 18);
        if (!changed) {
          ellipse(c, '#ffe6bf', -9, -12, 4, 4);
          ellipse(c, '#ffe6bf', 8, -7, 5, 4);
        }
      }],
      [240, 275, 30, (c, changed) => {
        if (changed) return;
        polygon(c, '#be827c', [[-22, -13], [0, -4], [22, -13], [22, 12], [0, 4], [-22, 12]]);
        ellipse(c, '#a7606a', 0, 0, 6, 7);
      }],
      [412, 260, 35, (c, changed) => {
        ellipse(c, '#709074', -4, 15, 33, 5);
        ellipse(c, '#dc9360', 1, 4, 27, 11);
        ellipse(c, changed ? '#9d7d83' : '#bd8160', -8, -6, 18, 17);
        if (!changed) line(c, '#804c43', 3, [[-14, -3], [-7, -11], [1, -7], [-3, 0], [-8, -3]]);
      }],
      [126, 313, 36, (c, changed) => {
        polygon(c, changed ? '#be6e58' : '#df8550', [[-24, -11], [17, -9], [24, 7], [14, 15], [-5, 9]]);
        line(c, '#4a8a65', 4, [[18, 0], [34, -8]]);
        line(c, '#4a8a65', 4, [[18, 1], [35, 4]]);
      }],
    ],
  },
  {
    name: 'Đồ vật · Góc bàn học',
    paint: desk,
    spots: [
      [93, 98, 51, (c, changed) => {
        box(c, '#2b545b77', -40, -32, 85, 78, 7);
        box(c, changed ? '#c98377' : '#e3b66f', -45, -39, 85, 78, 7);
        box(c, '#734c4b', -45, -39, 10, 78, [7, 0, 0, 7]);
        box(c, '#fff1c8', -24, -22, 44, 28, 4);
        line(c, '#94745e', 2, [[-15, -12], [12, -12]]);
      }],
      [234, 80, 43, (c, changed) => {
        c.rotate(-.28);
        box(c, changed ? '#d98074' : '#f8cf76', -38, -6, 66, 12, 2);
        box(c, '#af6f66', -42, -6, 9, 12, 3);
        polygon(c, '#e8b88e', [[28, -6], [42, 0], [28, 6]]);
        polygon(c, '#4f4a55', [[37, -2], [42, 0], [37, 2]]);
      }],
      [386, 93, 49, (c, changed) => {
        ellipse(c, '#356368', 5, 22, 47, 17);
        ellipse(c, '#e9c4a1', 0, 17, 45, 17);
        ellipse(c, '#fff3d6', 29, -4, 19, 15);
        ellipse(c, '#659794', 31, -4, 9, 7);
        ellipse(c, '#fff3d6', -5, 0, 31, 27);
        ellipse(c, '#a56a59', -5, -10, 27, 15);
        if (!changed) ellipse(c, '#f6d790', -12, -11, 9, 4, -.3);
      }],
      [84, 199, 34, (c, changed) => {
        box(c, '#f3dab1', -30, -14, 60, 28, changed ? 2 : 12);
        box(c, '#bc776f', -11, -14, 23, 28);
      }],
      [221, 199, 42, (c, changed) => {
        box(c, '#36696b', -28, -24, 58, 58, 8);
        box(c, '#f9eed3', -31, -30, 58, 58, 8);
        ellipse(c, '#db9f77', -2, -1, 16, 16);
        line(c, '#764951', 3, [[-2, -11], [-2, 0], [changed ? -12 : 8, 8]]);
      }],
      [379, 202, 43, (c, changed) => {
        c.rotate(.21);
        box(c, '#d7b889', -40, -13, 80, 26, 4);
        for (const x of [-29, -17, -5, 7, 19, 31]) {
          if (!changed || x !== 7) line(c, '#8f6458', 2, [[x, -12], [x, -3]]);
        }
      }],
      [118, 283, 34, (c, changed) => {
        for (const [x, angle] of [[-13, -.3], [10, .34]]) {
          if (changed && x > 0) continue;
          c.save();
          c.translate(x, 0);
          c.rotate(angle);
          c.strokeStyle = x < 0 ? '#f6d6a0' : '#f0a68e';
          c.lineWidth = 4;
          c.beginPath();
          c.roundRect(-5, -15, 12, 29, 6);
          c.stroke();
          c.restore();
        }
      }],
      [337, 285, 44, (c, changed) => {
        c.rotate(-.14);
        box(c, '#3c676d', -34, -21, 72, 49, 5);
        polygon(c, changed ? '#edac9d' : '#e8d292', [[-38, -27], [38, -27], [38, 8], [22, 22], [-38, 22]]);
        line(c, '#947460', 2, [[-24, -11], [23, -11]]);
        line(c, '#947460', 2, [[-24, 0], [8, 0]]);
      }],
    ],
  },
];

const board = document.querySelector('.tim-diem-khac-board');
const deck = document.querySelector('.tim-diem-khac-deck');
const picture = document.querySelector('#changed-picture');
const originalContext = setupHiDpiCanvas(document.querySelector('#original-picture'), WIDTH, HEIGHT).ctx;
const changedContext = setupHiDpiCanvas(picture, WIDTH, HEIGHT).ctx;
const scoreOutput = document.querySelector('#score');
const countOutput = document.querySelector('#found-count');
const timeOutput = document.querySelector('#time-left');
const bestOutput = document.querySelector('#best-score');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const feedback = document.querySelector('#round-status');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const hintButton = document.querySelector('#hint');

function shuffled(spots) {
  const order = [...spots];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
}

// Advance one spot when a scene returns so its set of five always changes.
const sceneOrders = scenes.map(({ spots }) => shuffled(spots));
let round = 0;
let scene = scenes[0];
let differences = [];
const found = new Set();
let best = readGameScore(STORAGE_KEY);
let score = 0;
let seconds = ROUND_SECONDS;
let deadline = 0;
let timer;
let audio;
let hintZone;
let hintTimer;
let cursor;

function openAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(frequency, delay = 0) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime + delay;
  const end = start + .13;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(.045, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function ring(context, x, y, radius, color, dashed = false) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  if (dashed) context.setLineDash([7, 5]);
  context.strokeStyle = '#173b47';
  context.lineWidth = 6;
  context.stroke();
  context.strokeStyle = color;
  context.lineWidth = 3;
  context.stroke();
  context.setLineDash([]);
}

function drawPicture(context, interactive) {
  scene.paint(context);
  for (const spot of scene.spots) {
    const [x, y, , paint] = spot;
    context.save();
    context.translate(x, y);
    paint(context, interactive && differences.includes(spot));
    context.restore();
  }
  for (const [x, y, radius] of found) ring(context, x, y, radius, '#f5ffad');
  if (!interactive) return;
  if (hintZone) ring(context, hintZone.x, hintZone.y, 67, '#ffe2aa', true);
  if (cursor) ring(context, cursor.x, cursor.y, 10, '#ffffff');
}

function renderScore() {
  writeGameRecord(STORAGE_KEY, score);
  best = Math.max(best, score, readGameScore(STORAGE_KEY));
  scoreOutput.value = score;
  countOutput.value = `${found.size}/${DIFFERENCE_COUNT}`;
  bestOutput.value = best;
}

function clearHint() {
  clearTimeout(hintTimer);
  hintZone = undefined;
}

function finish(won) {
  clearInterval(timer);
  clearHint();
  cursor = undefined;
  board.dataset.phase = won ? 'won' : 'expired';
  picture.tabIndex = -1;
  hintButton.disabled = true;
  if (won) score += seconds;
  renderScore();
  drawPicture(changedContext, true);
  feedback.textContent = '';
  status.textContent = won ? 'Bạn thắng!' : 'Hết giờ!';
  summary.textContent = won
    ? `Bạn được ${score} điểm, gồm ${seconds} điểm thưởng thời gian.`
    : `Bạn tìm được ${found.size}/${DIFFERENCE_COUNT} điểm khác nhau và ghi ${score} điểm.`;
  restartButton.hidden = false;
  overlay.hidden = false;
  restartButton.focus({ preventScroll: true });
  beep(won ? 660 : 315, won ? .14 : 0);
  beep(won ? 880 : 220, won ? .27 : .14);
}

function updateTime() {
  const remaining = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  if (remaining !== seconds) {
    seconds = remaining;
    timeOutput.value = `${seconds} giây`;
  }
  if (seconds === 0) finish(false);
}

function restoreComparisonView() {
  const fullscreen = document.fullscreenElement;
  const header = document.querySelector('.site-header');
  const headerBottom = fullscreen ? 0 : (header?.getBoundingClientRect().bottom ?? 0);
  const { top, bottom } = deck.getBoundingClientRect();
  const viewTop = headerBottom + 4;
  if (top >= viewTop && bottom <= window.innerHeight) return;
  // Move the full pair and its controls together, never the second image on
  // its own. Do this synchronously before starting the 90-second clock.
  const topLimit = top - viewTop;
  const bottomOverflow = bottom - window.innerHeight;
  const scroll = { top: Math.min(topLimit, Math.max(0, bottomOverflow + 8)), behavior: 'instant' };
  if (fullscreen) fullscreen.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function startRound() {
  clearInterval(timer);
  clearHint();
  openAudio();
  const sceneIndex = round % scenes.length;
  scene = scenes[sceneIndex];
  const order = sceneOrders[sceneIndex];
  const offset = Math.floor(round / scenes.length);
  differences = Array.from({ length: DIFFERENCE_COUNT }, (_, index) => order[(offset + index) % order.length]);
  round += 1;
  found.clear();
  cursor = undefined;
  score = 0;
  seconds = ROUND_SECONDS;
  board.dataset.phase = 'playing';
  picture.tabIndex = 0;
  picture.setAttribute('aria-label', `Tranh tìm điểm khác. ${scene.name}`);
  originalContext.canvas.setAttribute('aria-label', `Tranh mẫu. ${scene.name}`);
  overlay.hidden = true;
  startButton.hidden = true;
  restartButton.hidden = true;
  hintButton.disabled = false;
  timeOutput.value = `${seconds} giây`;
  feedback.textContent = scene.name;
  renderScore();
  drawPicture(originalContext, false);
  drawPicture(changedContext, true);
  restoreComparisonView();
  picture.focus({ preventScroll: true });
  deadline = performance.now() + ROUND_SECONDS * 1000;
  timer = setInterval(updateTime, 100);
}

function canPlay() {
  if (board.dataset.phase !== 'playing') return false;
  updateTime();
  return seconds > 0;
}

function remainingSpot() {
  return differences.find(spot => !found.has(spot));
}

function spotRegion([x, y]) {
  const column = Math.floor(x / (WIDTH / 3));
  const row = Math.floor(y / (HEIGHT / 3));
  const side = ['bên trái', 'ở giữa', 'bên phải'][column];
  const height = ['phía trên', 'ngang giữa tranh', 'phía dưới'][row];
  return {
    label: `${height}, ${side}`,
    x: (column + .5) * (WIDTH / 3),
    y: (row + .5) * (HEIGHT / 3),
  };
}

function checkSpot(x, y) {
  if (!canPlay()) return;
  openAudio();
  let spot;
  let nearest = Infinity;
  for (const candidate of differences) {
    const [spotX, spotY, radius] = candidate;
    const distance = Math.hypot(x - spotX, y - spotY);
    if (distance <= radius && distance < nearest) {
      spot = candidate;
      nearest = distance;
    }
  }
  if (!spot) {
    score -= 5;
    const { label } = spotRegion(remainingSpot());
    feedback.textContent = `Sai (−5 điểm). Thử vùng ${label}.`;
    beep(230);
  } else if (found.has(spot)) {
    feedback.textContent = 'Bạn đã tìm thấy điểm này rồi.';
  } else {
    found.add(spot);
    score += 20;
    clearHint();
    drawPicture(originalContext, false);
    beep(540);
    if (found.size === DIFFERENCE_COUNT) {
      finish(true);
      return;
    }
    feedback.textContent = 'Tìm đúng! +20 điểm.';
  }
  renderScore();
  drawPicture(changedContext, true);
}

picture.addEventListener('click', event => {
  const rect = picture.getBoundingClientRect();
  cursor = undefined;
  checkSpot((event.clientX - rect.left) * WIDTH / rect.width, (event.clientY - rect.top) * HEIGHT / rect.height);
});

const directions = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

picture.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
  const direction = directions[event.key];
  if (!direction && event.key !== 'Enter' && event.key !== ' ') return;
  if (!canPlay()) return;
  event.preventDefault();
  cursor ??= { x: WIDTH / 2, y: HEIGHT / 2 };
  if (direction) {
    const [dx, dy] = direction;
    cursor.x = Math.max(8, Math.min(WIDTH - 8, cursor.x + 16 * dx));
    cursor.y = Math.max(8, Math.min(HEIGHT - 8, cursor.y + 16 * dy));
    drawPicture(changedContext, true);
  } else if (!event.repeat) {
    checkSpot(cursor.x, cursor.y);
  }
});

picture.addEventListener('blur', () => {
  if (!cursor) return;
  cursor = undefined;
  drawPicture(changedContext, true);
});

hintButton.addEventListener('click', () => {
  if (!canPlay()) return;
  clearHint();
  hintZone = spotRegion(remainingSpot());
  feedback.textContent = `Gợi ý: vùng ${hintZone.label}.`;
  drawPicture(changedContext, true);
  hintTimer = setTimeout(() => {
    clearHint();
    drawPicture(changedContext, true);
  }, 2400);
});

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);

renderScore();
drawPicture(originalContext, false);
drawPicture(changedContext, true);
