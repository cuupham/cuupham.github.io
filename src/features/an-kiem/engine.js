export const SAVE_KEY = 'tobirift:an-kiem-tran-phong:v1';
export const WORLD = Object.freeze({ width: 800, height: 420, lane: 170 });
export const ARTS = Object.freeze({
  blade: { label: 'Bền sức', help: '+24 HP tối đa' },
  breath: { label: 'Tụ khí', help: 'Hồi khí nhanh hơn 45%' },
  wind: { label: 'Lướt gió', help: 'Hồi lướt nhanh hơn 25%' },
});
export const CHAPTERS = Object.freeze([
  {
    title: 'Làng Sương', subtitle: 'Đêm đèn tắt', length: 2410,
    colors: ['#193655', '#435f79', '#e88f79'],
    story: 'Đêm hội vừa lên đèn, ấn trấn gió bỗng tắt. Linh lần theo dấu sáng cuối cùng của người giữ đèo.',
    end: 'Một mảnh ấn còn ấm. Tiếng chuông từ Cầu Nguyệt vọng lại, như gọi người mang nó về.',
    gates: [
      { x: 480, foes: ['rush', 'rush'] }, { x: 960, foes: ['ward', 'rush'] },
      { x: 1480, foes: ['seer', 'rush', 'ward'] }, { x: 1970, foes: ['ward', 'rush', 'seer', 'rush'] },
    ],
  },
  {
    title: 'Cầu Nguyệt', subtitle: 'Con đường qua mây', length: 2740,
    colors: ['#253250', '#566890', '#e0b49f'],
    story: 'Trên cầu, những linh ảnh không tranh mảnh ấn. Chúng chắn đường về phía người dân đang chạy nạn.',
    end: 'Linh nhận ra ấn không phải để nhốt gió, mà để dẫn gió ra khỏi thung lũng.',
    gates: [
      { x: 510, foes: ['seer', 'rush', 'ward'] }, { x: 1060, foes: ['rush', 'seer', 'rush'] },
      { x: 1625, foes: ['ward', 'seer', 'ward'] }, { x: 2215, foes: ['rush', 'seer', 'seer', 'ward'] },
    ],
  },
  {
    title: 'Đỉnh Trấn Phong', subtitle: 'Lời thề của đỉnh núi', length: 2920,
    colors: ['#23223e', '#544d76', '#e48d9e'],
    story: 'Trên đỉnh núi, Hộ Linh đã dùng thân mình giữ dòng xoáy. Mảnh ấn phải về bệ trước khi lớp vỏ bão vỡ.',
    end: 'Gió đổi hướng. Hộ Linh hạ mình, và Linh nhìn thấy dưới thung lũng, từng ngọn đèn lại lên.',
    gates: [
      { x: 520, foes: ['ward', 'rush', 'seer'] }, { x: 1110, foes: ['ward', 'seer', 'rush', 'ward'] },
      { x: 1720, foes: ['rush', 'seer', 'seer', 'ward'] }, { x: 2450, foes: ['boss'] },
    ],
  },
]);
const FOES = Object.freeze({
  rush: { hp: 57, speed: 116, wind: .34, rest: .76, reach: 89, depth: 31, damage: 11, color: '#ec8a7c' },
  ward: { hp: 84, speed: 67, wind: .57, rest: 1.05, reach: 104, depth: 43, damage: 19, color: '#d7a0ee' },
  seer: { hp: 46, speed: 77, wind: .8, rest: 1.17, reach: 245, depth: 34, damage: 14, color: '#f4c980' },
  boss: { hp: 322, speed: 82, wind: .67, rest: .99, reach: 146, depth: 54, damage: 23, color: '#ff9db0' },
});
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const timer = (x, dt) => Math.max(0, x - dt);
const sign = x => x < 0 ? -1 : 1;
const keys = Object.keys(ARTS);
export function sanitizeSave(value) {
  if (!value || typeof value !== 'object' || value.version !== 1 ||
      !Number.isInteger(value.stage) || value.stage < 0 || value.stage >= CHAPTERS.length ||
      !Array.isArray(value.arts) || value.arts.length !== value.stage ||
      value.arts.some(a => !keys.includes(a))) return null;
  return { version: 1, stage: value.stage, arts: [...value.arts] };
}
function makePlayer(arts) {
  const count = k => arts.filter(x => x === k).length;
  const max = 106 + count('blade') * 24;
  return {
    x: 96, y: 90, z: 0, vz: 0, dir: 1, max, hp: max, sp: 100, inv: 0,
    dash: 0, dashCd: 0, dashRate: .8 * Math.pow(.75, count('wind')),
    regen: 13 * (1 + count('breath') * .45), swing: 0, swingTime: 0, swingHit: false,
    combo: 0, comboWindow: 0, guarding: false, moving: false, hurt: 0, spell: 0,
  };
}
export function createRun(checkpoint) {
  const save = sanitizeSave(checkpoint) ?? { version: 1, stage: 0, arts: [] };
  return {
    mode: 'story', stage: save.stage, arts: save.arts, checkpoint: save, p: makePlayer(save.arts),
    enemies: [], gate: 0, locked: false, elapsed: 0, camera: 0, fx: [],
    serial: 0, notice: '', noticeTime: 0,
  };
}
export function begin(s) { if (s.mode !== 'story') return false; s.mode = 'play'; return true; }
export function pause(s) { if (s.mode !== 'play') return false; s.mode = 'pause'; return true; }
export function resume(s) { if (s.mode !== 'pause') return false; s.mode = 'play'; return true; }
export function choose(s, art) {
  if (s.mode !== 'upgrade' || !keys.includes(art) || s.stage >= CHAPTERS.length - 1) return null;
  return createRun({ version: 1, stage: s.stage + 1, arts: [...s.arts, art] });
}
export const retry = s => createRun(s.checkpoint);
function notify(s, text) { s.notice = text; s.noticeTime = 2.5; }
function pushEffect(s, kind, x, y, z = 0, dir = 1) { s.fx.push({ kind, x, y, z, dir, t: 0 }); }
function spawn(s, gate) {
  s.locked = true;
  s.enemies = gate.foes.map((type, i) => {
    const a = FOES[type];
    return {
      type, id: ++s.serial, x: gate.x + 127 + (i >> 1) * 115,
      y: [60, 118, 92, 151][i], dir: -1, hp: a.hp, max: a.hp, stun: 0,
      cool: .28 + i * .2, tell: 0, flash: 0, phase: 1, cast: 0, moving: false, color: a.color,
    };
  });
  notify(s, gate.foes.includes('boss') ? 'Hộ Linh xuất hiện' : 'Hóa giải linh ảnh để mở đường');
  pushEffect(s, 'gate', gate.x + 266, 80);
}
function strike(s, enemy, power, knock) {
  if (enemy.hp <= 0) return;
  enemy.hp = Math.max(0, enemy.hp - power);
  enemy.stun = enemy.type === 'boss' ? .045 : .23;
  enemy.flash = .22;
  if (enemy.type !== 'boss' && !enemy.tell) {
    enemy.x = clamp(enemy.x + knock, 22, CHAPTERS[s.stage].length - 24);
  }
  pushEffect(s, enemy.hp ? 'hit' : 'end', enemy.x, enemy.y, 22, s.p.dir);
}
function hurt(s, enemy, damage) {
  const p = s.p;
  if (p.inv || p.z > 33 || p.dash) return;
  if (p.guarding && p.sp >= 9 && (enemy.x - p.x) * p.dir >= -10) {
    p.sp -= 9; p.inv = .29;
    pushEffect(s, 'guard', p.x, p.y, 24, p.dir);
    return;
  }
  p.hp = Math.max(0, p.hp - damage);
  p.inv = .56; p.hurt = .23; p.swing = 0; p.combo = 0;
  p.x = clamp(p.x - sign(enemy.x - p.x) * 18, 25, CHAPTERS[s.stage].length - 24);
  pushEffect(s, 'hit', p.x, p.y, 22, -p.dir);
  if (!p.hp) { s.mode = 'lost'; notify(s, 'Linh đã kiệt sức'); }
}
function moveFoe(s, enemy, dt) {
  const p = s.p, a = FOES[enemy.type];
  enemy.cool = timer(enemy.cool, dt);
  enemy.flash = timer(enemy.flash, dt);
  enemy.stun = timer(enemy.stun, dt);
  enemy.moving = false;
  if (enemy.hp <= 0) return;
  if (enemy.type === 'boss' && enemy.hp <= enemy.max * .5 && enemy.phase === 1) {
    enemy.phase = 2; enemy.tell = 0; enemy.cool = .65;
    notify(s, 'Vỏ bão vỡ. Tránh vòng gió khi hiện dấu!');
    pushEffect(s, 'gate', enemy.x, enemy.y);
  }
  const dx = p.x - enemy.x, dy = p.y - enemy.y, far = enemy.type === 'seer';
  if (enemy.tell > 0) {
    enemy.tell -= dt;
    if (enemy.tell <= 0) {
      enemy.tell = 0;
      const wave = enemy.cast === 2;
      const range = wave ? 174 : a.reach, depth = wave ? 62 : a.depth;
      if (enemy.type === 'rush') enemy.x += enemy.dir * 31;
      if (wave || far) pushEffect(s, 'wave', enemy.x, enemy.y, 16, enemy.dir);
      else pushEffect(s, 'slash', enemy.x + enemy.dir * 43, enemy.y, 24, enemy.dir);
      if ((p.x - enemy.x) * enemy.dir >= -27 && Math.abs(p.x - enemy.x) <= range &&
          Math.abs(p.y - enemy.y) <= depth) hurt(s, enemy, wave ? 27 : a.damage);
      enemy.cool = enemy.phase === 2 ? .57 : a.rest;
    }
    return;
  }
  if (enemy.stun) return;
  enemy.dir = sign(dx);
  const range = a.reach * (far ? .88 : .75), depth = a.depth * .75;
  if (Math.abs(dx) <= range && Math.abs(dy) <= depth && !enemy.cool) {
    enemy.cast = enemy.type === 'boss' && enemy.phase === 2 ? 2 : 1;
    enemy.tell = enemy.cast === 2 ? .43 : a.wind;
    return;
  }
  const speed = a.speed * (enemy.type === 'boss' && enemy.phase === 2 ? 1.35 : 1);
  const vx = far && Math.abs(dx) < 105 ? -enemy.dir : Math.abs(dx) > range - 9 ? enemy.dir : 0;
  const vy = Math.abs(dy) > depth - 8 ? sign(dy) : 0;
  enemy.x = clamp(enemy.x + vx * speed * dt, 22, CHAPTERS[s.stage].length - 24);
  enemy.y = clamp(enemy.y + vy * speed * .72 * dt, 7, WORLD.lane - 7);
  enemy.moving = !!(vx || vy);
}
export function tick(s, input, dt) {
  if (s.mode !== 'play') return;
  dt = clamp(Number(dt) || 0, 0, .05);
  if (!dt) return;
  input ??= {};
  const p = s.p, stage = CHAPTERS[s.stage];
  s.elapsed += dt; s.noticeTime = timer(s.noticeTime, dt);
  for (const f of s.fx) f.t += dt;
  s.fx = s.fx.filter(f => f.t < (f.kind === 'gate' ? .72 : .38));
  for (const k of ['inv', 'dash', 'dashCd', 'comboWindow', 'hurt', 'spell']) p[k] = timer(p[k], dt);
  const x = clamp(Number(input.x) || 0, -1, 1), y = clamp(Number(input.y) || 0, -1, 1);
  if (x && !p.swing && !p.dash) p.dir = sign(x);
  p.guarding = !!input.guard && !p.swing && !p.dash && !p.hurt;
  p.sp = clamp(p.sp + p.regen * dt * (p.guarding ? .45 : 1), 0, 100);
  if (input.jump && !p.z && !p.hurt && !p.guarding && !p.dash) p.vz = 417;
  if (input.dash && !p.dashCd && p.sp >= 10 && !p.hurt) {
    p.sp -= 10; p.dash = .19; p.dashCd = p.dashRate; p.swing = 0; p.guarding = false;
    pushEffect(s, 'dash', p.x, p.y, p.z, p.dir);
  }
  if (p.z > 0 || p.vz > 0) {
    p.z = Math.max(0, p.z + p.vz * dt); p.vz -= 950 * dt;
    if (!p.z) p.vz = 0;
  }
  if (input.skill && !p.swing && !p.dash && !p.hurt && p.sp >= 40 && !p.spell) {
    p.sp -= 40; p.spell = .46; p.guarding = false;
    pushEffect(s, 'wave', p.x, p.y, p.z + 25, p.dir);
    for (const e of s.enemies) if ((e.x - p.x) * p.dir >= -22 &&
        Math.abs(e.x - p.x) < 243 && Math.abs(e.y - p.y) < 59) strike(s, e, 37, p.dir * 19);
  }
  if (input.attack && !p.swing && !p.spell && !p.hurt && !p.dash && !p.guarding) {
    p.combo = p.comboWindow ? p.combo % 3 + 1 : 1;
    p.swing = p.combo === 3 ? .32 : .23;
    p.swingTime = p.swing; p.swingHit = false; p.comboWindow = .77;
  }
  if (p.swing) {
    p.swing = timer(p.swing, dt);
    if (!p.swingHit && p.swing <= p.swingTime * .59) {
      p.swingHit = true;
      pushEffect(s, 'slash', p.x + p.dir * 42, p.y, p.z + 28, p.dir);
      for (const e of s.enemies) if ((e.x - p.x) * p.dir >= -22 &&
          Math.abs(e.x - p.x) < (p.combo === 3 ? 115 : 90) &&
          Math.abs(e.y - p.y) < 37 && p.z < 74) strike(s, e, [0, 13, 16, 25][p.combo], p.dir * (p.combo === 3 ? 21 : 8));
    }
  }
  const gate = stage.gates[s.gate];
  const limit = s.locked && gate ? gate.x + 384 : stage.length - 27;
  const low = s.locked && gate ? gate.x - 145 : 25;
  const slow = p.guarding ? .46 : p.hurt ? .38 : p.swing ? .6 : 1;
  const diagonal = x && y ? Math.SQRT1_2 : 1;
  p.moving = !!(x || y);
  p.x = clamp(p.x + (p.dash ? p.dir * 535 : x * 190 * slow * diagonal) * dt, Math.max(25, low), limit);
  p.y = clamp(p.y + y * 138 * slow * diagonal * dt, 8, WORLD.lane - 8);
  if (gate && !s.locked && p.x >= gate.x) spawn(s, gate);
  for (const e of s.enemies) if (s.mode === 'play') moveFoe(s, e, dt);
  if (s.mode === 'lost') return;
  if (s.locked && s.enemies.every(e => !e.hp)) {
    s.locked = false; s.enemies = []; s.gate++; p.sp = Math.min(100, p.sp + 24);
    if (s.gate === stage.gates.length) {
      s.mode = s.stage === CHAPTERS.length - 1 ? 'won' : 'upgrade';
      notify(s, stage.end);
    } else notify(s, 'Đã mở đường. Tiến về phía trước.');
  }
  s.camera = clamp(p.x - WORLD.width * .39, 0, stage.length - WORLD.width);
}
