import assert from 'node:assert/strict';
import test from 'node:test';
import { beginRound, buy, closeRound, createClock, createRun, discard, drop, firstContact, openRound, step, takeEvents, tip, togglePause } from '../../src/features/gold-miner/engine.js';
import { BANK_TICKS, FIELD, ITEMS, ROUND_TICKS, drawBag, groupFor, makeLayout, makeOffers, targetFor } from '../../src/features/gold-miner/levels.js';

const ticks = (run, count) => { for (let i = 0; i < count; i++) step(run); };
const playing = (items = null) => {
  const run = createRun(303);
  openRound(run);
  beginRound(run);
  if (items) run.objects = items;
  return run;
};
const obj = (kind, id, x, y, extra = {}) => ({ ...ITEMS[kind], kind, id, x, y, ...extra });

test('targets and group rollover never conflate passing a stage with winning the game', () => {
  const levels = [1, 2, 3, 4, 8, 10, 11, 15, 16, 20, 21, 50];
  assert.deepEqual(levels.map(targetFor), [650, 1195, 2010, 3095, 10135, 15275, 18250, 32850, 37175, 57175, 62850, 344875]);
  assert.deepEqual(levels.map(groupFor), [1, 2, 3, 4, 8, 10, 6, 10, 1, 5, 6, 5]);
  for (const n of [10, 15, 20]) {
    const run = playing();
    run.level = n;
    run.goal = run.money = targetFor(n);
    assert.ok(closeRound(run));
    assert.equal(run.phase, 'shop');
    assert.ok(openRound(run));
    assert.equal(run.level, n + 1);
    assert.equal(run.goal, targetFor(n + 1));
  }
});

test('all 30 authored layouts are distinct, in bounds, well spaced and inside the sweep', () => {
  const keys = new Set();
  for (let group = 1; group <= 10; group++) for (let variant = 0; variant < 3; variant++) {
    const layout = makeLayout(group, variant);
    const ids = new Set();
    let accessibleValue = 0;
    keys.add(JSON.stringify(layout.map(({ kind, x, y }) => [kind, x, y]).sort()));
    for (const item of layout) {
      const { id, x, y, radius } = item;
      assert.ok(!ids.has(id)); ids.add(id);
      assert.ok(x - radius >= 12 && x + radius <= FIELD.width - 12);
      assert.ok(y - radius > FIELD.y + FIELD.rest && y + radius < FIELD.height - 12);
      assert.ok(Math.abs(Math.atan2(x - FIELD.x, y - FIELD.y)) < FIELD.sweep);
      for (const other of layout.filter(cell => cell.id < id)) {
        assert.ok(Math.hypot(x - other.x, y - other.y) >= radius + other.radius + 1, `group ${group} variant ${variant}: ${id}/${other.id}`);
      }
      if (item.kind !== 'bag') accessibleValue += item.value;
    }
    assert.ok(accessibleValue > Math.min(2500, targetFor(group) - targetFor(Math.max(1, group - 1))));
  }
  assert.equal(keys.size, 30);
});

test('swept collision chooses near surface, and ties by stable ID without tunneling', () => {
  const a = { x: 320, y: 100 }, b = { x: 320, y: 400 };
  const tight = obj('diamond', 1, 320, 151);
  const wide = obj('boulder', 2, 320, 157);
  assert.equal(firstContact(a, b, [tight, wide]).item.id, 2);
  assert.equal(firstContact(a, b, [{ ...wide, id: 7 }, wide]).item.id, 2);
  assert.equal(firstContact(a, b, [obj('diamond', 3, 400, 170)]), null);
  assert.equal(firstContact(a, { x: 320, y: 103 }, [tight]), null);
});

test('miss, heavy catch and repeat input never award duplicate money', () => {
  const run = playing([]);
  assert.ok(drop(run));
  assert.equal(drop(run), false);
  ticks(run, 160);
  assert.equal(run.money, 0);
  assert.equal(run.hook.mode, 'swing');
  run.hook.angle = 0; // independent geometry fixture
  run.objects = [obj('boulder', 3, 320, 169)];
  assert.ok(drop(run));
  while (run.hook.mode !== 'bank') step(run);
  assert.equal(run.money, 0);
  ticks(run, BANK_TICKS - 1);
  assert.equal(run.money, 0);
  step(run);
  assert.equal(run.money, 500);
  ticks(run, 100);
  assert.deepEqual(takeEvents(run).filter(event => event.type === 'cashCommitted').map(x => x.id), [3]);
});

