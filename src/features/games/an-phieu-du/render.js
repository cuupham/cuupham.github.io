import { ENEMIES } from './enemies.js';
import { SETS } from './engine.js?v=29a2eded1714';
import { assetUrl } from '../../shared/assets.js';

const WIDTH = 960;
const HEIGHT = 540;
const GROUND = 440;
const ASSETS = assetUrl('assets/images/games/an-phieu-du/');

const COLORS = {
  ink: '#263948', paper: '#fff8e9', gold: '#ffcb64', shadow: '#172c3450',
  red: '#df6550', green: '#56a982', teal: '#138487',
};

function shape(ctx, fill, points) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function oval(ctx, fill, x, y, rx, ry) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function block(ctx, fill, x, y, w, h, radius = 5) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function stroke(ctx, color, width, points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

function text(ctx, value, x, y, fill = COLORS.ink, size = 14, align = 'center') {
  ctx.textAlign = align;
  ctx.font = '700 ' + size + 'px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = fill;
  ctx.fillText(value, x, y);
}

function paintHills(ctx, sky, hill, camera) {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, sky);
  gradient.addColorStop(1, '#ffefcf');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  oval(ctx, '#fff0b8', 780, 106, 48, 48);
  for (let layer = 0; layer < 3; layer += 1) {
    ctx.globalAlpha = .18 + layer * .19;
    const peak = 308 + layer * 37;
    const shift = (camera * (.08 + layer * .05)) % 200;
    const points = [[-240, HEIGHT]];
    for (let x = -200; x <= WIDTH + 220; x += 100) {
      points.push([x - shift, peak + Math.sin((x + layer * 78) * .019) * (45 - layer * 8)]);
    }
    points.push([WIDTH + 220, HEIGHT]);
    shape(ctx, hill, points);
  }
  ctx.globalAlpha = 1;
}

