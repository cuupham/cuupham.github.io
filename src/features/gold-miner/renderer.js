// Original vector art. The engine owns all coordinates; this module only draws.
import { ITEM_TYPES, WORLD, hookPoint } from './engine.js?v=b5df5fb489e2';

const PALETTES = [
  { sky: '#f7d596', horizon: '#e6a36a', hills: '#bf7655', rim: '#ffca75', crust: '#bd7445', soil: '#975639', deep: '#593548', grains: '#ffd19b' },
  { sky: '#c9dfd6', horizon: '#94b8ab', hills: '#7c9491', rim: '#e6c47d', crust: '#a77646', soil: '#6c5746', deep: '#353a47', grains: '#eed59e' },
  { sky: '#f5bdac', horizon: '#d9938b', hills: '#a96875', rim: '#efb87b', crust: '#a96246', soil: '#794655', deep: '#452d4c', grains: '#fbc4a4' },
];
const INK = '#322537';
const cache = new WeakMap();

function polygon(ctx, points, fill, border, weight = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
}

function stroke(ctx, points, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function ellipse(ctx, fill, x, y, rx, ry = rx) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function star(ctx, x, y, radius, color) {
  const short = radius * .21;
  polygon(ctx, [
    [x, y - radius], [x + short, y - short], [x + radius, y], [x + short, y + short],
    [x, y + radius], [x - short, y + short], [x - radius, y], [x - short, y - short],
  ], color);
}

function randomDecor(seed) {
  let value = seed;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function layer(ctx, ground, color, points) {
  const { width, height } = WORLD;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, ground);
  for (const part of points) ctx.quadraticCurveTo(...part);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();
}

function scenery(ctx, palette, variant) {
  const { width, height, pivotY } = WORLD;
  const horizon = pivotY + 8;
  const rng = randomDecor(17431 + variant * 279);
  ctx.lineJoin = ctx.lineCap = 'round';
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, palette.sky);
  sky.addColorStop(1, palette.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon);
  ellipse(ctx, '#fff0ba', 672, 48, 29);
  ctx.globalAlpha = .36;
  for (const [x, y, scale] of [[112, 38, 1], [224, 61, .65], [583, 29, .72]]) {
    ellipse(ctx, '#fff4d6', x, y, scale * 33, scale * 8);
    ellipse(ctx, '#fff4d6', x - 7 * scale, y - 4 * scale, 12 * scale, 9 * scale);
  }
  ctx.globalAlpha = 1;
  polygon(ctx, [[0, 111], [74, 72], [133, 80], [207, 109], [289, 86], [347, 94], [430, 110], [509, 73], [585, 88], [684, 113], [756, 82], [800, 96], [800, horizon], [0, horizon]], palette.hills);
  ctx.fillStyle = palette.deep;
  ctx.globalAlpha = .27;
  ctx.fillRect(0, horizon - 5, width, 5);
  ctx.globalAlpha = 1;

  const soil = ctx.createLinearGradient(0, horizon, 0, height);
  soil.addColorStop(0, palette.crust);
  soil.addColorStop(.42, palette.soil);
  soil.addColorStop(1, palette.deep);
  ctx.fillStyle = soil;
  ctx.fillRect(0, horizon, width, height - horizon);
  ctx.globalAlpha = .26;
  layer(ctx, 223, palette.deep, [[88, 248, 168, 216], [236, 186, 331, 228], [414, 258, 496, 227], [550, 207, 631, 238], [716, 267, 800, 233]]);
  layer(ctx, 344, palette.deep, [[100, 307, 200, 359], [282, 401, 385, 368], [481, 335, 572, 371], [677, 407, 800, 353]]);
  ctx.globalAlpha = .18;
  layer(ctx, 180, palette.rim, [[94, 199, 176, 170], [272, 157, 383, 185], [477, 210, 576, 183], [698, 154, 800, 185]]);
  ctx.globalAlpha = .24;
  for (let i = 0; i < 86; i++) {
    const x = 8 + rng() * (width - 16);
    const y = horizon + 15 + rng() * (height - horizon - 18);
    const size = 1 + rng() * 4;
    ellipse(ctx, i % 4 ? palette.grains : palette.deep, x, y, size, size * .4);
  }
  ctx.globalAlpha = 1;

  stroke(ctx, [[0, horizon], [38, horizon + 2], [105, horizon - 1], [199, horizon + 3], [272, horizon - 2], [404, horizon + 1], [512, horizon - 2], [623, horizon + 3], [740, horizon], [800, horizon + 2]], palette.rim, 4);
  for (const x of [48, 177, 286, 530, 603, 753]) {
    stroke(ctx, [[x - 5, horizon - 2], [x, horizon - 11], [x + 4, horizon - 2]], '#766646', 3);
  }
}

