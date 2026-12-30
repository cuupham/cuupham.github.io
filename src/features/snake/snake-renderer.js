import { POINTS_PER_FOOD, SnakeRound } from './snake-round.js';

export const CELL_PX = 24;
export const BOARD_PX = SnakeRound.size * CELL_PX;
export const PARTICLE_MS = 650;
export const FLOATER_MS = 900;
export const HIGHLIGHT_PINK = '#ffb3cd';
export const ACCENT_PINK = '#d6336c';

const SPEED_LINES_TICK_MS = 105;
const DECOR_SEED = 20261130;

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDecor() {
  const random = mulberry32(DECOR_SEED);
  const flowers = Array.from({ length: 6 }, () => ({
    x: 20 + random() * (BOARD_PX - 40),
    y: 20 + random() * (BOARD_PX - 40),
    r: 4 + random() * 3,
    phase: random() * Math.PI * 2,
  }));
  const stars = Array.from({ length: 12 }, () => ({
    x: 14 + random() * (BOARD_PX - 28),
    y: 14 + random() * (BOARD_PX - 28),
    r: 2.5 + random() * 2.5,
    phase: random() * Math.PI * 2,
  }));
  const clouds = [
    { y: 26, speed: 6, size: 1, offset: random() * BOARD_PX },
    { y: BOARD_PX - 30, speed: 4, size: 0.8, offset: random() * BOARD_PX },
    { y: 64, speed: 8, size: 0.6, offset: random() * BOARD_PX },
  ];
  return { flowers, stars, clouds };
}

export function readSnakeColors(board) {
  const theme = getComputedStyle(board);
  const get = name => theme.getPropertyValue(name).trim();
  return {
    bg1: get('--snake-bg-1'),
    bg2: get('--snake-bg-2'),
    body: get('--snake-body'),
    tail: get('--snake-tail'),
    belly: get('--snake-belly'),
    head: get('--snake-head'),
    eye: get('--snake-eye'),
    food: get('--snake-food'),
    food2: get('--snake-food-2'),
    decor: get('--snake-decor'),
    cloud: get('--snake-cloud'),
  };
}

function starPath(context, x, y, outer, inner, points = 4) {
  context.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
}

function drawDecor(context, decor, colors, now, reducedMotion) {
  const { flowers, stars, clouds } = decor;
  context.fillStyle = colors.cloud;
  clouds.forEach(cloud => {
    const drift = reducedMotion ? 0 : (now / 1000) * cloud.speed;
    const x = ((cloud.offset + drift) % (BOARD_PX + 140)) - 70;
    const y = cloud.y;
    const s = cloud.size;
    context.beginPath();
    context.ellipse(x, y, 34 * s, 12 * s, 0, 0, Math.PI * 2);
    context.ellipse(x + 22 * s, y + 4 * s, 22 * s, 9 * s, 0, 0, Math.PI * 2);
    context.ellipse(x - 24 * s, y + 5 * s, 20 * s, 8 * s, 0, 0, Math.PI * 2);
    context.fill();
  });

  flowers.forEach(flower => {
    const sway = reducedMotion ? 0 : Math.sin(now / 900 + flower.phase) * 1.5;
    context.save();
    context.translate(flower.x + sway, flower.y);
    context.fillStyle = colors.decor;
    context.globalAlpha = 0.5;
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2;
      context.beginPath();
      context.ellipse(
        Math.cos(angle) * flower.r, Math.sin(angle) * flower.r,
        flower.r * 0.55, flower.r * 0.55, 0, 0, Math.PI * 2,
      );
      context.fill();
    }
    context.globalAlpha = 0.7;
    context.fillStyle = colors.food2;
    context.beginPath();
    context.arc(0, 0, flower.r * 0.45, 0, Math.PI * 2);
    context.fill();
    context.restore();
  });

  stars.forEach(star => {
    const twinkle = reducedMotion
      ? 0.4
      : 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(now / 500 + star.phase));
    context.save();
    context.globalAlpha = twinkle;
    context.fillStyle = '#ffffff';
    starPath(context, star.x, star.y, star.r, star.r * 0.35);
    context.fill();
    context.restore();
  });
}