function horizon(ctx, image, palette, camera, stageWidth) {
  if (!image?.naturalWidth) {
    paintHills(ctx, palette.sky, palette.hill, camera);
    return;
  }
  const scale = Math.max(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  const travel = Math.max(0, stageWidth - WIDTH);
  const parallax = travel ? Math.min(1, Math.max(0, camera / travel)) : .5;
  ctx.drawImage(image, -(w - WIDTH) * parallax, -(h - HEIGHT) * .4, w, h);
  const veil = ctx.createLinearGradient(0, HEIGHT * .32, 0, HEIGHT);
  veil.addColorStop(0, '#fff8e900');
  veil.addColorStop(.79, '#fff8e92d');
  veil.addColorStop(1, '#fff8e9a0');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function weather(ctx, stage, palette, camera, time) {
  const snow = stage === 'deo-may';
  const rain = stage === 'rung-truc';
  ctx.strokeStyle = palette.sky;
  ctx.lineWidth = rain ? 1.5 : 1;
  ctx.globalAlpha = rain ? .6 : .82;
  for (let i = 0; i < (snow || rain ? 43 : 15); i += 1) {
    const fall = (i * 79 + time * (rain ? 410 : snow ? 28 : 13)) % GROUND;
    const drift = ((i * 101 - camera * .13 + time * (rain ? 125 : 28)) % WIDTH + WIDTH) % WIDTH;
    if (rain) stroke(ctx, '#b8edec', 1.3, [[drift, fall], [drift - 9, fall + 17]]);
    else oval(ctx, snow ? '#fff9f2' : '#ffeea9', drift, fall, 1.1 + i % 3 * .5, 1.1 + i % 3 * .5);
  }
  ctx.globalAlpha = 1;
}

const TERRAIN_ROWS = { 'ben-lach': 0, 'cho-doc-cam': 1, 'rung-truc': 2, 'deo-may': 3, 'mui-hai-au': 4 };

function terrain(ctx, step, palette, level, atlas) {
  if (atlas?.naturalWidth && TERRAIN_ROWS[level] !== undefined) {
    const rowHeight = atlas.naturalHeight / 5;
    const top = TERRAIN_ROWS[level] * rowHeight;
    ctx.drawImage(atlas, 0, top, atlas.naturalWidth, rowHeight, 0, GROUND, step.width, HEIGHT - GROUND);
    const shade = ctx.createLinearGradient(0, GROUND + 6, 0, HEIGHT);
    shade.addColorStop(0, '#14292800');
    shade.addColorStop(1, '#14292888');
    ctx.fillStyle = shade;
    ctx.fillRect(0, GROUND + 6, step.width, HEIGHT - GROUND);
    for (const { x, y, w } of step.platforms ?? []) {
      block(ctx, '#162d3080', x + 4, y + 8, w, 15, 2);
      ctx.drawImage(atlas, x % 120, top, w * 2, 30, x, y, w, 17);
      ctx.fillStyle = '#fff2c32d';
      ctx.fillRect(x, y, w, 2);
    }
    return;
  }

  const snow = level === 'deo-may';
  const grass = level === 'rung-truc';
  const lip = snow ? '#ecf6f5' : grass ? '#a4c787' : '#f7cf8c';
  ctx.fillStyle = palette.ground;
  ctx.fillRect(0, GROUND, step.width, HEIGHT - GROUND);
  ctx.fillStyle = lip;
  ctx.fillRect(0, GROUND, step.width, 7);
  const gradient = ctx.createLinearGradient(0, GROUND + 8, 0, HEIGHT);
  gradient.addColorStop(0, '#26394804');
  gradient.addColorStop(1, '#2639486b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, GROUND + 8, step.width, HEIGHT - GROUND);
  for (let x = 20; x < step.width; x += 41) {
    const variation = x % 7;
    stroke(ctx, '#574f3b46', 2, [[x, GROUND + 19], [x + 14 + variation, GROUND + 19]]);
    oval(ctx, '#f1d39c55', x + 19, GROUND + 32 + variation * 4, 3 + variation / 2, 2);
  }
  for (const p of step.platforms ?? []) {
    block(ctx, COLORS.shadow, p.x + 3, p.y + 8, p.w, 17);
    block(ctx, palette.ground, p.x, p.y, p.w, 16);
    block(ctx, lip, p.x, p.y, p.w, 6, 3);
    for (let x = p.x + 19; x < p.x + p.w - 9; x += 34) {
      stroke(ctx, '#26394855', 2, [[x, p.y + 7], [x, p.y + 14]]);
    }
  }
}

function hazards(ctx, state, time) {
  for (const hazard of state.hazards ?? state.objective.hazards ?? []) {
    const { x, w, type } = hazard;
    if (!Number.isFinite(x) || !Number.isFinite(w)) continue;
    const active = state.signal === 'red';
    if (type === 'ice') {
      const platform = (state.objective.platforms ?? []).find(p => p.x === x && p.w === w
        && p.y >= hazard.y && p.y <= hazard.y + hazard.h);
      if (!platform) continue;
      const y = platform.y;
      // Ice or wet bamboo follows the solid surface, not the simulation band above it.
      stroke(ctx, state.level.id === 'rung-truc' ? '#c8e99d' : '#d3f6ff', 2,
        [[x + 5, y + 2], [x + w - 5, y + 2]]);
      for (let i = 12; i < w - 15; i += 29) {
        stroke(ctx, '#d2fff0a0', 1.3, [[x + i, y + 7], [x + i + 7, y + 4], [x + i + 15, y + 5]]);
      }
      continue;
    }
    if (type === 'wind') {
      if (!active) continue;
      for (let row = hazard.y + 18; row < hazard.y + hazard.h; row += 23) {
        for (let end = x + 36; end <= x + w; end += 62) {
          const drift = Math.sin(time * 9 + row + end) * 4;
          stroke(ctx, '#effcffcc', 2,
            [[end + drift, row], [end - 27 + drift, row], [end - 19 + drift, row - 5]]);
        }
      }
      continue;
    }
    if (type !== 'water') continue;
    const y = GROUND;
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    for (let pos = x; pos <= x + w; pos += 5) {
      ctx.lineTo(pos, y + Math.sin(pos * .14 + time * 7) * 2);
    }
    ctx.lineTo(x + w, y + 15);
    ctx.lineTo(x, y + 15);
    ctx.closePath();
    const wash = ctx.createLinearGradient(0, y - 2, 0, y + 15);
    wash.addColorStop(0, active ? '#ffbc6ee8' : '#9deef1bd');
    wash.addColorStop(1, '#296d8a00');
    ctx.fillStyle = wash;
    ctx.fill();
    if (active) {
      for (let pos = x + 12; pos < x + w - 8; pos += 23) {
        shape(ctx, '#fff2b7', [[pos - 4, y + 4], [pos, y - 5], [pos + 4, y + 4]]);
      }
    }
  }
}

function anchor(ctx, point, active, past, inReach, palette, time, index) {
  const border = active ? COLORS.gold : past ? COLORS.green : palette.accent;
  const pulse = active ? Math.sin(time * 5) * 2 + 1 : 0;
  stroke(ctx, '#543e37ad', 3, [[point.x, point.y - 26], [point.x, point.y - 10]]);
  oval(ctx, '#18323a44', point.x + 2, point.y + 2, 18 + pulse, 18 + pulse);
  oval(ctx, COLORS.ink, point.x, point.y, 15 + pulse, 15 + pulse);
  oval(ctx, border, point.x, point.y, 11, 11);
  if (index) {
    text(ctx, past ? '✓' : String(index), point.x, point.y + 4, COLORS.ink, 12);
  } else {
    oval(ctx, '#24434a', point.x, point.y, 6, 6);
  }
  if (inReach) {
    stroke(ctx, COLORS.paper, 2, [[point.x - 5, point.y + 19], [point.x, point.y + 24], [point.x + 5, point.y + 19]]);
  }
}

function goal(ctx, state, accent, time, compact) {
  const { target, action } = state.objective;
  const { x } = target;
  const y = target.y ?? GROUND;
  const color = action === 'signal' ? ({red: COLORS.red, yellow: COLORS.gold, green: COLORS.green}[state.signal] ?? accent) : accent;
  const floatY = Math.sin(time * 4) * 3;
  oval(ctx, COLORS.shadow, x, y + 2, 31, 8);
  block(ctx, COLORS.ink, x - 4, y - 42, 8, 43, 3);
  block(ctx, COLORS.ink, x - 22, y - 50, 44, 26, 5);
  block(ctx, color, x - 17, y - 45, 34, 16, 3);
  const mark = state.signal === 'green' ? '✓' : state.signal === 'red' ? '×' : '·';
  text(ctx, action === 'signal' ? mark : '•', x, y - 31, COLORS.ink, 19);
  shape(ctx, COLORS.paper, [[x - 7, y - 66 + floatY], [x + 7, y - 66 + floatY], [x, y - 57 + floatY]]);
  if (compact) return;
  const label = action === 'rescue' ? state.linked.length ? state.objective.rescue[state.rescued] ?? 'An toàn' : 'Móc dây'
    : { interact: 'Hành động', hook: 'Móc dây', signal: 'Tín hiệu', special: 'Nối hai bờ' }[action] ?? 'Mục tiêu';
  block(ctx, COLORS.ink, x - 53, y - 95 + floatY, 106, 24, 12);
  text(ctx, label, x, y - 78 + floatY, COLORS.paper, 12);
}

// Two steps per cycle. Pin the sole and the weapon hand independently in each cell.
const runPoses = [
  // ground line, hand x/y in a 256px cell
  [244, 185, 116], [241, 182, 136], [245, 175, 118],
  [246, 195, 98], [242, 181, 127], [246, 187, 106],
];

// Source rectangle, body pivot and fist in pixels on the action atlas.
const actionPoses = {
  launch:  [0, 0, 340, 375, 167, 356, 281, 235],
  rise:    [340, 0, 375, 375, 548, 331, 620, 170],
  fall:    [715, 0, 371, 375, 898, 353, 970, 208],
  guard:   [0, 375, 340, 371, 168, 720, 276, 601],
  strike:  [340, 375, 400, 371, 536, 719, 706, 549],
  recover: [740, 375, 346, 371, 912, 720, 984, 597],
  duck:    [0, 746, 340, 291, 150, 1012, 88, 915],
  slide:   [340, 746, 411, 291, 533, 998, 469, 928],
  brake:   [751, 746, 335, 291, 904, 1005, 960, 872],
  cast:    [0, 1037, 340, 411, 172, 1425, 298, 1111],
  swing:   [340, 1037, 359, 411, 518, 1420, 606, 1077],
  tuck:    [699, 1037, 387, 411, 889, 1395, 959, 1077],
};

// Source rectangles and planted foot/hand points on the supplemental blade atlas.
const bladeSwings = {
  1: { strike: [0, 0, 425, 385, 221, 353, 366, 255], recover: [425, 0, 425, 385, 643, 355, 731, 224] },
  2: { strike: [0, 385, 425, 386, 230, 749, 367, 477], recover: [425, 385, 425, 386, 650, 749, 768, 524] },
};
const bladeArcs = [
  { start: -1.10, end: .64, sweep: .60 },
  { start: .75, end: -.18, sweep: -.68 },
  { start: -1.52, end: .32, sweep: .85 },
];
const movingBlades = {
  air: {
    strike: [0, 0, 660, 650, 342, 528, 552, 388],
    recover: [660, 0, 657, 650, 965, 593, 1157, 301],
    arc: { start: -.51, end: .95, sweep: .82 },
  },
  low: {
    strike: [0, 650, 660, 544, 325, 1149, 597, 989],
    recover: [660, 650, 657, 544, 998, 1150, 1165, 944],
    arc: { start: -.21, end: .64, sweep: .50 },
  },
};

const gearPoses = {
  shield: [1, 0, 38, .50, .59, .04],
};
const strikeAngles = [-.22, .17, -.68];
const recoverAngles = [-.92, -.66, -1.09];

function heldBlade(ctx, gear, angle, reach, handX, hit) {
  const katana = gear === 'katana';
  const length = hit
    ? Math.min(katana ? 83 : 68, Math.max(48, (reach - handX - 4) / Math.cos(angle)))
    : katana ? 55 : 44;
  const width = katana ? 3.4 : 4.6;

  ctx.rotate(angle);
  // The hand sprite is composited over the continuous handle.
  stroke(ctx, '#222032', 7, [[-14, 0], [6, 0]]);
  stroke(ctx, '#95603c', 3.5, [[-13, 0], [4, 0]]);
  oval(ctx, '#e6ba62', -14, 0, 3, 3);
  shape(ctx, '#253247', [[4, -width], [length - 12, -width + 1],
    [length, katana ? -4 : 0], [length - 11, width - 2], [4, width]]);
  shape(ctx, '#7ea8b5', [[7, -width + 2], [length - 12, -width + 2],
    [length - 3, katana ? -3 : 0], [length - 12, width - 3], [7, width - 2]]);
  shape(ctx, '#f4ffff', [[8, -width + 2], [length - 12, -width + 2],
    [length - 3, katana ? -3 : 0], [10, 0]]);
  stroke(ctx, '#2b2733', 4, [[5, -width - 3], [5, width + 3]]);
  stroke(ctx, '#e6ba62', 2, [[5, -width - 2], [5, width + 2]]);
}

function scabbard(ctx, gear, poseName, lean, drawn) {
  const length = gear === 'katana' ? 58 : 49;
  ctx.save();
  const low = poseName === 'duck' || poseName === 'slide' || poseName === 'brake';
  ctx.translate(poseName === 'slide' ? -6 : -14, low ? -33 : -54);
  ctx.rotate((poseName === 'slide' ? 2.92 : low ? 2.62 : 2.12) + lean);
  stroke(ctx, '#282331', 9, [[0, 0], [length, 0]]);
  stroke(ctx, '#75503b', 6, [[2, 0], [length - 2, 0]]);
  stroke(ctx, '#e6ba62', 3, [[length - 3, -2], [length - 3, 2]]);
  if (!drawn) {
    stroke(ctx, '#253247', 6, [[-12, 0], [1, 0]]);
    stroke(ctx, '#bd8757', 3, [[-11, 0], [-3, 0]]);
  }
  stroke(ctx, '#e6ba62', 2, [[1, -5], [1, 5]]);
  ctx.restore();
}

function launcher(ctx, equipment, hit) {
  if (!equipment?.naturalWidth) {
    block(ctx, '#31566a', -4, -5, 30, 13, 5);
    oval(ctx, '#bcece6', 23, 2, 6, 6);
    return;
  }
  const cell = equipment.naturalWidth / 2;
  ctx.rotate(hit ? .26 : -.13);
  ctx.drawImage(equipment, cell, cell, cell, cell, -9, -25, 35, 35);
}

function hookLine(ctx, handX, handY, rope) {
  const angle = Math.atan2(rope.y - handY, rope.x - handX);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const scale = Math.min(1, Math.hypot(rope.x - handX, rope.y - handY) / 36);
  const tipX = handX + (dx * 24 - dy * 4) * scale;
  const tipY = handY + (dy * 24 + dx * 4) * scale;
  const line = [[tipX, tipY], [rope.x, rope.y]];
  stroke(ctx, '#583e37', 5, line);
  stroke(ctx, '#ffe5a0', 2, line);

  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  stroke(ctx, '#312b32', 7, [[-10, 0], [18, 0]]);
  stroke(ctx, '#bd7940', 4, [[-9, 0], [18, 0]]);
  stroke(ctx, '#4b382c', 5, [[17, 0], [22, -4], [27, -3], [29, 1], [24, 4]]);
  stroke(ctx, '#f4c46e', 2.5, [[17, 0], [22, -4], [27, -3], [29, 1], [24, 4]]);
  ctx.restore();
}

function actor(ctx, hero, image, sheet, actions, blades, moving, equipment, floor, hurtAge) {
  const { x, y, face, gear, action, rope } = hero;
  const run = action === 'run';
  const phase = hero.runDistance / 96;
  const stride = run ? Math.sin(phase * Math.PI * 2) * 7 : 0;
  let poseName = hero.pose;
  if (poseName === 'land') poseName = 'duck';
  if (poseName === 'vault') poseName = 'tuck';
  if (action === 'idle' && !poseName) poseName = 'recover';
  const bladeIndex = action === 'attack' && hero.swing?.gear === gear ? hero.swing.index : 0;
  const alternate = blades?.naturalWidth ? bladeSwings[bladeIndex]?.[poseName] : null;
  const movingBlade = moving?.naturalWidth && movingBlades[hero.movingStrike?.form];
  const movingPose = movingBlade && movingBlade[hero.movingStrike.phase];
  const pose = movingPose || alternate || (actions?.naturalWidth ? actionPoses[poseName] : null);
  const drawScale = movingPose ? .153 : alternate ? .245 : .255;
  const spritePivotY = pose?.[5];
  const runIndex = Math.floor(phase * runPoses.length) % runPoses.length;
  const runCell = !pose && run && sheet?.naturalWidth ? runPoses[runIndex] : null;
  const handX = pose ? (pose[6] - pose[4]) * drawScale : runCell ? (runCell[1] - 128) * .35 : 14;
  const handY = pose ? (pose[7] - spritePivotY) * drawScale : runCell ? (runCell[2] - runCell[0]) * .35 : -31;
  const direction = face < 0 ? -1 : 1;
  const elevation = Math.max(0, floor - y);
  const shadowSize = 1 - Math.min(.56, elevation / 230);
  oval(ctx, COLORS.shadow, x, floor + 2, 21 * shadowSize, 7 * shadowSize);
  if (rope) {
    const line = [[x + handX * direction, y + handY], [rope.x, rope.y]];
    stroke(ctx, '#583e32', 5, line);
    stroke(ctx, '#ffe5a0', 2, line);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  if (!rope && hurtAge >= 0 && hurtAge < .16) ctx.rotate(-.12 * (1 - hurtAge / .16));
  if (!pose && action === 'dodge') {
    ctx.rotate(Math.PI / 9);
    ctx.scale(1.13, .82);
  }
  const usesBlade = gear === 'sword' || gear === 'katana';
  const hit = movingPose ? hero.movingStrike.phase === 'strike' : hero.pose === 'strike' || (!pose && action === 'attack');
  if (usesBlade) {
    const drawn = !rope && (action === 'attack' || movingPose);
    scabbard(ctx, gear, poseName, run ? stride * .018 : 0, drawn);
    if (drawn) {
      const angle = hit ? movingPose ? .12 : strikeAngles[bladeIndex]
        : poseName === 'guard' ? -.96 : recoverAngles[bladeIndex];
      ctx.save();
      ctx.translate(handX, handY);
      heldBlade(ctx, gear, angle, SETS[gear].reach, handX, hit);
      ctx.restore();
    }
  } else if (gear === 'wind' || rope || hero.pose === 'vault') {
    // Sling gear across the back while both hands are occupied by the hook.
    const slung = rope || hero.pose === 'vault';
    ctx.save();
    ctx.translate(slung ? -12 : handX, slung ? -44 : handY);
    if (slung) ctx.rotate(-.95);
    if (gear === 'wind') launcher(ctx, equipment, hit && !slung);
    else if (equipment?.naturalWidth) {
      const cell = equipment.naturalWidth / 2;
      ctx.drawImage(equipment, cell, 0, cell, cell, -18, -18, 36, 36);
    }
    ctx.restore();
  }
  if (pose) {
    const [sx, sy, width, height, pivotX] = pose;
    ctx.drawImage(movingPose ? moving : alternate ? blades : actions, sx, sy, width, height,
      (sx - pivotX) * drawScale, (sy - spritePivotY) * drawScale, width * drawScale, height * drawScale);
  } else if (runCell) {
    const scale = .35;
    ctx.drawImage(sheet, runIndex % 3 * 256, Math.floor(runIndex / 3) * 256, 256, 256,
      -128 * scale, -runCell[0] * scale, 256 * scale, 256 * scale);
  } else if (image?.naturalWidth) {
    const height = 82;
    const width = image.naturalWidth * height / image.naturalHeight;
    ctx.drawImage(image, -width * .48, -height, width, height);
  } else {
    stroke(ctx, '#152c39', 7, [[-7, -17], [-10 + stride, -3]]);
    stroke(ctx, '#304754', 7, [[7, -17], [11 - stride, -2]]);
    shape(ctx, '#dfa347', [[-11, -41], [0, -28], [-24 - Math.abs(stride), -15], [-23, -31]]);
    block(ctx, '#228887', -14, -42, 29, 27, 9);
    block(ctx, '#e6af5a', -13, -22, 27, 7, 2);
    oval(ctx, '#f4b585', 0, -49, 14, 15);
    shape(ctx, '#273344', [[-16, -50], [-14, -61], [-6, -68], [8, -66], [16, -57], [13, -52], [7, -59], [3, -55], [-4, -58], [-8, -51]]);
    oval(ctx, '#263948', 6, -48, 1.6, 2.2);
    oval(ctx, '#263948', 12, -48, 1.4, 2);
    oval(ctx, '#f4b585', 14, -31, 6, 6);
  }
  if (usesBlade || gear === 'wind' || rope || hero.pose === 'vault') {
    ctx.restore();
    return;
  }
  ctx.translate(handX, handY);
  if (equipment?.naturalWidth) {
    const [column, row, size, gripX, gripY, followThrough] = gearPoses[gear];
    const cell = equipment.naturalWidth / 2;
    if (hit) ctx.rotate(followThrough);
    ctx.drawImage(equipment, column * cell, row * cell, cell, cell, -size * gripX, -size * gripY, size, size);
  } else if (gear === 'shield') {
    shape(ctx, '#264c68', [[-5, -12], [19, -12], [19, 4], [7, 14], [-5, 4]]);
    shape(ctx, '#92ccce', [[-1, -8], [15, -8], [15, 3], [7, 9], [-1, 3]]);
  } else if (gear === 'wind') {
    block(ctx, '#31566a', -4, -5, 30, 13, 5);
    oval(ctx, '#bcece6', 23, 2, 6, 5);
  }
  ctx.restore();
}

function attackMotion(ctx, enemy, progress) {
  const { left, right, bottom, spec } = enemy.attack;
  const width = right - left;
  if (spec.style === 'chain') {
    const start = enemy.face === 1 ? left : right;
    const end = start + enemy.face * width * (.68 + progress * .32);
    const y = bottom - 13;
    const points = [[start, y + 6]];
    for (let link = 1; link <= 8; link++) {
      const t = link / 8;
      points.push([start + (end - start) * t, y + Math.sin(t * 8 - progress * 5) * 4]);
    }
    stroke(ctx, '#31222a', 7, points);
    stroke(ctx, '#f9d0a1', 3, points);
    oval(ctx, '#fff3d0', end, points.at(-1)[1], 5, 3);
  } else if (spec.style === 'pulse') {
    const origin = (left + right) / 2;
    const radius = width * (.12 + .37 * progress);
    for (const direction of [-1, 1]) {
      const x = origin + direction * radius;
      stroke(ctx, '#fff1cd', 3, [[x - 9, bottom - 3], [x, bottom - 12], [x + 9, bottom - 3]]);
      oval(ctx, '#f3ca82', x, bottom - 4, 11, 2);
    }
  } else if (spec.style === 'trap') {
    const raise = Math.sin(progress * Math.PI);
    for (let x = left + 13; x < right; x += 17) {
      const peak = bottom - 9 - raise * (x % 3 + 19);
      shape(ctx, '#d9f38f', [[x - 6, bottom], [x + 3, peak], [x + 10, bottom]]);
      stroke(ctx, '#43633e', 2, [[x + 2, bottom], [x + 3, peak]]);
    }
  } else if (spec.style === 'cleave') {
    const start = enemy.face > 0 ? left : right;
    const end = start + enemy.face * width * (.65 + .32 * progress);
    const height = bottom - enemy.attack.top;
    ctx.beginPath();
    ctx.moveTo(start, bottom - height * .78);
    ctx.quadraticCurveTo((start + end) / 2, bottom + height * .27, end, bottom - height * .42);
    ctx.strokeStyle = '#fff3d0';
    ctx.lineWidth = 4 + 5 * Math.sin(Math.PI * progress);
    ctx.stroke();
  } else if (spec.style === 'ram') {
    const start = enemy.face > 0 ? left : right;
    const front = start + enemy.face * width * (.28 + progress * .70);
    for (let line = 0; line < 4; line++) {
      const y = bottom - 9 - line * 7;
      stroke(ctx, '#fff0c8', line === 0 ? 4 : 2,
        [[front - enemy.face * (16 + line * 8), y], [front, y]]);
    }
  } else if (spec.style === 'beam') {
    const y = enemy.attack.top + 13;
    stroke(ctx, '#ffd76e', 12, [[left, y], [right, y]]);
    stroke(ctx, '#fffdeb', 5, [[left, y], [right, y]]);
  }
}

function enemyWarning(ctx, enemy, reduced) {
  const { left, right, top, bottom, spec } = enemy.attack;
  const firing = enemy.action === 'strike';
  const progress = 1 - enemy.timer / enemy.duration;
  const shine = firing ? '#fff8da' : '#ffe2a0';
  if (spec.style === 'beam') {
    const y = top + 13;
    if (!firing) {
      for (let x = left + 5; x < right - 4; x += 17) oval(ctx, shine, x, y, 2.3, 2.3);
    } else attackMotion(ctx, enemy, reduced ? .55 : progress);
    return;
  }
  if (firing) {
    attackMotion(ctx, enemy, reduced ? .55 : progress);
    return;
  }
  const y = bottom - 5;
  for (let x = left + 8; x < right - 4; x += 21) {
    oval(ctx, '#482532de', x, y, 7, 4);
    if (spec.style === 'trap' || spec.style === 'pulse') {
      shape(ctx, shine, [[x - 4, y + 2], [x, y - 4], [x + 4, y + 2]]);
    } else {
      const offset = enemy.face * 4;
      stroke(ctx, shine, 2, [[x - offset, y - 3], [x + offset, y], [x - offset, y + 3]]);
    }
  }
}

const ATTACK_BODY = {
  chain: { lean: .14, squat: -.06 },
  pulse: { lean: .03, squat: -.12 },
  trap: { lean: -.06, squat: -.08 },
  cleave: { lean: .18, squat: .04 },
  ram: { lean: .19, squat: .08 },
  beam: { lean: .07, squat: .025 },
};

function easeBody(amount) {
  return amount * amount * (3 - 2 * amount);
}

function enemyBodyMotion(enemy, progress, stride, breath, walking) {
  const { moves } = enemy.profile;
  // Recovery clears the hitbox. The last move still determines how the body settles.
  const previousMove = enemy.action === 'recover' ? moves[(enemy.moveIndex - 1) % moves.length] : null;
  const style = ATTACK_BODY[(enemy.attack?.spec ?? previousMove)?.style];
  if (!style) return { lean: walking ? Math.sin(stride * .5) * .07 : 0, squash: breath };

  const brace = style.squat > 0 ? -.065 : -.04;
  const drawBack = style.lean > .10 ? -.11 : -.055;
  if (enemy.action === 'windup') {
    const load = easeBody(progress);
    return { lean: drawBack * load, squash: breath * (1 - load) + brace * load };
  }
  if (enemy.action === 'strike') {
    const release = easeBody(progress);
    return {
      lean: drawBack + (style.lean - drawBack) * release,
      squash: brace + (style.squat - brace) * release,
    };
  }

  const settle = 1 - easeBody(Math.min(1, progress / .48));
  return { lean: style.lean * settle, squash: style.squat * settle + breath * (1 - settle) };
}

function foes(ctx, enemies, time, image, reduced, compact) {
  for (const enemy of enemies) {
    if (enemy.attack) enemyWarning(ctx, enemy, reduced);
  }
  for (const enemy of enemies) {
    const { x, y, hp, maxHp, profile, action } = enemy;
    if (!hp && enemy.defeatTime <= 0) continue;
    const { size, boss, name, color, art, column } = profile;
    const sheet = image(art);
    const stride = enemy.stride * .22;
    const walking = action === 'run' && !reduced;
    const progress = enemy.duration ? 1 - enemy.timer / enemy.duration : 0;
    const windup = action === 'windup';
    const striking = action === 'strike';
    const recovering = action === 'recover';
    const pose = striking || (recovering && progress < .19) ? 2 : windup || (recovering && progress < .45) ? 1 : 0;
    const breath = reduced ? 0 : walking ? Math.sin(stride) * .065 : Math.sin(time * 4 + x) * .018;
    const { lean, squash } = reduced ? { lean: 0, squash: 0 }
      : enemyBodyMotion(enemy, Math.max(0, Math.min(1, progress)), stride, breath, walking);
    const fading = !hp ? enemy.defeatTime / .42 : 1;

    ctx.save();
    ctx.globalAlpha = fading;
    oval(ctx, COLORS.shadow, x, y + 2, size * .34, 7);
    ctx.save();
    const facing = enemy.face === -1 ? 1 : -1;
    const impact = reduced ? 0 : (enemy.hurtTime / .16) ** 2 * (enemy.impactStrength ?? 0);
    const recoil = impact * (enemy.impactDirection ?? 1);
    // Offset only the art. The collision rectangle and health bar stay anchored.
    ctx.translate(x + 7 * recoil, y + (hp ? 0 : (1 - fading) * 12));
    ctx.scale(facing * (1 + squash + impact * .08), 1 - squash - impact * .08);
    if (!reduced) ctx.rotate(lean + recoil * facing * .17);
    if (sheet?.naturalWidth) {
      const cell = sheet.naturalWidth / 4;
      const stepRow = walking ? (Math.sin(stride) < 0 ? 3 : 4) : pose;
      ctx.drawImage(sheet, column * cell, stepRow * cell, cell, cell, -size / 2, -size, size, size);
    } else {
      // Preserve the threat silhouette if the texture is still decoding.
      shape(ctx, '#262738', [[-size * .38, 0], [-size * .30, -size * .67],
        [-size * .09, -size * .79], [size * .31, -size * .60], [size * .40, 0]]);
      oval(ctx, color, -size * .16, -size * .43, 9, 3);
    }
    ctx.restore();
    if (hp && (boss || hp < maxHp)) {
      const bar = boss ? Math.max(size * .63, name.length * 7 + 10) : size * .52;
      const showName = boss && !compact;
      const barY = y - size - (showName ? 15 : 3);
      if (showName) {
        block(ctx, '#171d2cec', x - bar / 2, barY, bar, 20, 5);
        text(ctx, name, x, barY + 14, '#fff3d1', 12);
      }
      const hpY = barY + (showName ? 19 : 0);
      block(ctx, '#1d1526', x - bar / 2, hpY, bar, 6, 3);
      block(ctx, color, x - bar / 2 + 1, hpY + 1, (bar - 2) * hp / maxHp, 4, 2);
    }
    ctx.restore();
  }
}

function impactSparks(ctx, effect, reduced) {
  const { x, y, kind, ttl } = effect;
  const armored = kind === 'hit-armor';
  const core = kind === 'hit-core';
  const age = 1 - ttl / .34;
  const direction = (effect.face ?? 1) * (armored ? -1 : 1);
  const color = armored ? '#c6edff' : core ? '#fff3c1' : '#ffc983';
  ctx.globalAlpha = reduced ? 1 : Math.min(1, Math.max(0, (1 - age) * 1.65));
  const face = effect.face ?? 1;
  const contactX = x - face * 14;
  const contactY = y - 5;
  const symbol = armored
    ? [[0, -11], [9, -7], [7, 4], [0, 10], [-7, 4], [-9, -7]]
    : core
      ? [[0, -16], [4, -4], [15, 0], [4, 4], [0, 16], [-4, 4], [-15, 0], [-4, -4]]
      : [[0, -9], [9, 0], [0, 9], [-9, 0]];
  const points = symbol.map(([dx, dy]) => [contactX + dx, contactY + dy]);
  stroke(ctx, '#211b28', 5, [...points, points[0]]);
  shape(ctx, color, points);
  if (armored) {
    stroke(ctx, '#346071', 2, [[contactX - 4, contactY - 4], [contactX, contactY + 4], [contactX + 4, contactY - 4]]);
  }
  if (reduced) return;
  for (let i = -2; i <= 2; i++) {
    const distance = 8 + age * (core ? 27 : 19);
    const tip = [x + direction * distance, y + i * (4 + age * 7)];
    stroke(ctx, color, 2, [[tip[0] - direction * (core ? 11 : 6), tip[1] - i * 2], tip]);
  }
}

function effects(ctx, points, reduced) {
  for (const effect of points ?? []) {
    const { x, y, kind, ttl } = effect;
    if (kind.startsWith('enemy-')) continue;
    if (kind === 'hit' || kind === 'hit-armor' || kind === 'hit-core') {
      impactSparks(ctx, effect, reduced);
      continue;
    }
    if (reduced) continue;
    ctx.globalAlpha = Math.max(0, Math.min(1, (ttl ?? .3) * 3));
    const color = kind === 'hurt' ? '#f77561' : kind === 'hook' ? '#c7fff3' : '#ffdfa2';
    const spread = 14 + (1 - ctx.globalAlpha) * 12;
    if (kind === 'attack') {
      const age = 1 - ttl / .34;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(effect.face ?? 1, 1);
      ctx.globalAlpha = Math.max(0, 1 - age * 1.45);
      if (effect.gear === 'wind') {
        const travel = 43 + age * 155;
        oval(ctx, '#9befff', travel, 0, 12 - age * 5, 4);
        stroke(ctx, '#dbfcff', 2, [[travel - 25, 0], [travel, 0]]);
      } else {
        const guard = effect.gear === 'shield';
        const radius = SETS[effect.gear]?.reach ?? SETS.sword.reach;
        const { start, end, sweep } = movingBlades[effect.movingStrike]?.arc ?? bladeArcs[effect.swing ?? 0];
        const from = start + age * sweep;
        const to = end + age * sweep;
        const reverse = to < from;
        ctx.beginPath();
        ctx.arc(0, 0, radius, from, to, reverse);
        ctx.arc(0, 0, radius - 11, to, from, !reverse);
        ctx.closePath();
        const light = ctx.createLinearGradient(0, -radius, 0, radius);
        light.addColorStop(0, '#f5d39600');
        light.addColorStop(.48, guard ? '#c0f6ff' : '#fff6cc');
        light.addColorStop(1, '#edab50a0');
        ctx.fillStyle = light;
        ctx.fill();
      }
      ctx.restore();
    } else if (kind === 'land' || kind === 'dodge') {
      const age = 1 - ttl / .34;
      for (let i = 0; i < 5; i++) {
        oval(ctx, '#f4dbb0b0', x + (i - 2) * (5 + age * 12),
          y - Math.sin(age * Math.PI) * (4 + (i % 3) * 3), 5 + age * 3, 2);
      }
    } else if (kind === 'special') {
      ctx.beginPath();
      ctx.arc(x, y, spread, -1.2, 1.2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.stroke();
    } else {
      shape(ctx, color, [[x, y - spread], [x + 4, y - 3], [x + spread, y], [x + 4, y + 3], [x, y + spread], [x - 4, y + 3], [x - spread, y], [x - 4, y - 3]]);
    }
  }
  ctx.globalAlpha = 1;
}

export function createRenderer(canvas, backdrop) {
  const ctx = canvas.getContext('2d');
  const background = backdrop.getContext('2d', { alpha: false });
  const images = new Map();
  let painted;
  backdrop.addEventListener('contextrestored', () => { painted = undefined; });

  function requestImage(name) {
    if (!images.has(name)) {
      const element = new Image();
      const entry = { decoded: null };
      element.decoding = 'async';
      element.src = ASSETS + name + '.webp';
      entry.ready = element.decode().then(() => {
        entry.decoded = element;
      }, error => {
        images.delete(name);
        throw error;
      });
      images.set(name, entry);
    }
    return images.get(name);
  }

  function image(name) {
    return images.get(name)?.decoded;
  }

  function prepare(level, checkpoint = null) {
    const steps = checkpoint === null ? level.steps : [level.steps[checkpoint]];
    const names = new Set([level.art, 'terrain', 'an', 'an-run', 'an-actions',
      'an-swings', 'an-moving-strikes', 'gear-icons']);
    for (const step of steps) {
      for (const enemy of step.enemies) names.add(ENEMIES[enemy.type].art);
    }
    const pending = [...names].map(requestImage).filter(entry => !entry.decoded);
    return pending.length ? Promise.all(pending.map(entry => entry.ready)) : null;
  }

  function draw(state, reduced = false, compact = false) {
    if (!ctx || !state?.objective || !state.hero) return;
    const { level, objective: step, hero } = state;
    const camera = state.camera ?? 0;
    const time = reduced ? 0 : state.time ?? 0;
    const palette = { sky: '#b5dce3', hill: '#74aa93', ground: '#946d53', accent: '#ffcc74', ...level.palette };
    ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const scenery = image(level.art);
    if (background) {
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      if (painted?.level !== level || painted.scenery !== scenery
        || painted.camera !== camera || painted.width !== step.width) {
        horizon(background, scenery, palette, camera, step.width);
        painted = { level, scenery, camera, width: step.width };
      }
    } else horizon(ctx, scenery, palette, camera, step.width);
    if (!reduced) weather(ctx, level.id, palette, camera, time);
    ctx.save();
    ctx.translate(-camera, 0);
    terrain(ctx, step, palette, level.id, image('terrain'));
    hazards(ctx, state, time);
    goal(ctx, state, palette.accent, time, compact);
    const sequence = step.action === 'special' ? step.sequence ?? step.anchors?.map(point => point.id) ?? [] : [];
    const next = step.action === 'special' ? sequence[state.hookIndex ?? 0] : step.anchor;
    for (const point of step.anchors ?? []) {
      anchor(ctx, point, point.id === next, state.linked?.includes(point.id), state.anchor?.id === point.id,
        palette, time, sequence.indexOf(point.id) + 1);
    }
    foes(ctx, state.enemies ?? [], time, image, reduced, compact);
    let floor = GROUND;
    for (const platform of step.platforms ?? []) {
      if (hero.x >= platform.x - 5 && hero.x <= platform.x + platform.w + 5 && hero.y <= platform.y + 1) {
        floor = Math.min(floor, platform.y);
      }
    }
    actor(ctx, hero, image('an'), image('an-run'), image('an-actions'), image('an-swings'),
      image('an-moving-strikes'), image('gear-icons'), floor,
      reduced ? -1 : state.time - (state.lastDamage?.time ?? -1));
    effects(ctx, state.effects, reduced);
    ctx.restore();
  }
  return { prepare, draw };
}