const easeOut = n => 1 - (1 - Math.min(1, Math.max(0, n))) ** 2;
const REACTION_SECONDS = { collect: .82, miss: .64 };

function trackMotion(memo, state) {
  const { phase, event, elapsed } = state;
  if (event === memo.event) return;
  memo.event = event;
  switch (event?.type) {
    case 'round-start':
    case 'ready':
      memo.reaction = memo.blast = null;
      break;
    case 'drop':
      memo.launchedAt = elapsed;
      memo.reaction = null;
      break;
    case 'collect':
    case 'miss':
      memo.reaction = { type: event.type, at: elapsed };
      break;
    case 'blast':
      memo.blast = { at: elapsed, x: event.x, y: event.y };
      break;
    default:
      // Pause/resume change the last event, not the pose or its time.
      if (phase !== 'playing') memo.reaction = memo.blast = null;
  }
}

const WINCH_X = -9;
const WINCH_Y = -25;
const CRANK_R = 10;
const crankX = turn => WINCH_X - CRANK_R * Math.cos(turn);
const crankY = turn => WINCH_Y - CRANK_R * Math.sin(turn);
const RELEASE_GRIP = [-33, -26];

function minerPose(memo, state, cargo, reduced) {
  const { elapsed, hook, phase } = state;
  if (phase !== 'playing') {
    return { body: 0, lift: 0, tilt: 0, reach: RELEASE_GRIP, mood: 'alert', turn: 0 };
  }
  if (hook.mode === 'extend') {
    // A shove at release gives way to following the hook with their eyes.
    const release = reduced ? .65 : 1 - easeOut((elapsed - (memo.launchedAt ?? elapsed)) / .31);
    return { body: 3 + 6 * release, lift: 2, tilt: .18, reach: [-30 + 7 * release, -26 + 2 * release], mood: 'release', turn: 0 };
  }
  if (hook.mode === 'retract' && (cargo || memo.reaction?.type !== 'miss' ||
      elapsed - memo.reaction.at >= REACTION_SECONDS.miss)) {
    const load = Math.min(1, (ITEM_TYPES[cargo?.type]?.weight ?? 0) / 6.4);
    // Crank movement follows the rope's travel rather than wall-clock time.
    const turn = reduced ? 0 : -hook.length / 15;
    const sway = reduced ? 0 : Math.sin(turn);
    return {
      body: 5 - 4 * load + sway,
      lift: (sway - 1) * (1 + load),
      tilt: -.08 - .22 * load,
      reach: [crankX(turn), crankY(turn)],
      mood: load > .3 ? 'strain' : 'alert',
      turn,
    };
  }
  const reaction = memo.reaction;
  const age = elapsed - (reaction?.at ?? 0);
  if (reaction && age >= 0 && age < REACTION_SECONDS[reaction.type]) {
    const settle = reduced ? 1 : 1 - easeOut((age - .32) / (REACTION_SECONDS[reaction.type] - .32));
    if (reaction.type === 'collect') {
      const cheer = reduced ? 1 : easeOut(age / .10) * settle;
      return {
        body: -7 * cheer, lift: 6 * cheer, tilt: -.18 * cheer,
        reach: [-34 - 8 * cheer, -25 - 45 * cheer], mood: 'happy', turn: 0, cheer,
      };
    }
    return {
      body: 4 * settle, lift: -4 * settle, tilt: .3 * settle,
      reach: [-36, -25 - 29 * settle], mood: 'miss', turn: 0,
    };
  }

  const breathe = reduced ? 0 : Math.sin(elapsed * 3.4);
  return { body: 2 * breathe, lift: breathe, tilt: .04 * breathe, reach: RELEASE_GRIP, mood: 'alert', turn: 0 };
}

