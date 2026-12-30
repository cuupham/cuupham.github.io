import { CHAPTERS, WORLD } from './engine.js?v=01a22f6ca736';

const { width: W, height: H } = WORLD;
const floor = y => 211 + y;
const ink = '#202339';
const bodies = {
  hero: ['#61a39b', '#385f6c', '#ffc87e'], rush: ['#8e5269', '#622f53', '#f3a798'],
  ward: ['#706494', '#463d64', '#d1a5f0'], seer: ['#a26b67', '#654d6a', '#ffe3a8'],
  boss: ['#6a486f', '#553553', '#ff9eb1'],
};
function polygon(g, points, fill, stroke, width = 2) {
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.closePath();
  g.fillStyle = fill; g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
}
function line(g, points, color, width = 2) {
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = width; g.strokeStyle = color; g.stroke();
}
function ellipse(g, x, y, rx, ry, color) {
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = color; g.fill();
}
const skyCache = new WeakMap();
function backplate(g, stage) {
  let cached = skyCache.get(g);
  if (cached?.stage === stage) return cached;
  const colors = CHAPTERS[stage].colors;
  const sky = g.createLinearGradient(0, 0, 0, 270);
  sky.addColorStop(0, colors[0]); sky.addColorStop(.71, colors[1]); sky.addColorStop(1, colors[2]);
  const road = g.createLinearGradient(0, 210, 0, H);
  road.addColorStop(0, stage === 1 ? '#3b405d' : '#494e63');
  road.addColorStop(.45, stage === 1 ? '#695770' : '#696276'); road.addColorStop(1, '#352f4a');
  cached = { stage, sky, road }; skyCache.set(g, cached);
  return cached;
}
function scenery(g, s, reduced) {
  const { sky, road } = backplate(g, s.stage);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const drift = reduced ? 0 : s.camera;
  const moon = 623 - drift * .055;
  ellipse(g, moon, 75, 43, 41, '#fadeb630'); ellipse(g, moon, 75, 29, 28, '#fbe4ba');
  ellipse(g, moon + 12, 71, 15, 19, '#eac298');
  for (let layer = 0; layer < 3; layer++) {
    const width = [162, 129, 106][layer], y = [143, 166, 187][layer];
    const off = drift * [.12, .24, .45][layer] % width;
    for (let i = -2; i < 10; i++) {
      const x = i * width - off, peak = 22 + (i + 17) * (7 + layer * 3) % 53;
      polygon(g, [[x - 27, y + 62], [x + 17, y - peak * .28], [x + 46, y - peak],
        [x + 73, y - peak * .44], [x + width + 48, y + 62]], ['#566b87', '#40506a', '#313d53'][layer]);
      if (layer === 0) polygon(g, [[x + 22, y - peak * .42], [x + 46, y - peak],
        [x + 69, y - peak * .5], [x + 49, y - peak * .64], [x + 41, y - peak * .68]], '#cabbc281');
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = ((i * 165 + 67 - s.camera * .72) % 1080 + 1080) % 1080 - 110;
    const y = 212 + (i % 2) * 6;
    if (s.stage === 0) {
      polygon(g, [[x + 9, y], [x + 9, y - 36], [x + 49, y - 50], [x + 81, y - 30], [x + 81, y]], '#575361', '#303649');
      polygon(g, [[x - 8, y - 34], [x + 36, y - 69], [x + 91, y - 42],
        [x + 90, y - 31], [x + 41, y - 55]], '#283447', '#242a3f');
      g.fillStyle = '#fbca91'; g.fillRect(x + 26, y - 27, 9, 12); g.fillRect(x + 56, y - 24, 8, 9);
      line(g, [[x + 45, y - 38], [x + 45, y - 23]], '#9e814b');
      ellipse(g, x + 45, y - 21, 4, 5, '#ffbc83');
    } else if (s.stage === 1) {
      polygon(g, [[x, y + 6], [x + 4, y - 66], [x + 11, y - 66], [x + 15, y + 6]], '#46455b');
      line(g, [[x - 48, y - 34], [x + 8, y - 24], [x + 49, y - 27], [x + 115, y - 49]], '#938193', 3);
      ellipse(g, x + 8, y - 69, 6, 5, '#fab781');
    } else {
      polygon(g, [[x, y + 4], [x + 17, y - 45], [x + 25, y - 74],
        [x + 36, y - 48], [x + 34, y + 4]], '#4b435b', '#302b42');
      line(g, [[x + 19, y - 39], [x + 26, y - 52], [x + 27, y - 32]], '#efa9bd', 2);
    }
  }
  g.fillStyle = road; g.fillRect(0, 210, W, H - 210);
  for (let i = 0; i < 26; i++) {
    const y = 215 + i * 8, x = ((i * 173 - s.camera) % 960 + 960) % 960 - 80;
    line(g, [[0, y], [W, y + 1]], '#dabca323', 1);
    line(g, [[x, y + 4], [x + 43 + i * 9 % 60, y + 4], [x + 62 + i * 9 % 60, y + 7]], '#ead5b33e', 1.25);
  }
  const gate = CHAPTERS[s.stage].gates[s.gate];
  if (!gate) return;
  const x = s.locked ? gate.x + 377 - s.camera : Math.min(W - 33, Math.max(22, gate.x - s.camera));
  if (s.locked) {
    g.fillStyle = '#f093bc33'; g.fillRect(x - 4, 211, 8, WORLD.lane); line(g, [[x, 208], [x, 384]], '#ffc3d2bd');
  } else polygon(g, [[x - 12, 203], [x - 12, 194], [x, 194], [x, 188],
    [x + 14, 198], [x, 209], [x, 203]], '#ffdb99', '#564459');
}
function figure(g, s, a, isHero, reduced) {
  const boss = a.type === 'boss', x = a.x - s.camera, y = floor(a.y), z = a.z ?? 0;
  const [coat, shade, glow] = bodies[isHero ? 'hero' : a.type];
  const skin = isHero ? '#f8d0ac' : '#dbc4d5';
  ellipse(g, x, y + 2, boss ? 37 : 22, boss ? 7 : 5, '#191f367c');
  if (!isHero && a.tell) {
    const width = a.cast === 2 ? 174 : { rush: 89, ward: 104, seer: 245, boss: 146 }[a.type];
    const depth = a.cast === 2 ? 62 : { rush: 31, ward: 43, seer: 34, boss: 54 }[a.type];
    polygon(g, [[x - a.dir * 14, y - 4], [x + a.dir * width * .62, y - depth],
      [x + a.dir * width, y], [x + a.dir * width * .62, y + depth], [x - a.dir * 14, y + 4]],
    '#ff87674c', '#ffd3a8e3', 1.5);
  }
  g.save(); g.translate(x, y - z);
  const size = boss ? 1.68 : a.type === 'ward' ? 1.16 : isHero ? 1.1 : 1;
  g.scale(a.dir * size, size);
  if (isHero && a.inv && !reduced && Math.floor(s.elapsed * 14) % 2) g.globalAlpha = .65;
  if (a.dash) { polygon(g, [[-58, -32], [14, -42], [13, -25], [-63, -21]], '#d6f7f26d'); g.rotate(.14); }
  const step = a.moving && !reduced ? Math.sin(s.elapsed * 17) * 12 : 0;
  const front = z ? 12 : step, back = z ? -8 : -step;
  const legs = [[[-7, -24], [-9 + back / 3, -12], [-9 + back, -2]], [[7, -24], [10 + front / 3, -12], [13 + front, -2]]];
  for (const leg of legs) { line(g, leg, ink, 13); line(g, leg, shade, 7); }
  line(g, [[-13 + back, -1], [-2 + back, -1]], ink, 5); line(g, [[10 + front, -1], [22 + front, -1]], ink, 5);
  if (isHero || boss) polygon(g, [[-12, -63], [-23, -57], [-48, -54 + step], [-33, -46], [-44, -38 + step / 2],
    [-27, -43], [-6, -51]], isHero ? '#d37162' : '#ab587f', ink);
  polygon(g, [[-12, -66], [-19, -53], [-15, -37], [-21, -26], [0, -21], [19, -28], [15, -52], [11, -66]], coat, ink, 3);
  polygon(g, [[-14, -59], [-5, -61], [-7, -31], [-19, -27], [-12, -40]], shade);
  polygon(g, [[0, -60], [11, -64], [14, -58], [8, -39], [2, -34], [-3, -38]], '#dfd5cc52');
  line(g, [[-15, -36], [0, -34], [16, -39]], ink, 6); line(g, [[0, -34], [7, -36]], glow, 3);
  polygon(g, [[-11, -80], [-6, -88], [7, -89], [14, -79], [11, -73], [6, -66], [-7, -68], [-12, -73]], skin, ink, 3);
  if (isHero) {
    polygon(g, [[-14, -78], [-16, -86], [-7, -92], [4, -96], [13, -90], [17, -83],
      [9, -83], [6, -86], [-3, -76], [-5, -84]], '#293448', ink, 2);
    line(g, [[4, -76], [9, -78]], ink, 1.9);
  } else {
    polygon(g, [[-13, -78], [-19, -85], [-13, -98], [-6, -89], [7, -88], [15, -97], [21, -86],
      [14, -78], [5, -83], [-5, -83]], shade, ink);
    line(g, [[-6, -77], [0, -74], [8, -76]], glow, 2.5);
    if (boss && a.phase === 2) line(g, [[-13, -91], [-17, -98], [-13, -106]], '#ffca89', 2.5);
  }
  const arm = isHero && a.guarding ? [24, -62]
    : (isHero ? a.swing : a.tell) ? [36, -45] : [17, -37 + step * .35];
  const armLine = [[10, -55], [20, -48], arm];
  line(g, [[-10, -55], [-20, -40], [-16, -27]], ink, 10);
  line(g, armLine, ink, 10); line(g, armLine, coat, 5);
  ellipse(g, ...arm, 3.8, 3.6, skin);
  const [ax, ay] = arm;
  if (isHero && a.guarding) polygon(g, [[ax, ay - 12], [ax + 16, ay - 8], [ax + 15, ay + 12],
    [ax + 1, ay + 18], [ax - 4, ay + 6]], '#6cddd657', '#d0f3c8', 2.5);
  else if (isHero) {
    const tip = a.swing ? [ax + 37, ay - (a.combo === 3 ? 24 : 12)] : [ax + 12, ay + 26];
    polygon(g, [[ax - 4, ay - 4], [ax + 3, ay - 3], tip, [tip[0] - 3, tip[1] + 4]], '#d9f1e5', '#34435b', 1.6);
    line(g, [[ax + 2, ay - 8], [ax - 2, ay + 5]], glow, 3);
  } else if (a.type === 'seer') {
    line(g, [[ax, ay + 23], [ax + 7, ay - 22]], '#eee1ba', 3);
    ellipse(g, ax + 7, ay - 23, 6, 6, glow);
  } else if (a.type === 'ward') polygon(g, [[17, -65], [33, -61], [32, -33],
    [22, -25], [12, -34], [10, -59]], '#575884', glow);
  if (a.flash || a.hurt) ellipse(g, 3, -46, 17, 14, '#ffb78d71');
  g.restore();
  if (!isHero) {
    const width = boss ? 76 : 36, top = y - (boss ? 174 : 108);
    g.fillStyle = '#27283f'; g.fillRect(x - width / 2, top, width, 5);
    g.fillStyle = glow; g.fillRect(x - width / 2, top, width * a.hp / a.max, 5);
    if (a.tell) { ellipse(g, x, top - 9, 5, 5, '#ffddaf'); }
  }
}
function effects(g, s, reduced) {
  for (const f of s.fx) {
    if (reduced && f.kind === 'dash') continue;
    g.save(); g.translate(f.x - s.camera, floor(f.y) - f.z); g.scale(f.dir, 1);
    g.globalAlpha = Math.max(0, 1 - f.t / (f.kind === 'gate' ? .72 : .38));
    if (f.kind === 'slash' || f.kind === 'wave') {
      const length = f.kind === 'wave' ? 172 : 49;
      polygon(g, [[-8, 16], [length * .3, -25], [length * .73, -27], [length, -11], [length * .66, 1], [length * .31, -5]],
      f.kind === 'wave' ? '#8fd9e397' : '#f7d492ca', '#fef1c6ca');
    } else if (f.kind === 'gate' || f.kind === 'guard') {
      g.beginPath(); g.ellipse(0, 0, 23 + f.t * 41, 9 + f.t * 25, 0, 0, Math.PI * 2);
      g.strokeStyle = f.kind === 'guard' ? '#b7f7c9' : '#f0acca'; g.lineWidth = 2; g.stroke();
    } else if (f.kind !== 'dash') {
      const width = 7 + f.t * 24;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256;
        line(g, [[Math.cos(a) * 5, Math.sin(a) * 5], [Math.cos(a) * width, Math.sin(a) * width]], '#ffdc9e');
      }
    }
    g.restore();
  }
}
export function draw(canvas, s, reduced = false) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const dpr = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1));
  const pixelWidth = Math.round(W * dpr);
  const pixelHeight = Math.round(H * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  scenery(g, s, reduced);
  const actors = [...s.enemies.filter(a => a.hp).map(a => [a, false]), [s.p, true]];
  actors.sort((a, b) => a[0].y - b[0].y);
  for (const [a, hero] of actors) figure(g, s, a, hero, reduced);
  effects(g, s, reduced);
}
