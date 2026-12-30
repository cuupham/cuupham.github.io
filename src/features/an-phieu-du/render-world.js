export const WIDTH = 960;
export const HEIGHT = 540;
export const GROUND = 440;

export const COLORS = {
  ink: '#263948', paper: '#fff8e9', gold: '#ffcb64', shadow: '#172c3450',
  red: '#df6550', green: '#56a982', teal: '#138487',
};

const TERRAIN_ROWS = { 'ben-lach': 0, 'cho-doc-cam': 1, 'rung-truc': 2, 'deo-may': 3, 'mui-hai-au': 4 };

export function shape(ctx, fill, points) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

export function oval(ctx, fill, x, y, rx, ry) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function block(ctx, fill, x, y, w, h, radius = 5) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

export function stroke(ctx, color, width, points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

export function text(ctx, value, x, y, fill = COLORS.ink, size = 14, align = 'center') {
  ctx.textAlign = align;
  ctx.font = '700 ' + size + 'px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = fill;
  ctx.fillText(value, x, y);
}

export function paintHills(ctx, sky, hill, camera) {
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

export function horizon(ctx, image, palette, camera, stageWidth) {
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

export function weather(ctx, stage, palette, camera, time) {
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

export function terrain(ctx, step, palette, level, atlas) {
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

const HAZARD_RENDERERS = {
  ice(ctx, hazard, state) {
    const { x, w } = hazard;
    const platform = (state.objective.platforms ?? []).find(p => p.x === x && p.w === w
      && p.y >= hazard.y && p.y <= hazard.y + hazard.h);
    if (!platform) return;
    const y = platform.y;
    // Ice or wet bamboo follows the solid surface, not the simulation band above it.
    stroke(ctx, state.level.id === 'rung-truc' ? '#c8e99d' : '#d3f6ff', 2,
      [[x + 5, y + 2], [x + w - 5, y + 2]]);
    for (let i = 12; i < w - 15; i += 29) {
      stroke(ctx, '#d2fff0a0', 1.3, [[x + i, y + 7], [x + i + 7, y + 4], [x + i + 15, y + 5]]);
    }
  },
  wind(ctx, hazard, _state, time, active) {
    if (!active) return;
    const { x, w } = hazard;
    for (let row = hazard.y + 18; row < hazard.y + hazard.h; row += 23) {
      for (let end = x + 36; end <= x + w; end += 62) {
        const drift = Math.sin(time * 9 + row + end) * 4;
        stroke(ctx, '#effcffcc', 2,
          [[end + drift, row], [end - 27 + drift, row], [end - 19 + drift, row - 5]]);
      }
    }
  },
  water(ctx, hazard, _state, time, active) {
    const { x, w } = hazard;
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
  },
};

export function hazards(ctx, state, time) {
  const active = state.signal === 'red';
  for (const hazard of state.hazards ?? state.objective.hazards ?? []) {
    if (!Number.isFinite(hazard.x) || !Number.isFinite(hazard.w)) continue;
    HAZARD_RENDERERS[hazard.type]?.(ctx, hazard, state, time, active);
  }
}

export function anchor(ctx, point, active, past, inReach, palette, time, index) {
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

export function goal(ctx, state, accent, time, compact) {
  const { target, action } = state.objective;
  const { x } = target;
  const y = target.y ?? GROUND;
  const color = action === 'signal' ? ({ red: COLORS.red, yellow: COLORS.gold, green: COLORS.green }[state.signal] ?? accent) : accent;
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
