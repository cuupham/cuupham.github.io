import { setupHiDpiCanvas } from '../shared/canvas-dpr.js';

const WIDTH = 560;
const HEIGHT = 300;
const clamp = n => Math.max(0, Math.min(1, n));
const ease = n => { const x = clamp(n); return x * x * (3 - 2 * x); };

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function bar(ctx, x, y, w, h, radius, light, dark) {
  const gradient = ctx.createLinearGradient(x, y, x, y + h);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function stroke(ctx, width, color, draw) {
  ctx.beginPath();
  draw(ctx);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function beam(ctx, x, y, length, height) {
  bar(ctx, x, y, length, height, height / 2, '#dcc477', '#526330');
  for (let i = x + 23; i < x + length - 6; i += 28) {
    stroke(ctx, 2, '#475a30', path => { path.moveTo(i, y + 2); path.lineTo(i, y + height - 2); });
  }
}

function backdrop(ctx, light, dark) {
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.scale(1, .53);
  const wash = ctx.createRadialGradient(0, 0, 95, 0, 0, 270);
  wash.addColorStop(0, light);
  wash.addColorStop(.7, dark);
  wash.addColorStop(1, 'transparent');
  ellipse(ctx, 0, 0, 270, 270, wash);
  ctx.restore();
}

function bambooBridge(ctx, time) {
  // The central pin stays planted while the deck turns above it.
  const turn = ease((time - .28) / 1.36);
  const settle = Math.sin(turn * Math.PI) * .24;
  backdrop(ctx, '#266451f5', '#102f30eb');
  for (let i = 0; i < 5; i++) {
    stroke(ctx, 2, '#b0deaf42', path => {
      path.moveTo(106 + i * 22, 221 + i * 9);
      path.quadraticCurveTo(168 + i * 22, 207 + i * 9, 237 + i * 25, 219 + i * 9);
    });
  }
  stroke(ctx, 4, '#b99a62', path => { path.moveTo(115, 127); path.lineTo(115, 79); });
  ctx.beginPath();
  ctx.moveTo(117, 81);
  ctx.quadraticCurveTo(135, 76, 155, 87);
  ctx.lineTo(117, 101);
  ctx.fillStyle = '#cb5048';
  ctx.fill();
  ctx.save();
  ctx.translate(280, 158);
  ellipse(ctx, 0, 78, 99, 16, '#062e32a0');
  for (let i = 0; i < 3; i++) {
    const radius = 49 + i * 28 + 15 * turn;
    stroke(ctx, 2, 'rgba(195,249,221,' + (.27 - i * .065) + ')', path => {
      path.ellipse(0, 76, radius, radius * .19, 0, 0, Math.PI * 2);
    });
  }
  bar(ctx, -19, -3, 38, 85, 9, '#8f8955', '#282e22');
  ellipse(ctx, 0, 0, 31, 15, '#987b49');

  ctx.scale(1, .61);
  ctx.rotate(-.18 + turn * Math.PI / 2 + settle);
  ellipse(ctx, 0, 18, 182, 29, '#11291e50');
  for (let y = -18; y <= 18; y += 12) beam(ctx, -194, y, 388, 14);
  for (const x of [-172, -88, 88, 172]) {
    bar(ctx, x - 5, -34, 11, 66, 4, '#b58a4f', '#513a26');
    for (const y of [-23, 17]) {
      bar(ctx, x - 9, y, 19, 6, 3, '#e5c381', '#8e623f');
    }
  }
  ellipse(ctx, 0, 0, 17, 17, '#453826');
  ellipse(ctx, 0, 0, 10, 10, '#e5bb66');
  ellipse(ctx, -2, -2, 3, 3, '#fff1b9');
  ctx.restore();
}

function coastalLatch(ctx, time) {
  const snap = ease((time - .58) / .18);
  const fall = clamp((time - .62) / 1.28);
  const sag = ease((time - .58) / 1.1);
  const pull = Math.sin(Math.min(time / .58, 1) * Math.PI) * (1 - snap);

  backdrop(ctx, '#364954f5', '#181f35ed');
  ctx.save();
  ctx.translate(158, 84);
  bar(ctx, -57, -69, 101, 228, 12, '#59616a', '#343b46');
  for (let i = 0; i < 4; i++) {
    stroke(ctx, 3, '#22283165', path => {
      path.moveTo(-55, -43 + i * 58);
      path.bezierCurveTo(-13, -53 + i * 58, 3, -36 + i * 58, 40, -44 + i * 58);
    });
  }
  bar(ctx, -23, 0, 63, 92, 9, '#a5a6a0', '#484e56');
  for (const y of [15, 76]) {
    ellipse(ctx, -7, y, 7, 7, '#35414a');
    stroke(ctx, 2, '#b8bcb3', path => { path.moveTo(-10, y + 2); path.lineTo(-4, y - 2); });
  }

  // The broken eye follows the loose rope while the mounting plate remains.
  const endX = 72 + 51 * sag + 8 * pull;
  const endY = 40 + 115 * fall * fall;
  for (const [width, color] of [[17, '#503625'], [12, '#ad7949'], [4, '#e7bc80']]) {
    stroke(ctx, width, color, path => {
      path.moveTo(endX, endY);
      path.bezierCurveTo(172, 48 + 127 * sag, 238, 47 + 92 * sag, 391, 39 + 84 * sag);
    });
  }
  stroke(ctx, 3, '#50362585', path => {
    for (let i = 0; i < 13; i++) {
      const t = i / 13;
      const x = 214 + i * 13;
      const y = 44 + (110 - t * 25) * sag;
      path.moveTo(x, y - 4); path.lineTo(x + 3, y + 3);
    }
  });
  bar(ctx, 19, 29, 53 - 38 * snap, 23, 5, '#c0c4bb', '#68717a');
  if (snap > 0) {
    stroke(ctx, 3, '#d7d8c7', path => { path.moveTo(36, 30); path.lineTo(31, 40); path.lineTo(37, 51); });
  }
  ctx.translate(endX, endY);
  ctx.rotate(fall * 1.4);
  stroke(ctx, 9, '#555f6a', path => path.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2));
  stroke(ctx, 2, '#c5c7bd', path => path.ellipse(-1, -1, 18, 13, 0, 3.2, 5.8));
  ctx.restore();
}

const scenes = {
  'turning-bridge': { draw: bambooBridge, duration: 2.1 },
  'breaking-latch': { draw: coastalLatch, duration: 2.06 },
};

export function createCutaway(layer, reducedMotion) {
  const { ctx } = setupHiDpiCanvas(layer, WIDTH, HEIGHT);
  let frame;
  let current;
  let drawFinal;
  const stop = () => cancelAnimationFrame(frame);
  const finish = () => {
    stop();
    drawFinal?.();
  };

  reducedMotion.addEventListener('change', event => {
    if (event.matches) finish();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finish();
  });

  return id => {
    if (!ctx || current === id) return;
    stop();
    current = id;
    drawFinal = undefined;
    const scene = scenes[id];
    layer.hidden = !scene;
    if (!scene) return;

    const draw = time => {
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      scene.draw(ctx, time);
    };
    drawFinal = () => draw(scene.duration);
    if (reducedMotion.matches || document.hidden) {
      drawFinal();
      return;
    }
    draw(0);
    let start;
    const animate = now => {
      start ??= now;
      const time = Math.min(scene.duration, (now - start) / 1000);
      draw(time);
      if (time < scene.duration) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
  };
}
