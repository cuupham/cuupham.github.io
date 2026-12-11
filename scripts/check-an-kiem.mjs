import assert from 'node:assert/strict';
import { CHAPTERS, sanitizeSave, createRun, begin, pause, resume, retry, choose, tick } from '../src/features/an-kiem/engine.js';

const dt = 1 / 120;
for (const invalid of [
  null, 'missing', { version: 0, stage: 0, arts: [] }, { version: 1, stage: -1, arts: [] },
  { version: 1, stage: 3, arts: ['wind', 'blade', 'breath'] }, { version: 1, stage: 2, arts: ['blade'] },
  { version: 1, stage: 1, arts: ['unknown'] },
]) assert.equal(sanitizeSave(invalid), null);
const start = createRun();
assert.equal(start.mode, 'story'); assert(begin(start));
const at = start.p.x;
tick(start, { x: 1, y: 1, jump: true }, dt);
assert(start.p.x > at && start.p.y > 90 && start.p.z > 0);
const motion = start.p.x;
assert(pause(start)); for (let i = 0; i < 120; i++) tick(start, { x: 1 }, dt);
assert.equal(start.p.x, motion); assert(resume(start));
const dash = start.p.x; tick(start, { dash: true }, dt);
assert(start.p.x - dash > 3 && start.p.sp < 100);
assert(createRun({ version: 1, stage: 1, arts: ['wind'] }).p.dashRate < start.p.dashRate);
const fail = createRun(); begin(fail);
for (let i = 0; i < 4000 && fail.mode === 'play'; i++) {
  tick(fail, fail.p.x < CHAPTERS[0].gates[0].x + 30 ? { x: 1 } : {}, dt);
}
assert.equal(fail.mode, 'lost'); assert.equal(fail.p.hp, 0);
const retried = retry(fail);
assert.equal(retried.mode, 'story'); assert.equal(retried.p.hp, retried.p.max);

let run = createRun(), sawBoss = false, sawSurge = false, sawGuard = false, sawCombo = false;
const results = [];
for (let chapter = 0; chapter < CHAPTERS.length; chapter++) {
  assert.equal(run.stage, chapter); assert(begin(run));
  for (let i = 0; i < 20000 && run.mode === 'play'; i++) {
    const p = run.p;
    const enemies = run.enemies.filter(e => e.hp);
    const target = enemies.sort((a, b) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y)
      - Math.abs(b.x - p.x) - Math.abs(b.y - p.y))[0];
    let input = { x: 1 };
    if (target) {
      const dx = target.x - p.x, dy = target.y - p.y;
      const threatened = enemies.some(e => e.tell && Math.abs(e.x - p.x) < 245
        && Math.abs(e.y - p.y) < 45 && (p.x - e.x) * e.dir > 0);
      input = {
        x: Math.abs(dx) > 55 || dx * p.dir < 0 ? Math.sign(dx) : 0,
        y: Math.abs(dy) > 10 ? Math.sign(dy) : 0,
        attack: Math.abs(dx) < 95 && Math.abs(dy) < 38,
        guard: threatened && p.sp > 14, jump: threatened && p.sp < 14,
        skill: Math.abs(dx) < 211 && Math.abs(dy) < 54 && p.sp >= 40 && p.dir * dx > 0,
      };
    }
    tick(run, input, dt);
    sawGuard ||= run.fx.some(f => f.kind === 'guard'); sawCombo ||= run.p.combo === 3;
    for (const enemy of run.enemies) {
      if (enemy.type === 'boss') { sawBoss = true; sawSurge ||= enemy.phase === 2; }
    }
  }
  assert.equal(run.gate, CHAPTERS[chapter].gates.length);
  assert.equal(run.mode, chapter === CHAPTERS.length - 1 ? 'won' : 'upgrade');
  results.push([run.stage + 1, run.gate, Number(run.elapsed.toFixed(2))]);
  if (chapter < CHAPTERS.length - 1) {
    run = choose(run, chapter === 0 ? 'blade' : 'breath'); assert(run);
    assert.deepEqual(sanitizeSave(JSON.parse(JSON.stringify(run.checkpoint))), run.checkpoint);
    assert.equal(run.p.max, 130);
  }
}
assert(sawBoss && sawSurge && sawGuard && sawCombo);
assert.equal(choose(run, 'wind'), null);
console.log('Ấn Kiếm [hồi, số đợt, số giây mô phỏng theo đầu vào]:', results);