function drawMiner(ctx, pose, reduced) {
  const { body, lift, tilt, reach, mood, cheer } = pose;
  // The waist shifts with effort, but both soles stay planted on the platform.
  polygon(ctx, [[-79, -15], [-68, -15], [-67, -9], [-70, -8], [-89, -8], [-90, -10], [-86, -14]],
    '#76533e', INK, 2.5);
  polygon(ctx, [[-52, -15], [-42, -15], [-40, -12], [-34, -10], [-35, -8], [-53, -8], [-55, -10]],
    '#93684b', INK, 2.5);
  const hipX = body * .65;
  const hipY = -lift * .65;
  polygon(ctx, [[-72 + hipX, -26 + hipY], [-51 + hipX, -26 + hipY], [-46 + hipX, -22 + hipY],
    [-41, -15], [-54, -15], [-60 + hipX, -19 + hipY], [-69, -15], [-80, -16]],
    '#555468', INK, 2.5);
  stroke(ctx, [[-77, -17], [-70, -16]], '#9992a6', 1.5);
  stroke(ctx, [[-52, -16], [-43, -16]], '#a19bae', 1.5);

  const shoulder = [-52 + body, -34 - lift];
  const raised = mood === 'happy' || mood === 'miss';
  const elbow = [(shoulder[0] + reach[0]) * .5 - (raised ? 4 : 1),
    (shoulder[1] + reach[1]) * .5 + (raised ? 5 : mood === 'release' ? 4 : 12)];
  if (mood === 'happy') {
    // Second fist peeks out behind the helmet, a different silhouette from the miss.
    stroke(ctx, [[-72 + body, -33 - lift], [-81 + body, -44 - lift], [-87 + body, -54 - lift - 7 * cheer]], INK, 10);
    stroke(ctx, [[-72 + body, -33 - lift], [-81 + body, -44 - lift], [-87 + body, -54 - lift - 7 * cheer]], '#377a77', 6);
    ellipse(ctx, '#e9a477', -87 + body, -54 - lift - 7 * cheer, 4.2, 4.8);
  }

  ctx.save();
  ctx.translate(body, -lift);
  polygon(ctx, [[-75, -21], [-73, -35], [-58, -42], [-49, -32], [-45, -22], [-56, -18], [-72, -18]], '#397c72', INK, 3);
  stroke(ctx, [[-71, -23], [-51, -23]], '#8a6148', 3.5);
  stroke(ctx, [[-68, -33], [-67, -24]], '#dbaf72', 3);
  stroke(ctx, [[-58, -31], [-56, -24]], '#b88759', 2.5);

  ctx.translate(-62, -40);
  ctx.rotate(tilt);
  ctx.translate(62, 40);
  ellipse(ctx, INK, -62, -47, 15, 17);
  ellipse(ctx, '#e9a477', -61, -45, 12, 14);
  ellipse(ctx, '#f3c08e', -56, -43, 8, 11);
  polygon(ctx, [[-75, -45], [-73, -37], [-64, -32], [-53, -34], [-49, -39], [-57, -40], [-65, -44]], '#5c3d35');
  if (mood === 'happy') {
    stroke(ctx, [[-60, -46], [-57, -49], [-54, -46]], INK, 2);
    stroke(ctx, [[-58, -40], [-54, -38], [-51, -41]], '#fff2cc', 2.5);
  } else {
    ellipse(ctx, '#403135', -56, -47, 2);
    if (mood === 'strain') stroke(ctx, [[-62, -51], [-54, -48]], INK, 2.7);
    if (mood === 'miss') ellipse(ctx, INK, -53, -40, 2.6, 2.1);
  }
  polygon(ctx, [[-79, -52], [-77, -60], [-72, -66], [-63, -69], [-53, -66], [-49, -60], [-46, -52]], '#ffcb5a', INK, 3);
  stroke(ctx, [[-77, -58], [-70, -63], [-62, -64]], '#fff1b2', 2);
  stroke(ctx, [[-81, -51], [-45, -51]], '#8b603f', 4);
  ellipse(ctx, INK, -49, -57, 6, 5);
  ellipse(ctx, '#ace9d9', -48, -57, 3.4, 2.6);
  ctx.restore();

  // Ease the sleeve around the elbow instead of drawing a sharp corner.
  const wrist = [reach[0] + (elbow[0] - reach[0]) * .12, reach[1] + (elbow[1] - reach[1]) * .12];
  ctx.beginPath();
  ctx.moveTo(...shoulder);
  ctx.lineTo(shoulder[0] * .28 + elbow[0] * .72, shoulder[1] * .28 + elbow[1] * .72);
  ctx.quadraticCurveTo(...elbow, wrist[0] * .3 + elbow[0] * .7, wrist[1] * .3 + elbow[1] * .7);
  ctx.lineTo(...wrist);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#6cb4a1';
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ellipse(ctx, INK, ...reach, 5.6, 4.9);
  ellipse(ctx, '#f3c08e', ...reach, 4, 3.5);
  if (!reduced && cheer > .3) {
    star(ctx, -103, -68, 5 * cheer, '#fff5bb');
    star(ctx, -36, -88, 7 * cheer, '#fff5bb');
  }
}