function drawFoodPeach(context, colors, cx, cy) {
  context.shadowColor = colors.food;
  const grad = context.createRadialGradient(cx - 3, cy - 4, 1, cx, cy, 11);
  grad.addColorStop(0, HIGHLIGHT_PINK);
  grad.addColorStop(1, colors.food);
  context.fillStyle = grad;
  context.beginPath();
  context.arc(cx, cy, 9.5, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = '#7fae6e';
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(cx, cy - 9);
  context.quadraticCurveTo(cx + 1, cy - 13, cx + 4, cy - 14);
  context.stroke();
  context.fillStyle = '#8fce7a';
  context.beginPath();
  context.ellipse(cx + 5, cy - 10, 4.5, 2.2, -0.5, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = 'rgba(255, 255, 255, 0.75)';
  context.beginPath();
  context.ellipse(cx - 3.5, cy - 4, 2.6, 1.6, -0.6, 0, Math.PI * 2);
  context.fill();
}

function drawFoodHeart(context, colors, cx, cy) {
  context.shadowColor = colors.food;
  context.fillStyle = colors.food;
  context.beginPath();
  context.moveTo(cx, cy + 8);
  context.bezierCurveTo(cx - 12, cy - 1, cx - 8, cy - 10, cx, cy - 4);
  context.bezierCurveTo(cx + 8, cy - 10, cx + 12, cy - 1, cx, cy + 8);
  context.fill();
  context.shadowBlur = 0;
  context.fillStyle = 'rgba(255, 255, 255, 0.75)';
  context.beginPath();
  context.ellipse(cx - 4, cy - 4, 2.4, 1.5, -0.6, 0, Math.PI * 2);
  context.fill();
}

function drawFoodStar(context, colors, cx, cy) {
  context.shadowColor = colors.food2;
  context.fillStyle = colors.food2;
  starPath(context, cx, cy, 11, 4.5, 5);
  context.fill();
  context.shadowBlur = 0;
  context.fillStyle = 'rgba(255, 255, 255, 0.85)';
  starPath(context, cx - 2, cy - 2, 3.5, 1.4, 5);
  context.fill();
}

const FOOD_DRAWERS = [drawFoodPeach, drawFoodHeart, drawFoodStar];

function drawFood(context, round, colors, now, reducedMotion) {
  const { food } = round;
  const bob = reducedMotion ? 0 : Math.sin(now / 280) * 2.5;
  const cx = (food.x + 0.5) * CELL_PX;
  const cy = (food.y + 0.5) * CELL_PX + bob;
  const drawFoodType = FOOD_DRAWERS[round.points % FOOD_DRAWERS.length];

  context.save();
  context.shadowBlur = 16;
  drawFoodType(context, colors, cx, cy);
  context.restore();

  if (!reducedMotion) {
    context.save();
    context.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i += 1) {
      const angle = now / 700 + (i * Math.PI * 2) / 3;
      const sx = cx + Math.cos(angle) * 15;
      const sy = cy + Math.sin(angle) * 15;
      context.globalAlpha = 0.35 + 0.35 * Math.sin(now / 240 + i * 2);
      starPath(context, sx, sy, 3, 1.1);
      context.fill();
    }
    context.restore();
  }
}

function snakePoints(round, prevSnake, t) {
  const curr = round.snake;
  const prev = prevSnake || curr;
  return curr.map((cell, index) => {
    const source = index === 0 ? prev[0] : prev[index - 1] ?? prev[prev.length - 1];
    return {
      x: (source.x + (cell.x - source.x) * t + 0.5) * CELL_PX,
      y: (source.y + (cell.y - source.y) * t + 0.5) * CELL_PX,
    };
  });
}

function drawHead(context, head, direction, colors, expression) {
  const happy = expression === 'happy';
  const dizzy = expression === 'dizzy';
  const r = CELL_PX * 0.62;
  const hx = head.x + direction.x * 2;
  const hy = head.y + direction.y * 2;
  const grad = context.createRadialGradient(hx - 3, hy - 4, 1, hx, hy, r + 2);
  grad.addColorStop(0, HIGHLIGHT_PINK);
  grad.addColorStop(1, colors.head);
  context.fillStyle = grad;
  context.beginPath();
  context.arc(hx, hy, r, 0, Math.PI * 2);
  context.fill();

  const px = -direction.y;
  const py = direction.x;
  context.fillStyle = 'rgba(255, 93, 143, 0.45)';
  [[1, 1], [-1, 1]].forEach(([side, down]) => {
    context.beginPath();
    context.ellipse(
      hx + px * side * 8 + direction.x * down * 3,
      hy + py * side * 8 + direction.y * down * 3,
      3.4, 2.2, 0, 0, Math.PI * 2,
    );
    context.fill();
  });

  const eyeOffset = 7;
  const eyeForward = 5;
  [[1], [-1]].forEach(([side]) => {
    const ex = hx + px * side * eyeOffset + direction.x * eyeForward;
    const ey = hy + py * side * eyeOffset + direction.y * eyeForward;
    if (happy) {
      context.strokeStyle = colors.eye;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(ex, ey + 1.5, 4, Math.PI, Math.PI * 2);
      context.stroke();
      return;
    }
    if (dizzy) {
      context.strokeStyle = colors.eye;
      context.lineWidth = 1.8;
      context.beginPath();
      context.moveTo(ex - 3.5, ey - 3.5);
      context.lineTo(ex + 3.5, ey + 3.5);
      context.moveTo(ex + 3.5, ey - 3.5);
      context.lineTo(ex - 3.5, ey + 3.5);
      context.stroke();
      return;
    }
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.ellipse(ex, ey, 4.6, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = colors.eye;
    context.beginPath();
    context.arc(ex + direction.x * 1.6, ey + direction.y * 1.6 + 0.5, 2.6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(ex - 1.2 + direction.x, ey - 2 + direction.y, 1.2, 0, Math.PI * 2);
    context.fill();
  });

  const mx = hx + direction.x * 9;
  const my = hy + direction.y * 9;
  if (happy) {
    context.fillStyle = ACCENT_PINK;
    context.beginPath();
    context.arc(mx, my - 1, 3.6, 0, Math.PI);
    context.closePath();
    context.fill();
  } else if (dizzy) {
    context.strokeStyle = colors.eye;
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(mx - 4, my);
    context.quadraticCurveTo(mx - 2, my - 2.5, mx, my);
    context.quadraticCurveTo(mx + 2, my + 2.5, mx + 4, my);
    context.stroke();
  } else {
    context.strokeStyle = colors.eye;
    context.lineWidth = 1.6;
    context.beginPath();
    context.arc(mx, my - 2.5, 3.2, Math.PI * 0.15, Math.PI * 0.85);
    context.stroke();
  }
}

function drawSnake(context, round, prevSnake, colors, state, accumulatorMs, moodUntil, now) {
  const points = snakePoints(
    round,
    prevSnake,
    state === 'playing' ? Math.min(accumulatorMs / round.tickMs, 1) : 1,
  );
  if (points.length === 0) return;
  const [head] = points;
  const tail = points[points.length - 1];

  const bodyGrad = context.createLinearGradient(head.x, head.y, tail.x, tail.y);
  bodyGrad.addColorStop(0, colors.body);
  bodyGrad.addColorStop(1, colors.tail);
  const trace = () => {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) context.lineTo(points[i].x, points[i].y);
  };
  context.lineJoin = 'round';
  context.lineCap = 'round';
  trace();
  context.strokeStyle = bodyGrad;
  context.lineWidth = CELL_PX * 0.72;
  context.stroke();
  trace();
  context.strokeStyle = colors.belly;
  context.globalAlpha = 0.55;
  context.lineWidth = CELL_PX * 0.3;
  context.stroke();
  context.globalAlpha = 1;

  context.fillStyle = 'rgba(255, 255, 255, 0.28)';
  points.slice(1).forEach(point => {
    context.beginPath();
    context.arc(point.x, point.y, 2.2, 0, Math.PI * 2);
    context.fill();
  });

  const expression = state === 'dying' || state === 'over' ? 'dizzy' : now < moodUntil ? 'happy' : 'normal';
  drawHead(context, head, round.direction, colors, expression);
}

function drawParticles(context, particles, now) {
  particles.forEach(particle => {
    const age = (now - particle.born) / PARTICLE_MS;
    context.save();
    context.globalAlpha = Math.max(0, 1 - age);
    context.fillStyle = particle.color;
    if (particle.star) {
      starPath(context, particle.x, particle.y, particle.size * 2, particle.size * 0.8);
      context.fill();
    } else {
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  });
}

function drawFloaters(context, floaters, now) {
  floaters.forEach(floater => {
    const age = (now - floater.born) / FLOATER_MS;
    context.save();
    context.globalAlpha = Math.max(0, 1 - age);
    context.fillStyle = ACCENT_PINK;
    context.font = '800 17px system-ui, sans-serif';
    context.textAlign = 'center';
    context.fillText(`+${POINTS_PER_FOOD}`, floater.x, floater.y - age * 26);
    context.restore();
  });
}

function drawSpeedLines(context, round, prevSnake) {
  const direction = round.direction;
  const [head] = snakePoints(round, prevSnake, 1);
  if (!head) return;
  const px = -direction.y;
  const py = direction.x;
  context.save();
  context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  context.lineWidth = 2;
  context.lineCap = 'round';
  [-8, 0, 8].forEach((side, index) => {
    const bx = head.x - direction.x * (26 + index * 6) + px * side;
    const by = head.y - direction.y * (26 + index * 6) + py * side;
    context.beginPath();
    context.moveTo(bx, by);
    context.lineTo(bx - direction.x * 14, by - direction.y * 14);
    context.stroke();
  });
  context.restore();
}

export function renderSnakeFrame({
  context,
  colors,
  decor,
  round,
  prevSnake,
  state,
  accumulatorMs,
  moodUntil,
  shakeUntil,
  shakeAmp,
  particles,
  floaters,
  reducedMotion,
  now,
}) {
  const { bg1, bg2 } = colors;
  context.save();
  if (!reducedMotion && now < shakeUntil) {
    context.translate((Math.random() * 2 - 1) * shakeAmp, (Math.random() * 2 - 1) * shakeAmp);
  }

  const gradient = context.createLinearGradient(0, 0, BOARD_PX, BOARD_PX);
  gradient.addColorStop(0, bg1);
  gradient.addColorStop(1, bg2);
  context.fillStyle = gradient;
  context.fillRect(-8, -8, BOARD_PX + 16, BOARD_PX + 16);
  context.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let y = 0; y < SnakeRound.size; y += 1) {
    for (let x = 0; x < SnakeRound.size; x += 1) {
      if ((x + y) % 2 === 0) context.fillRect(x * CELL_PX, y * CELL_PX, CELL_PX, CELL_PX);
    }
  }

  drawDecor(context, decor, colors, now, reducedMotion);
  if (round.food) drawFood(context, round, colors, now, reducedMotion);
  drawSnake(context, round, prevSnake, colors, state, accumulatorMs, moodUntil, now);
  drawParticles(context, particles, now);
  drawFloaters(context, floaters, now);
  if (state === 'playing' && round.tickMs <= SPEED_LINES_TICK_MS) drawSpeedLines(context, round, prevSnake);
  context.restore();
}
