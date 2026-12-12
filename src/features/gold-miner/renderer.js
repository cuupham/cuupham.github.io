import { FIELD, TICKS } from './levels.js?v=mine3';
import { tip } from './engine.js?v=mine3';
import { drawCableAndClaw, drawOperator, drawRigBack } from './rig-art.js?v=mine3';

import { createMockRig } from './mock-rig.js?v=mockmotion1';

const { width: W, height: H, x: X, y: Y, rest: REST } = FIELD;

function polygon(ctx, points, fill, stroke) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function frame(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 111);
  sky.addColorStop(0, '#123e48');
  sky.addColorStop(1, '#3b7569');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 115);
  ellipse(ctx, 521, 34, 16, 16, '#f0c983');
  polygon(ctx, [[0, 91], [0, 76], [48, 43], [90, 72], [143, 35], [186, 66], [210, 57], [257, 88], [350, 81], [413, 57], [455, 77], [537, 54], [587, 70], [640, 48], [640, 104]], '#2b5555');
  polygon(ctx, [[0, 103], [0, 88], [28, 85], [84, 63], [107, 71], [143, 86], [231, 95], [283, 81], [355, 87], [420, 83], [478, 91], [533, 79], [582, 87], [640, 79], [640, 106]], '#234449');

  const soil = ctx.createLinearGradient(0, 93, 0, H);
  soil.addColorStop(0, '#63412d');
  soil.addColorStop(.44, '#412a26');
  soil.addColorStop(1, '#211e23');
  ctx.fillStyle = soil;
  ctx.fillRect(0, 96, W, H - 96);
  const layer = (top, color, turn) => polygon(ctx, [
    [0, top], [104, top + turn], [243, top - 10], [374, top + 7], [512, top - 9], [640, top + 12],
    [640, top + 28], [487, top + 12], [320, top + 30], [154, top + 14], [0, top + 26],
  ], color);
  layer(99, '#b07c4d', 1);
  layer(178, '#f7bc7a14', 9);
  layer(267, '#d884681b', -16);
  layer(379, '#dcab8f14', 24);
  layer(444, '#987a9f19', 12);
  let seed = 731;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 200; i++) {
    const x = rand() * W, y = 113 + rand() * 367, w = 1 + rand() * 5;
    ellipse(ctx, x, y, w, w * .38, i % 5 ? '#ffe5ba18' : '#f2b88238');
  }
  drawRigBack(ctx, X, Y);
}

const mineralColors = {
  gold: ['#ffca58','#fff2a4','#f2a635','#bb6820','#8e481a'],
  gem: ['#67e4df','#ceffed','#40afa9','#298585','#1c5c65'],
  rock: ['#8c7779','#baa5a9','#715e62','#524449','#47353d'],
};
function mineral(c, kind, radius) {
  const [base,bright,mid,dark,edge] = mineralColors[kind];
  c.save();
  c.scale(radius,radius);
  c.fillStyle='#100a0b88';
  c.beginPath();c.ellipse(0,.64,1.02,.25,0,0,Math.PI*2);c.fill();
  if (kind === 'gem') {
    polygon(c,[[-.96,-.16],[-.54,-.76],[.51,-.76],[.96,-.16],[0,.92]],edge);
    polygon(c,[[-.85,-.17],[-.48,-.68],[.47,-.68],[.85,-.17],[0,.79]],base);
    polygon(c,[[-.85,-.17],[-.48,-.68],[-.31,-.18]],bright);
    polygon(c,[[-.48,-.68],[.47,-.68],[.31,-.18],[-.31,-.18]],bright);
    polygon(c,[[.47,-.68],[.85,-.17],[.31,-.18]],mid);
    polygon(c,[[-.85,-.17],[-.31,-.18],[0,.79]],mid);
    polygon(c,[[.85,-.17],[.31,-.18],[0,.79]],dark);
  } else {
    const top = kind === 'gold' ? -.83 : -.68;
    polygon(c,[[-.99,.22],[-.63,-.55],[.05,top],[.68,-.56],[.99,.24],[.5,.75],[-.54,.72]],edge);
    polygon(c,[[-.90,.19],[-.57,-.48],[.05,top+.08],[.60,-.48],[.88,.21],[.45,.66],[-.51,.63]],base);
    polygon(c,[[-.90,.19],[-.57,-.48],[.05,top+.08],[-.11,-.18],[-.45,.22]],bright);
    polygon(c,[[.05,top+.08],[.60,-.48],[.30,-.16],[-.11,-.18]],mid);
    polygon(c,[[.60,-.48],[.88,.21],[.45,.66],[.23,.37],[.30,-.16]],dark);
    polygon(c,[[-.90,.19],[-.45,.22],[.23,.37],[.45,.66],[-.51,.63]],mid);
  }
  c.restore();
}
function entity(ctx, item, x, y, scale = 1) {
  const { kind, radius: r } = item;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ellipse(ctx, 1, r * .73, r * .88, r * .36, '#12101278');
  if (['fleck', 'nugget', 'gold', 'boulder', 'rock', 'stone'].includes(kind)) {
    mineral(ctx, ['rock', 'stone'].includes(kind) ? 'rock' : 'gold', r);
  } else if (kind === 'diamond' || kind === 'mole') {
    if (kind === 'mole') {
      if (item.vx < 0) ctx.scale(-1, 1);
      ellipse(ctx, 0, 2, r, r * .72, '#b27b6c');
      ellipse(ctx, 9, 0, r*.63, r*.54, '#dca88b');
      ellipse(ctx, 12, -3, 2, 2, '#35252f');
      ellipse(ctx, 18, 1, 2.5, 2, '#e0878c');
      ctx.translate(-6, -7);
      ctx.scale(.68, .68);
    }
    mineral(ctx, 'gem', r);
  } else if (kind === 'bag') {
    polygon(ctx, [[-10, -16], [10, -16], [6, -9], [14, 1], [13, 11], [1, 15], [-13, 11], [-14, 1], [-7,-9]],
      '#a781cb', '#4a325d');
    ctx.strokeStyle = '#ffe1a2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-7,-9); ctx.lineTo(7,-9); ctx.stroke();
    ctx.fillStyle = '#fff5d2'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.fillText('?', 0, 9);
  } else {
    ctx.fillStyle = '#25171a'; ctx.fillRect(-14,-15,28,30);
    ctx.fillStyle = '#a73b30'; ctx.fillRect(-12,-13,24,26);
    ctx.fillStyle = '#ffd488'; ctx.fillRect(-12,-5,24,10);
    ctx.fillStyle = '#52282b'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('TNT', 0, 3);
  }
  ctx.restore();
}