function drawRig(ctx, pose, reduced) {
  const { pivotX: x, pivotY: y } = WORLD;
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, '#73442e', -24, 5, 84, 6);
  // The anchor and rope contact are fixed independently of the miner's pose.
  polygon(ctx, [[-94, 3], [-94, -8], [36, -8], [36, 3]], '#8d593d', INK, 3);
  stroke(ctx, [[-89, -5], [28, -5]], '#e9a359', 2);
  polygon(ctx, [[-29, -7], [-29, -32], [7, -32], [20, -7]], '#526367', INK, 4);
  ellipse(ctx, INK, WINCH_X, WINCH_Y, 17);
  ellipse(ctx, '#779497', WINCH_X, WINCH_Y, 13);
  for (let i = 0; i < 6; i++) {
    const angle = pose.turn + i * Math.PI / 3;
    stroke(ctx, [[WINCH_X, WINCH_Y], [WINCH_X + 9 * Math.cos(angle), WINCH_Y + 9 * Math.sin(angle)]],
      '#45595e', 2);
  }
  stroke(ctx, [[WINCH_X, WINCH_Y], [crankX(pose.turn), crankY(pose.turn)]], '#493e3e', 3.5);
  ellipse(ctx, '#f3ba68', WINCH_X, WINCH_Y, 4);
  ellipse(ctx, INK, crankX(pose.turn), crankY(pose.turn), 4);
  ellipse(ctx, '#cd9664', crankX(pose.turn), crankY(pose.turn), 2.7);
  stroke(ctx, [[-30, -23], RELEASE_GRIP], INK, 4);
  ellipse(ctx, '#b4774c', ...RELEASE_GRIP, 3.2, 2.5);
  ellipse(ctx, INK, 0, 0, 8);
  ellipse(ctx, '#dac18e', 0, 0, 5);
  drawMiner(ctx, pose, reduced);
  ctx.restore();
}

function drawGold(ctx) {
  polygon(ctx, [[-.92, .36], [-.86, -.34], [-.48, -.79], [.03, -.85], [.39, -.71], [.77, -.47], [.95, .12], [.72, .56], [.14, .8], [-.46, .73]], '#e68a2a', '#643822', .13);
  polygon(ctx, [[-.84, -.25], [-.47, -.74], [.11, -.79], [.54, -.56], [.69, -.09], [.19, .29], [-.44, .23]], '#ffce55');
  polygon(ctx, [[-.5, -.65], [.07, -.76], [.42, -.6], [-.12, -.45], [-.48, -.16], [-.68, -.28]], '#ffef9e');
  polygon(ctx, [[-.44, .23], [.19, .29], [.69, -.09], [.9, .1], [.66, .52], [.11, .72], [-.43, .64]], '#e99c32');
  stroke(ctx, [[-.46, .22], [.2, .29], [.65, -.07]], '#cc792b', .045);
}

function drawRock(ctx) {
  polygon(ctx, [[-.95, .32], [-.72, -.53], [-.34, -.75], [.21, -.7], [.53, -.42], [.87, -.22], [.97, .41], [.48, .66], [-.38, .73]], '#716e85', '#3b354c', .13);
  polygon(ctx, [[-.9, .24], [-.7, -.49], [-.32, -.69], [.18, -.64], [.51, -.36], [.15, -.06], [-.42, .32]], '#a09bb0');
  polygon(ctx, [[-.7, -.48], [-.32, -.65], [.08, -.56], [-.19, -.29], [-.49, -.23]], '#c2b6ba');
  stroke(ctx, [[.48, -.35], [.14, -.05], [.1, .24], [-.2, .38]], '#57546e', .075);
}

