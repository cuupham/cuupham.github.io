// Original vector art for the 520 × 310 basketball court. Drawing never changes shot geometry.
const INK = '#131a2e';
const PAPER = '#ffe3b5';

function shape(ctx, points, fill, outline = '', weight = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
}

function line(ctx, points, color, weight = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
}

function ellipse(ctx, x, y, rx, ry, fill, outline = '', weight = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
}

function drawWindows(ctx, width, floorY) {
  // Left-side light well: projecting mullions and distant roof silhouettes, not targets.
  const left = Math.round(width * .085);
  const right = Math.round(width * .70);
  const top = 36;
  const sill = 120;
  const sky = ctx.createLinearGradient(0, top, 0, sill);
  sky.addColorStop(0, '#b46581');
  sky.addColorStop(.42, '#e79579');
  sky.addColorStop(1, '#ffc487');
  const aperture = [[left, top + 9], [right, top], [right, sill - 9], [left, sill]];
  ctx.save();
  shape(ctx, aperture, sky);
  ctx.clip();
  ellipse(ctx, left + 60, sill - 20, 18, 18, '#ffdb9b');
  shape(ctx, [[left, 105], [64, 105], [64, 94], [80, 91], [98, 105], [120, 109],
    [133, 95], [151, 90], [173, 109], [194, 107], [222, 96], [258, 106],
    [293, 98], [right, 108], [right, sill], [left, sill]], '#934d67');
  shape(ctx, [[left, 110], [80, 108], [113, 115], [158, 104], [180, 104], [221, 116],
    [264, 105], [295, 113], [326, 100], [right, 111], [right, sill], [left, sill]], '#654967');
  line(ctx, [[left + 29, 64], [left + 95, 62]], '#f3ae90', 2);
  line(ctx, [[left + 164, 74], [left + 244, 72]], '#f3ae90', 1.5);
  shape(ctx, [[left + 111, top], [left + 133, top], [left + 88, sill], [left + 69, sill]], '#fff1bf1f');
  shape(ctx, [[right - 44, top], [right - 27, top], [right - 75, sill], [right - 88, sill]], '#fff1bf18');
  for (const t of [.25, .52, .77]) {
    const x = left + (right - left) * t;
    line(ctx, [[x, top], [x, sill]], '#382944', 3.5);
    line(ctx, [[x + 2, top], [x + 2, sill]], '#f0a787', .8);
  }
  line(ctx, [[left, 79], [right, 71]], '#382944', 3.2);
  ctx.restore();
  shape(ctx, aperture, '', '#171a2c', 6);
  line(ctx, [[left + 2, sill + 4], [right, sill - 5]], '#985e6f', 2);
  // One broad, low-contrast reflected light shape leaves the aiming corridor open.
  shape(ctx, [[left, sill + 4], [left + 74, sill + 2], [left + 223, floorY], [left + 123, floorY]], '#f6a5720b');
}

function drawGym(ctx, width, height, floorY) {
  const wall = ctx.createLinearGradient(0, 16, 0, floorY);
  wall.addColorStop(0, '#252240');
  wall.addColorStop(.46, '#393658');
  wall.addColorStop(1, '#23304a');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, floorY);
  shape(ctx, [[0, 0], [width, 0], [width, 23], [0, 32]], '#171b32');
  line(ctx, [[0, 31], [width, 21]], '#504363', 2.2);
  for (const x of [4, 132, 261, 395, 513]) {
    shape(ctx, [[x - 9, 0], [x + 10, 0], [x + 30, 26], [x + 16, 28]], '#10172b');
    line(ctx, [[x + 10, 0], [x + 30, 26]], '#655069', 1);
  }
  drawWindows(ctx, width, floorY);
  // Rails / closed storage benches at the back: thinner and softer than the hoop.
  ctx.fillStyle = '#2b2842';
  ctx.fillRect(0, floorY - 48, width, 48);
  ctx.fillStyle = '#372d48';
  ctx.fillRect(0, floorY - 48, width, 9);
  line(ctx, [[0, floorY - 50], [width, floorY - 50]], '#69516a', 1.2);
  line(ctx, [[0, floorY - 28], [width, floorY - 28]], '#473d58');
  line(ctx, [[0, floorY - 13], [width, floorY - 13]], '#1d2037', 2);
  for (let x = 16; x < width; x += 62) {
    line(ctx, [[x, floorY - 39], [x, floorY - 3]], '#231f37', 1.4);
  }
  // A maple-strip floor starts at the unchanged FLOOR_Y.
  const varnish = ctx.createLinearGradient(0, floorY, 0, height);
  varnish.addColorStop(0, '#a75e60');
  varnish.addColorStop(1, '#d28a62');
  ctx.fillStyle = varnish;
  ctx.fillRect(0, floorY, width, height - floorY);
  line(ctx, [[0, floorY], [width, floorY]], '#ffd09b', 1.6);
  for (const [dy, shift] of [[9, 12], [19, 38]]) {
    const y = floorY + dy;
    line(ctx, [[0, y], [width, y]], '#552d425c', .8);
    for (let x = shift; x < width; x += 59) line(ctx, [[x, y], [x + 7, y + 8]], '#592c3c60', .8);
  }
  shape(ctx, [[87, floorY], [116, floorY], [144, height], [118, height]], '#ffd69d26');
  shape(ctx, [[407, floorY + 2], [411, floorY + 2], [430, height], [426, height]], '#ffddad');
  line(ctx, [[358, height - 1], [369, floorY + 16], [408, floorY + 16]], '#ffd5a2', 1.3);
}

