import { FIELD } from './levels.js?v=mine3';
import { tip } from './engine.js?v=mine3';
import { drawCableAndClaw, drawOperator, drawRigBack } from './rig-art.js?v=mine3';

const { width: W, height: H, x: X, y: Y } = FIELD;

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

function entity(ctx, item, x, y) {
  const { kind, radius: r, id } = item;
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 1, r * .73, r * .88, r * .36, '#12101278');
  if (['fleck', 'nugget', 'gold', 'boulder', 'rock', 'stone'].includes(kind)) {
    const ore = !['rock', 'stone'].includes(kind);
    const w = r * .92, d = (id % 4) * .06;
    polygon(ctx, [[-w, .12*r], [-.6*r, -.64*r], [(-.16+d)*r, -.86*r], [.67*r, -.52*r], [w, .04*r], [.53*r, .72*r], [-.44*r, .68*r]],
      ore ? '#f5b93d' : '#87939d', ore ? '#835024' : '#363844');
    polygon(ctx, [[-w, .12*r], [(-.16+d)*r, -.86*r], [.45*r, -.2*r], [-.3*r, .32*r]], ore ? '#ffe180' : '#b4b8bc');
    polygon(ctx, [[-.3*r, .32*r], [.45*r, -.2*r], [w, .04*r], [.53*r, .72*r], [-.44*r, .68*r]], ore ? '#d98727' : '#616c78');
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
    polygon(ctx, [[-r, -r*.25], [-r*.55, -r*.75], [r*.56, -r*.75], [r, -r*.25], [0, r*.83]], '#5de0ef', '#244a68');
    polygon(ctx, [[-r, -r*.25], [0,-r*.55], [r,-r*.25], [0,r*.83]], '#287eae');
    polygon(ctx, [[-r, -r*.25], [0,-r*.55], [r,-r*.25], [0,-r*.06]], '#d4ffff');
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
  image.src = new URL(`https://tobirift-assets.m-y-m-t.workers.dev/assets/images/games/mach-vang/${name}.webp`, import.meta.url).href;
  return image;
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
  let scale = 1;
  return (run, reduced = false) => {
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (dpr !== scale || canvas.width !== Math.round(W * dpr)) {
      scale = dpr;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (mine.naturalWidth) ctx.drawImage(mine, 0, 0, W, H);
    else ctx.drawImage(backdrop, 0, 0, W, H);
    for (const item of run.objects) entity(ctx, item, item.x, item.y);
    if (run.hook) {
      const { angle, length, held } = run.hook;
      const point = tip(angle, length);
      if (held) entity(ctx, held, point.x, point.y + held.radius * .6);
      drawCableAndClaw(ctx, X, Y, point, angle, Boolean(held));
    }
    if (miner.naturalWidth) {
      // The painted winch feeds the live cable at the existing physics origin.
      // Width/height compensate for the wider mock board without moving the origin.
      const working = run.hook && ['out', 'in'].includes(run.hook.mode);
      const shift = !reduced && working ? Math.sin(run.hook.length * .12) * 1.1 : 0;
      ctx.drawImage(miner, X - 29, Y - 73 + shift, 138, 86);
    } else drawOperator(ctx, X, Y, run.hook, reduced);
    for (const effect of run.effects) {
      const life = (run.tick - effect.tick) / 24;
      ctx.strokeStyle = `rgba(255,195,103,${.7 * (1 - life)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius * (reduced ? .76 : .2 + life * .8), 0, Math.PI * 2);
      ctx.stroke();
    }
  };
}