function drawDiamond(ctx) {
  polygon(ctx, [[-.95, -.25], [-.61, -.75], [.61, -.75], [.95, -.25], [0, .88]], '#4bbbd0', '#234854', .14);
  polygon(ctx, [[-.86, -.25], [-.58, -.69], [.58, -.69], [.86, -.25]], '#95eee7');
  polygon(ctx, [[-.86, -.25], [-.32, -.25], [0, .77]], '#70d8d8');
  polygon(ctx, [[.32, -.25], [.86, -.25], [0, .77]], '#318ba6');
  polygon(ctx, [[-.31, -.25], [0, -.68], [.31, -.25], [0, .76]], '#c5fff1');
  star(ctx, .56, -.43, .37, '#fff8d5');
}

function drawBag(ctx) {
  polygon(ctx, [[-.35, -.47], [-.62, -.82], [-.23, -.9], [.03, -.71], [.38, -.91], [.58, -.76], [.36, -.45], [.74, -.22], [.88, .36], [.62, .72], [-.6, .76], [-.88, .42], [-.77, -.24]], '#c99162', '#503b35', .14);
  ellipse(ctx, '#e5b486', -.17, .21, .46, .4);
  stroke(ctx, [[-.48, -.48], [0, -.43], [.44, -.47]], '#634634', .13);
  stroke(ctx, [[.32, -.43], [.43, -.2]], '#634634', .09);
  ctx.fillStyle = '#664a43';
  ctx.font = 'bold 1px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', -.03, .27);
}

function drawCrate(ctx) {
  polygon(ctx, [[-.87, -.69], [.71, -.72], [.87, -.45], [.87, .69], [-.87, .69]], '#a24b40', '#402533', .13);
  polygon(ctx, [[-.8, -.63], [.67, -.65], [.76, -.47], [-.74, -.48]], '#f48b68');
  stroke(ctx, [[-.77, .43], [.75, .43]], '#61323a', .1);
  ellipse(ctx, '#f3c26b', 0, -.1, .36);
  ctx.fillStyle = '#513b40';
  ctx.font = 'bold .52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, -.08);
  stroke(ctx, [[.32, -.69], [.35, -.96], [.62, -.99]], '#f5cb85', .09);
}

function drawMole(ctx) {
  // Dark rounded body + pale nose distinguish it from the crystals it carries.
  ellipse(ctx, '#39283e', .05, .29, .98, .58);
  ellipse(ctx, '#806075', -.13, .22, .68, .49);
  ellipse(ctx, '#a58084', -.3, .08, .42, .28);
  ellipse(ctx, '#bd9289', .49, .31, .44, .27);
  ellipse(ctx, '#ffb39d', .85, .29, .16, .14);
  ellipse(ctx, '#30233a', .53, .11, .1);
  ellipse(ctx, '#fff4d7', .55, .09, .027);
  ellipse(ctx, '#a58084', -.48, -.19, .24, .14);
  ellipse(ctx, '#e4aaa1', -.28, .7, .26, .13);
  ellipse(ctx, '#e4aaa1', .39, .65, .19, .12);
  ctx.save();
  ctx.translate(-.27, -.43);
  ctx.scale(.43, .43);
  drawDiamond(ctx);
  ctx.restore();
}

const itemArt = { gold: drawGold, rock: drawRock, diamond: drawDiamond, bag: drawBag, mole: drawMole };

function drawItem(ctx, item, x = item.x, y = item.y) {
  const size = item.radius;
  if (!Number.isFinite(size) || size <= 0) return;
  const family = ITEM_TYPES[item.type]?.family;
  ctx.save();
  ellipse(ctx, 'rgba(38,25,33,.29)', x + size * .08, y + size * .74, size * .85, size * .29);
  ctx.translate(x, y);
  ctx.scale(size, size);
  if (family === 'mole' && item.facing < 0) ctx.scale(-1, 1);
  const draw = itemArt[family] ?? (/tnt|barrel/i.test(item.type) ? drawCrate : drawRock);
  draw(ctx);
  ctx.restore();
}