function drawBasket(ctx, { floorY, rimLeft, rimRight, rimY }) {
  const mid = (rimLeft + rimRight) / 2;
  const rx = (rimRight - rimLeft) / 2;
  const post = rimRight + 29;
  ellipse(ctx, post, floorY + 4, 19, 2.7, '#45254282');
  shape(ctx, [[post - 6, floorY], [post + 7, floorY], [post + 7, rimY - 23],
    [post - 2, rimY - 34], [rimRight + 5, rimY - 30], [rimRight + 5, rimY - 21], [post - 6, rimY - 22]], '#53647d', INK, 2.8);
  line(ctx, [[post - 1, floorY - 4], [post - 1, rimY - 21]], '#8293a9', 2.3);
  shape(ctx, [[post - 9, floorY], [post + 8, floorY], [post + 8, floorY - 34], [post - 9, floorY - 34]],
    '#282b49', INK, 2.2);
  line(ctx, [[post - 5, floorY - 30], [post - 5, floorY - 3]], '#626582', 1.5);
  shape(ctx, [[rimRight + 2, rimY - 61], [rimRight + 42, rimY - 49], [rimRight + 42, rimY - 12],
    [rimRight + 2, rimY + 1]], '#98aebd', INK, 3);
  shape(ctx, [[rimRight + 6, rimY - 55], [rimRight + 37, rimY - 45], [rimRight + 37, rimY - 16],
    [rimRight + 6, rimY - 5]], '#c7dbdd');
  shape(ctx, [[rimRight + 6, rimY - 54], [rimRight + 20, rimY - 50], [rimRight + 9, rimY - 6],
    [rimRight + 6, rimY - 5]], '#fff2cf');
  shape(ctx, [[rimRight + 9, rimY - 28], [rimRight + 23, rimY - 26], [rimRight + 23, rimY - 15],
    [rimRight + 9, rimY - 11]], '', '#7a6680', 2);
  shape(ctx, [[rimRight - 5, rimY - 2], [rimRight + 10, rimY - 11], [rimRight + 10, rimY - 5],
    [rimRight + 2, rimY + 3]], '#dd5b50', INK, 1.6);
  // Net anchors use the same rim span that the physics uses. The ball is drawn above this pass.
  shape(ctx, [[rimLeft + 1, rimY + 1], [rimRight - 1, rimY + 1], [mid + 11, rimY + 27],
    [mid - 11, rimY + 27]], '#161f35a6');
  for (let i = 0; i <= 4; i++) {
    const head = rimLeft + 2 + (rimRight - rimLeft - 4) * i / 4;
    const end = mid - 11 + 22 * i / 4;
    line(ctx, [[head, rimY + 2], [(head + end) / 2 + (i % 2 ? -2.1 : 2.1), rimY + 14], [end, rimY + 27]], '#d7dbe5', 1.2);
  }
  line(ctx, [[rimLeft + 4, rimY + 8], [mid, rimY + 13], [rimRight - 4, rimY + 8]], '#e8e2e3', 1.1);
  line(ctx, [[rimLeft + 7, rimY + 17], [mid, rimY + 21], [rimRight - 7, rimY + 17]], '#adb9cc', 1.1);
  line(ctx, [[mid - 11, rimY + 27], [mid, rimY + 29], [mid + 11, rimY + 27]], '#d7dbe5', 1.2);
  ellipse(ctx, mid, rimY, rx, 5.8, '', INK, 5.8);
  ellipse(ctx, mid, rimY, rx, 5.8, '', '#ec6955', 3.5);
  ctx.beginPath();
  ctx.ellipse(mid, rimY, rx, 5.8, 0, Math.PI * .1, Math.PI * .93);
  ctx.strokeStyle = '#ffb279';
  ctx.lineWidth = 1.9;
  ctx.stroke();
}