function loadArt(name, onReady) {
  const image = new Image();
  image.addEventListener('load', onReady, { once: true });
  image.src = new URL(`../../../assets/images/games/mach-vang/${name}.webp`, import.meta.url).href;
  return image;
}

// Keep positions attached to the whole playfield, but paint every sprite with
// a single scale so a wide or tall board cannot skew the miner, claw or ore.
export function sceneProjection(width, height) {
  const sx = width / W, sy = height / H;
  const scale = Math.max(.42, Math.min(1.15, Math.sqrt(sx * sy)));
  return { sx, sy, scale };
}

export function createRenderer(canvas, onReady = () => {}) {
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  backdrop.width = W * 2;
  backdrop.height = H * 2;
  const cached = backdrop.getContext('2d');
  cached.scale(2, 2);
  frame(cached);

  const mine = loadArt('mine', onReady);
  const miner = loadArt('miner', onReady);
  const rig = createMockRig(ctx, miner, onReady);
  let before, lastFrame = 0;
  let width = canvas.clientWidth, height = canvas.clientHeight;
  const observer = new ResizeObserver(entries => {
    const { width: w, height: h } = entries[0].contentRect;
    width = w;
    height = h;
    onReady();
  });
  observer.observe(canvas);
  const readyHook = { angle: 0, length: REST, mode: 'swing', held: null };

  return (run, reduced = false) => {
    if (!width || !height) return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const dw = Math.round(width * dpr), dh = Math.round(height * dpr);
    if (canvas.width !== dw) canvas.width = dw;
    if (canvas.height !== dh) canvas.height = dh;
    ctx.setTransform(dw / width, 0, 0, dh / height, 0, 0);
    const { sx, sy, scale } = sceneProjection(width, height);
    const x0 = sx * X, y0 = sy * Y;
    const hook = run.hook ?? readyHook;
    const point = tip(hook.angle, hook.length);
    const x = point.x * sx, y = point.y * sy;
    const display = Math.atan2(x - x0, y - y0);

    const reset = before?.run !== run || before?.level !== run.level;
    const now = performance.now();
    const elapsed = Math.min(.05, (now - lastFrame) / 1000);
    const dt = run.phase === 'ready' ? elapsed : run.phase === 'playing'
      ? Math.min(.08, Math.max(0, (run.tick - (before?.tick ?? run.tick)) / TICKS)) : 0;
    const lastEffect = run.effects.at(-1);
    const blastAge = lastEffect ? (run.tick - lastEffect.tick) / TICKS : null;
    const cue = reset ? null : lastEffect && before.effect !== lastEffect ? 'blast'
      : run.money > before.money ? 'success'
      : hook.held && before.held !== hook.held ? 'catch'
      : hook.mode === 'in' && before.mode === 'out' ? 'miss' : null;
    rig.update({ dt, hook, display, sceneScale: scale, reduce: reduced, cue, blastAge, reset });
    before = { run, level: run.level, tick: run.tick, money: run.money, held: hook.held, mode: hook.mode, effect: lastEffect };
    lastFrame = now;

    // Like the mock, the scenic backplate fills the mine. It is painted
    // independently of the scale of the actors, rope and collectible sprites.
    ctx.drawImage(mine.naturalWidth ? mine : backdrop, 0, 0, width, height);
    for (const item of run.objects) entity(ctx, item, item.x * sx, item.y * sy, scale);
    if (hook.held) entity(ctx, hook.held, x, y + hook.held.radius * scale * .6, scale);
    if (rig.ready()) {
      rig.drawLine(x0, y0, x, y);
      rig.drawMiningRig(x0, y0);
      rig.drawHook(x, y);
    } else {
      ctx.save();
      ctx.translate(x0, y0);
      ctx.scale(scale, scale);
      drawOperator(ctx, 0, 0, hook, reduced);
      drawCableAndClaw(ctx, 0, 0, { x: (x - x0) / scale, y: (y - y0) / scale }, display, Boolean(hook.held));
      ctx.restore();
    }
    for (const effect of run.effects) {
      const life = Math.min(1, (run.tick - effect.tick) / 24);
      const radius = effect.radius * scale * (reduced ? .6 : .2 + life * .8);
      const bx = effect.x * sx, by = effect.y * sy;
      const dust = ctx.createRadialGradient(bx, by, 0, bx, by, radius);
      dust.addColorStop(0, `rgba(255,213,157,${.8 * (1 - life)})`);
      dust.addColorStop(.45, `rgba(184,132,103,${.55 * (1 - life)})`);
      dust.addColorStop(1, 'rgba(151,94,64,0)');
      ctx.fillStyle = dust;
      ctx.fillRect(bx - radius, by - radius, radius * 2, radius * 2);
    }
  };
}