test('150 ms bank pause accepts one queued shot without advancing the deadline or double-paying', () => {
  assert.equal(BANK_TICKS, 9);
  const run = playing([obj('diamond', 1, 320, 145)]);
  assert.equal(drop(run), true);
  while (run.hook.mode !== 'bank') step(run);
  assert.equal(drop(run), true);
  assert.equal(drop(run), false);
  const arrival = run.tick;
  ticks(run, BANK_TICKS - 1);
  assert.equal(run.hook.mode, 'bank');
  assert.equal(run.money, 0);
  step(run);
  assert.equal(run.tick - arrival, 9);
  assert.equal(run.hook.mode, 'out');
  assert.equal(run.money, 600);
  assert.equal(takeEvents(run).filter(event => event.type === 'cashCommitted').length, 1);

  const tie = playing([]);
  tie.tick = ROUND_TICKS - 1;
  Object.assign(tie.hook, { mode: 'bank', pending: obj('diamond', 1, 320, 145), bankAt: ROUND_TICKS });
  assert.ok(drop(tie));
  step(tie);
  assert.equal(tie.money, 0);
  assert.equal(tie.phase, 'failed');
  assert.equal(tie.hook.queuedDrop, false);
});

test('deadline and stop at exact target, one dollar short and with an unbanked payload', () => {
  for (const amount of [649, 650]) for (const manual of [false, true]) {
    const run = playing();
    run.money = amount;
    run.tick = ROUND_TICKS - 1;
    run.hook.mode = 'bank';
    run.hook.pending = obj('diamond', 3, 320, 100);
    run.hook.bankAt = ROUND_TICKS;
    if (manual) assert.ok(closeRound(run));
    else step(run);
    assert.equal(run.phase, amount === 649 ? 'failed' : 'shop');
    assert.equal(run.money, amount);
    assert.equal(closeRound(run), false);
    assert.equal(run.hook.pending, null);
    assert.equal(takeEvents(run).filter(e => e.type === 'roundClosed').length, 1);
  }
  const before = playing();
  before.money = 50;
  before.tick = ROUND_TICKS - 2;
  Object.assign(before.hook, { mode: 'bank', pending: obj('diamond', 3, 320, 100), bankAt: ROUND_TICKS - 1 });
  ticks(before, 2);
  assert.equal(before.phase, 'shop');
  assert.equal(before.money, 650);
});

test('portable dynamite only discards a held object; a barrel chains locally and does not score', () => {
  const run = playing([obj('boulder', 1, 320, 185)]);
  run.dynamite = 2;
  assert.equal(discard(run), false);
  drop(run);
  while (!run.hook.held) step(run);
  assert.ok(discard(run));
  assert.equal(discard(run), false);
  ticks(run, 150);
  assert.equal(run.money, 0);
  assert.equal(run.dynamite, 1);

  run.hook.angle = 0;
  run.objects = [obj('barrel', 0, 320, 180), obj('barrel', 1, 400, 180), obj('diamond', 2, 500, 180), obj('diamond', 3, 501, 180)];
  drop(run);
  ticks(run, 40);
  assert.deepEqual(run.objects.map(x => x.id), [3]);
  assert.equal(run.money, 0);
  assert.equal(run.dynamite, 1);
  assert.equal(takeEvents(run).filter(x => x.type === 'blast').length, 2);
});

test('bag branches, ranges, fixed draw and separate next-level layout RNG', () => {
  const rng = (face, pick = .999999) => { const vals = [0, (face + .1) / 6, pick]; return () => vals.shift(); };
  for (const stock of [3, 4]) {
    const plain = Array.from({ length: 6 }, (_, i) => drawBag(rng(i), false, stock));
    const luck = Array.from({ length: 6 }, (_, i) => drawBag(rng(i), true, stock));
    assert.deepEqual(plain.map(x => x.amount), [600, 600, 600, 5, stock === 3 ? 1 : 199, 800]);
    assert.deepEqual(luck.map(x => x.amount), [5, 5, stock === 3 ? 1 : 599, stock === 3 ? 1 : 599, 700, 700]);
  }
  const run = playing();
  const plain = playing();
  for (const r of [run, plain]) { r.money = 900; closeRound(r); }
  run.dynamite = 4;
  run.modifiers.clover = true;
  openRound(run); openRound(plain);
  const shape = state => state.objects.map(x => [x.id, x.kind, x.x, x.y]);
  assert.deepEqual(shape(run), shape(plain));
  const bag = run.objects.find(x => x.kind === 'bag');
  const saved = { ...bag };
  run.dynamite = 0;
  assert.deepEqual(bag, saved);
});