export function drawMangaCourt(ctx, geometry) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const { width, height, floorY } = geometry;
  drawGym(ctx, width, height, floorY);
  drawBasket(ctx, geometry);
  ctx.restore();
}

function inkedLimb(ctx, points, main, width) {
  line(ctx, points, INK, width + 2.6);
  line(ctx, points, main, width);
}

export function drawMangaPlayer(ctx, { x, floorY, throwY, phase, seconds = 0, reducedMotion = false }) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Hand sits behind the actual ball center in Ready; wrist and raised hand follow the shot.
  const playing = phase === 'release' || phase === 'follow';
  const lift = playing ? (reducedMotion ? 1 : Math.min(1, Math.max(.28, seconds / .16))) : 0;
  const settle = playing && !reducedMotion ? Math.min(1, Math.max(0, (seconds - .27) / .37)) : 0;
  const push = 3 * lift;
  const load = lift * (1 - settle * .55);
  const baseX = x - 23;
  const torsoY = floorY - 27 - 3 * load;
  const headX = baseX - 2 + push;
  const headY = throwY - 16 - 3 * load;
  const skin = '#e69472';
  const light = '#ffc39a';
  const jersey = '#3f9d95';

  ellipse(ctx, baseX + 3, floorY + 1.5, 20, 3.6, '#201a3475');
  // Bent knees and different foreground/background legs keep the stance readable at phone scale.
  inkedLimb(ctx, [[baseX - 3, torsoY + 12], [baseX + 8, floorY - 12], [baseX + 11, floorY - 4]], '#a95d64', 6);
  inkedLimb(ctx, [[baseX + 1, torsoY + 12], [baseX - 9 + push, floorY - 13], [baseX - 11 + push, floorY - 4]], skin, 6.6);
  for (const [lx, sx] of [[baseX - 11 + push, -2], [baseX + 11, 1]]) {
    shape(ctx, [[lx - 3, floorY - 8], [lx + 3, floorY - 8], [lx + 4, floorY - 4],
      [lx + 10 + sx, floorY - 4], [lx + 12 + sx, floorY - 1], [lx + 10 + sx, floorY + 1],
      [lx - 5, floorY + 1], [lx - 5, floorY - 4]], '#e0e8df', INK, 1.9);
    line(ctx, [[lx - 3, floorY], [lx + 9 + sx, floorY]], '#e38261', 1.35);
  }

  const shoulder = [baseX + 8 + push, torsoY - 6];
  const wrist = [x - 8 + 15 * lift, throwY + 7 - 21 * lift + settle * 4];
  const elbow = [x - 12 + 9 * lift, throwY + 13 - 7 * lift];
  inkedLimb(ctx, [[baseX + 9 + push, torsoY - 4], [baseX + 18 + push, torsoY + 1], [x - 2 + 8 * lift, throwY + 7 - 19 * lift]], '#a95d64', 5.3);
  shape(ctx, [[baseX - 10 + push, torsoY - 7], [baseX + 9 + push, torsoY - 7], [baseX + 11 + push, torsoY + 8],
    [baseX + 9 + push, torsoY + 11], [baseX - 10 + push, torsoY + 10], [baseX - 13 + push, torsoY - 1]], jersey, INK, 2);
  shape(ctx, [[baseX - 10 + push, torsoY + 1], [baseX + 9 + push, torsoY + 6], [baseX + 9 + push, torsoY + 11],
    [baseX - 10 + push, torsoY + 9]], '#2a676d');
  line(ctx, [[baseX - 10 + push, torsoY - 4], [baseX - 9 + push, torsoY + 5], [baseX - 7 + push, torsoY + 8]], '#efc787', 1.8);
  shape(ctx, [[baseX - 10 + push, torsoY + 9], [baseX + 10 + push, torsoY + 9], [baseX + 12 + push, torsoY + 15],
    [baseX + 4 + push, torsoY + 18], [baseX + 1 + push, torsoY + 15], [baseX - 4 + push, torsoY + 18],
    [baseX - 12 + push, torsoY + 15]], '#29324e', INK, 1.8);
  line(ctx, [[baseX - 10 + push, torsoY + 13], [baseX - 6 + push, torsoY + 15]], '#68b0aa', 1.3);

  inkedLimb(ctx, [shoulder, elbow, wrist], skin, 6);
  line(ctx, [[elbow[0] + .7, elbow[1] - 1.3], [wrist[0] + 1, wrist[1] - 1.4]], light, 1.7);
  if (playing) {
    line(ctx, [wrist, [wrist[0] + 4, wrist[1] - 4], [wrist[0] + 7, wrist[1] - 3]], INK, 3.7);
    line(ctx, [wrist, [wrist[0] + 4, wrist[1] - 4], [wrist[0] + 7, wrist[1] - 3]], light, 1.65);
  } else {
    ellipse(ctx, wrist[0] + 2.8, wrist[1] - 1.5, 4.2, 3.8, light, INK, 1.3);
  }

  // Original cropped-haired guard, drawn from broad graphic shapes rather than text/detail noise.
  shape(ctx, [[headX - 6, headY + 9], [headX + 5, headY + 9], [headX + 6, headY + 18],
    [headX + 1, headY + 21], [headX - 7, headY + 16]], skin, INK, 1.8);
  shape(ctx, [[headX - 14, headY - 8], [headX + 6, headY - 10], [headX + 12, headY - 3],
    [headX + 12, headY + 2], [headX + 15, headY + 5], [headX + 11, headY + 6],
    [headX + 10, headY + 10], [headX + 4, headY + 14], [headX - 6, headY + 13],
    [headX - 13, headY + 8]], light, INK, 2.1);
  shape(ctx, [[headX - 15, headY + 4], [headX - 16, headY - 5], [headX - 13, headY - 11],
    [headX - 16, headY - 15], [headX - 9, headY - 14], [headX - 5, headY - 20],
    [headX, headY - 16], [headX + 7, headY - 19], [headX + 7, headY - 14],
    [headX + 15, headY - 11], [headX + 11, headY - 4], [headX + 5, headY - 7],
    [headX + 2, headY - 2], [headX - 5, headY - 6], [headX - 7, headY + 4],
    [headX - 11, headY + 8]], '#23243b', INK, 1.8);
  shape(ctx, [[headX - 13, headY - 8], [headX - 9, headY - 12], [headX + 3, headY - 15],
    [headX + 8, headY - 12], [headX + 4, headY - 11], [headX - 5, headY - 11]], '#52627c');
  line(ctx, [[headX - 13, headY - 1], [headX - 9, headY + 1], [headX - 5, headY - 1]], '#f3ac73', 1.7);
  ellipse(ctx, headX - 7.8, headY + 4.2, 2.8, 3, '#eaa182', INK, .9);
  line(ctx, [[headX + 5, headY - .4], [headX + 10.2, headY - 1.7]], INK, 1.5);
  ellipse(ctx, headX + 8.6, headY + 2.1, 1.35, 2.05, '#35273b');
  line(ctx, [[headX + 7, headY + 8], [headX + 10, headY + 8.5]], '#8a4851', .9);
  ctx.restore();
}

export function drawMangaBall(ctx, { x, y, radius, rotation = 0 }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  const r = radius;
  ellipse(ctx, 0, 0, r + .75, r + .75, '#3d2133');
  ctx.beginPath();
  ctx.arc(0, 0, r - .35, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#f69552';
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ellipse(ctx, -r * .32, -r * .43, r * .88, r * .67, '#ffc46f');
  shape(ctx, [[-r, r * .58], [r * .52, r * .2], [r, -r * .03], [r, r], [-r, r]], '#d95d4d');
  line(ctx, [[-r, r * .18], [0, -r * .03], [r, -r * .17]], '#512638', 1.2);
  ctx.beginPath();
  ctx.moveTo(-r * .31, -r);
  ctx.bezierCurveTo(r * .53, -r * .45, r * .5, r * .55, -r * .3, r);
  ctx.moveTo(-r * .7, -r * .77);
  ctx.bezierCurveTo(-r * .93, -r * .06, -r * .47, r * .52, r * .22, r);
  ctx.strokeStyle = '#512638';
  ctx.lineWidth = 1.15;
  ctx.stroke();
  line(ctx, [[-r * .48, -r * .47], [-r * .24, -r * .58]], PAPER, .9);
  ctx.restore();
}