function drawHook(ctx, state, position) {
  const { x, y } = position;
  const { hook } = state;
  ctx.lineJoin = ctx.lineCap = 'round';
  stroke(ctx, [[WORLD.pivotX + 1, WORLD.pivotY + 1], [x + 1, y + 1]], '#322839', 4.4);
  stroke(ctx, [[WORLD.pivotX, WORLD.pivotY], [x, y]], '#edd7a1', 2.25);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-hook.angle);
  ellipse(ctx, INK, 0, -2, 5.4);
  ellipse(ctx, '#eed48c', 0, -2, 3.35);
  const closed = hook.cargoId != null;
  for (const side of [-1, 1]) {
    const points = [[0, 1], [side * 6, 4], [side * (closed ? 6 : 10), 10], [side * (closed ? 2 : 5), 13]];
    stroke(ctx, points, '#2d2535', 4.9);
    stroke(ctx, points, '#e7b86a', 2.6);
  }
  ctx.restore();
}

function drawBlast(ctx, memo, elapsed, reduced) {
  if (!memo.blast) return;
  const { at, x, y } = memo.blast;
  const t = (elapsed - at) / .4;
  if (t > 1 || !Number.isFinite(x) || !Number.isFinite(y)) return;
  ctx.save();
  if (reduced) {
    ellipse(ctx, '#faaf5e', x, y, 18);
    ellipse(ctx, '#ffeab0', x, y, 11);
  } else {
    ctx.globalAlpha = 1 - t;
    ellipse(ctx, '#faaf5e', x, y, 18 + t * 25);
    ellipse(ctx, '#ffeab0', x, y, 11 + t * 17);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const radius = 17 + t * 46;
      star(ctx, x + radius * Math.cos(angle), y + radius * Math.sin(angle), 5.5 * (1 - t), '#ffda83');
    }
  }
  ctx.restore();
}

function getMemo(canvas, level) {
  const variant = Math.max(0, Math.trunc(level ?? 1) - 1) % PALETTES.length;
  const ratio = Math.min(2, Math.max(1, canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1));
  const size = Math.min(1600, Math.max(1, Math.round((canvas.clientWidth || WORLD.width) * ratio)));
  const height = Math.round(size * WORLD.height / WORLD.width);
  let memo = cache.get(canvas);
  if (!memo || memo.variant !== variant || memo.size !== size) {
    const scene = canvas.ownerDocument.createElement('canvas');
    scene.width = size;
    scene.height = height;
    const ctx = scene.getContext('2d');
    ctx.setTransform(size / WORLD.width, 0, 0, height / WORLD.height, 0, 0);
    scenery(ctx, PALETTES[variant], variant);
    memo = {
      ...memo, variant, size, height, scene,
      motion: memo?.motion ?? canvas.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)'),
    };
    cache.set(canvas, memo);
  }
  if (canvas.width !== size) canvas.width = size;
  if (canvas.height !== height) canvas.height = height;
  return memo;
}

/**
 * Draw the current engine state at its fixed aspect ratio. CSS owns layout.
 * Assigning a device-responsive backing store happens only on resize.
 */
export function renderMine(canvas, state) {
  const memo = getMemo(canvas, state.level);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(memo.scene, 0, 0);
  ctx.setTransform(memo.size / WORLD.width, 0, 0, memo.height / WORLD.height, 0, 0);
  ctx.lineJoin = ctx.lineCap = 'round';
  const point = hookPoint(state);
  let cargo;
  for (const item of state.items) {
    if (item.removed) continue;
    if (item.id === state.hook.cargoId || item.caught) {
      if (item.id === state.hook.cargoId) cargo = item;
      continue;
    }
    drawItem(ctx, item);
  }
  if (cargo) {
    const offset = cargo.radius * .48 + 6;
    drawItem(ctx, cargo, point.x + Math.sin(state.hook.angle) * offset, point.y + Math.cos(state.hook.angle) * offset);
  }
  drawHook(ctx, state, point);
  trackMotion(memo, state);
  const reduced = Boolean(memo.motion?.matches);
  drawRig(ctx, minerPose(memo, state, cargo, reduced), reduced);
  drawBlast(ctx, memo, state.elapsed, reduced);
}