test('shop availability, extrema, stock cap, purchase idempotence and modifier lifecycle', () => {
  assert.deepEqual(makeOffers(4, 0, () => 0).map(o => o.price), [9, 100, 9, 1, 201]);
  assert.deepEqual(makeOffers(4, 5, () => .999).map(o => o.id), []);
  const draws = [.999999, 0, .999999, 0, .999999, 0, .999999, 0, .999999];
  assert.deepEqual(makeOffers(4, 0, () => draws.shift()).map(o => o.price), [308, 399, 208, 150, 600]);
  const run = playing();
  run.money = 650;
  closeRound(run);
  run.offers = [{ id: 'strength', price: 651 }, { id: 'dynamite', price: 650 }];
  assert.equal(buy(run, 'strength'), false);
  assert.ok(buy(run, 'dynamite'));
  assert.equal(buy(run, 'dynamite'), false);
  assert.equal(run.money, 0);
  run.modifiers.strength = 2;
  openRound(run);
  assert.equal(run.modifiers.strength, 2);
  assert.equal(run.dynamite, 1);
  beginRound(run);
  run.money = 1195;
  closeRound(run);
  assert.deepEqual(run.modifiers, {});
  assert.equal(run.dynamite, 1);
});

test('moving patrol reflects at its limit; pause freezes both actors and sim time', () => {
  const run = playing([obj('mole', 5, 501, 111, { min: 135, max: 505, vx: 10 })]);
  step(run);
  assert.equal(run.objects[0].x, 499);
  assert.equal(run.objects[0].vx, -10);
  togglePause(run);
  ticks(run, 120);
  assert.equal(run.tick, 1);
  assert.equal(run.objects[0].x, 499);
  togglePause(run);
  step(run);
  assert.equal(run.objects[0].x, 489);
});

test('a stalled frame catches up and does not gift active play time', () => {
  const run = playing([]);
  const clock = createClock(() => step(run));
  clock.advance(1000);
  assert.equal(run.tick, 60);
  clock.advance(59_000);
  assert.equal(run.phase, 'failed');
  assert.equal(run.tick, ROUND_TICKS);
});

test('one replay gives the same ticks, contacts, balance and close event at 30, 60 and 120 renders/s', () => {
  function replay(fps) {
    const run = playing();
    const actions = new Set([1, 185, 327, 550, 800, 1050, 1235, 1500]);
    const clock = createClock(() => {
      if (actions.has(run.tick)) drop(run);
      step(run);
    });
    for (let i = 0; i < 60 * fps; i++) clock.advance(1000 / fps);
    return { tick: run.tick, money: run.money, events: takeEvents(run) };
  }
  const oracle = replay(60);
  assert.equal(oracle.tick, ROUND_TICKS);
  assert.ok(oracle.events.some(e => e.type === 'cashCommitted'));
  assert.deepEqual(replay(30), oracle);
  assert.deepEqual(replay(120), oracle);
});

function shotScore(item, hit, wait, strength) {
  if (!item || item.kind === 'barrel') return -1;
  const value = item.kind === 'bag' ? 200 : item.value;
  const distance = hit.distance;
  return value / (1 + wait + distance / 10 + distance / Math.max(3, 11 + strength - item.weight) + BANK_TICKS);
}

// Real engine integration: no money, stage, flags or positions are injected. The
// player model scans the public aiming angles and only submits drop / next / stop.
function playThrough(seed, lastLevel) {
  const run = createRun(seed);
  const clears = [];
  for (let n = 1; n <= lastLevel; n++) {
    openRound(run); beginRound(run);
    while (run.phase === 'playing') {
      if (run.hook.mode !== 'swing') { step(run); continue; }
      const until = Math.min(245, ROUND_TICKS - run.tick);
      const origin = { ...run.hook };
      let angle = origin.angle;
      let direction = origin.direction;
      let best = { score: 0, wait: 0 };
      for (let wait = 0; wait < until; wait++) {
        const a = tip(angle, FIELD.rest);
        const edge = Math.min((FIELD.height - FIELD.y - 12) / Math.cos(angle), (FIELD.width / 2 - 12) / Math.abs(Math.sin(angle)));
        const hit = firstContact(a, tip(angle, edge), run.objects);
        const score = shotScore(hit?.item, hit, wait, run.modifiers.strength ?? 0);
        if (score > best.score) best = { score, wait };
        angle += direction * FIELD.sweep / 60;
        if (angle >= FIELD.sweep) { angle = 2 * FIELD.sweep - angle; direction = -1; }
        if (angle <= -FIELD.sweep) { angle = -2 * FIELD.sweep - angle; direction = 1; }
      }
      if (!best.score) {
        // Small low-value stones may obstruct the remaining board; let time run.
        ticks(run, ROUND_TICKS - run.tick);
      } else {
        ticks(run, best.wait);
        drop(run);
      }
      takeEvents(run);
    }
    if (run.phase !== 'shop') return { clears, failed: n, balance: run.money };
    clears.push(run.money);
  }
  return { clears };
}

test('legal deterministic runs clear 10 and enter the replayed group for level 11', () => {
  for (const seed of [1, 37, 303, 1337, 2 ** 32 - 1]) {
    const result = playThrough(seed, 11);
    assert.equal(result.clears.length, 11, JSON.stringify({ seed, ...result }));
  }
});
