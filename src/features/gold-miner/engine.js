import { BANK_TICKS, FIELD, ITEMS, MAX_DYNAMITE, ROUND_TICKS, TICKS, drawBag, groupFor, makeLayout, makeOffers, randomStream, targetFor } from './levels.js?v=mine3';

const REST = FIELD.rest;
const DROP = 600 / TICKS;
const LIMIT = FIELD.sweep;
const STEP_ANGLE = (2 * LIMIT) / (2 * TICKS);
const BLAST = 100;
const STREAM = { layout: 1, bag: 2, shop: 3 };
const S = TICKS;

export function createRun(seed) {
  return { seed: seed >>> 0, phase: 'ready', level: 0, tick: 0, money: 0, dynamite: 0,
    modifiers: {}, offers: [], objects: [], goal: targetFor(1), hook: null, effects: [], events: [] };
}

function event(run, type, fields = {}) {
  run.events.push({ type, level: run.level, tick: run.tick, ...fields });
}

export function openRound(run) {
  if (!['ready', 'shop'].includes(run.phase)) return false;
  run.phase = 'brief';
  run.level++;
  run.tick = 0;
  run.goal = targetFor(run.level);
  const variant = Math.floor(randomStream(run.seed, run.level, STREAM.layout)() * 3);
  const group = groupFor(run.level);
  const bags = randomStream(run.seed, run.level, STREAM.bag);
  run.objects = makeLayout(group, variant).map(item => item.kind === 'bag'
    ? { ...item, ...drawBag(bags, run.modifiers.clover, run.dynamite) } : item);
  if (group >= 3) {
    const speed = 370 / (4.2 * S);
    run.objects.push({ id: 80, kind: 'mole', ...ITEMS.mole, x: 320, y: 111, min: 135, max: 505, vx: variant === 1 ? -speed : speed });
  }
  run.hook = { mode: 'swing', angle: 0, direction: 1, length: REST, held: null, pending: null, queuedDrop: false };
  run.effects = [];
  run.offers = [];
  run.result = null;
  return true;
}

export function beginRound(run) {
  if (run.phase !== 'brief') return false;
  run.phase = 'playing';
  event(run, 'roundOpened', { goal: run.goal, money: run.money });
  return true;
}

export function togglePause(run) {
  if (run.phase === 'playing') run.phase = 'paused';
  else if (run.phase === 'paused') run.phase = 'playing';
  else return false;
  return true;
}

export function tip(angle, length) {
  return { x: FIELD.x + Math.sin(angle) * length, y: FIELD.y + Math.cos(angle) * length };
}

// Nearest contact along this tick's ray segment, not merely the closest center.
export function firstContact(a, b, objects) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const span = Math.hypot(dx, dy);
  if (!span) return null;
  let hit = null;
  for (const item of objects) {
    const x = item.x - a.x, y = item.y - a.y;
    const r = item.radius + 3;
    const forward = (x * dx + y * dy) / span;
    const sideways = (x * dy - y * dx) / span;
    if (Math.abs(sideways) > r) continue;
    const half = Math.sqrt(r * r - sideways * sideways);
    const enter = Math.max(0, forward - half);
    if (forward + half < 0 || enter > span) continue;
    if (!hit || enter < hit.distance || (enter === hit.distance && item.id < hit.item.id)) hit = { item, distance: enter };
  }
  return hit;
}

function burst(run, x, y, radius) {
  run.effects.push({ x, y, radius, tick: run.tick });
}

function barrelBlast(run, first) {
  const chain = [first];
  const removed = new Set([first.id]);
  for (const center of chain) {
    burst(run, center.x, center.y, BLAST);
    for (const obj of run.objects) {
      if (removed.has(obj.id) || (obj.x - center.x) ** 2 + (obj.y - center.y) ** 2 > BLAST ** 2) continue;
      removed.add(obj.id);
      if (obj.kind === 'barrel') chain.push(obj);
    }
  }
  run.objects = run.objects.filter(item => !removed.has(item.id));
  event(run, 'blast', { count: removed.size });
}

export function drop(run) {
  if (run.phase !== 'playing') return false;
  const { hook } = run;
  if (hook.mode === 'bank') {
    if (hook.queuedDrop) return false;
    hook.queuedDrop = true;
    return true;
  }
  if (hook.mode !== 'swing') return false;
  hook.mode = 'out';
  return true;
}

export function discard(run) {
  const hook = run.hook;
  if (run.phase !== 'playing' || !run.dynamite || hook.mode !== 'in' || !hook.held?.weight) return false;
  const { x, y } = tip(hook.angle, hook.length);
  burst(run, x, y, 48);
  event(run, 'blast', { id: hook.held.id });
  run.dynamite--;
  hook.held = null;
  return true;
}

function payout(run, item) {
  if (item.bonus === 'dynamite') run.dynamite = Math.min(MAX_DYNAMITE, run.dynamite + item.amount);
  if (item.bonus === 'strength') run.modifiers.strength = (run.modifiers.strength ?? 0) + item.amount;
  const base = item.bonus === 'cash' ? item.amount : item.value;
  const value = base * (run.modifiers.book && ['rock', 'stone'].includes(item.kind) ? 3 : 1)
    + (run.modifiers.polish && ['diamond', 'mole'].includes(item.kind) ? 300 : 0);
  run.money += value;
  event(run, 'cashCommitted', { id: item.id, kind: item.kind, value, bonus: item.bonus, balance: run.money });
}

export function closeRound(run, reason = 'stop') {
  if (!['playing', 'paused'].includes(run.phase)) return false;
  const passed = run.money >= run.goal;
  run.result = { passed, reason, money: run.money };
  run.phase = passed ? 'shop' : 'failed';
  run.modifiers = {};
  run.hook.held = null;
  run.hook.pending = null;
  run.hook.queuedDrop = false;
  run.offers = passed ? makeOffers(run.level, run.dynamite, randomStream(run.seed, run.level, STREAM.shop)) : [];
  event(run, 'roundClosed', { ...run.result, goal: run.goal });
  return true;
}

export function buy(run, id) {
  if (run.phase !== 'shop') return false;
  const item = run.offers.find(offer => offer.id === id);
  if (!item || item.bought || item.price > run.money || (id === 'dynamite' && run.dynamite >= MAX_DYNAMITE)) return false;
  run.money -= item.price;
  item.bought = true;
  if (id === 'dynamite') run.dynamite++;
  else run.modifiers[id] = id === 'strength' ? 2 : true;
  event(run, 'shopPurchase', { id, cost: item.price, money: run.money });
  return true;
}

export function step(run) {
  if (run.phase !== 'playing') return;
  run.tick++;
  // Deadline wins ties; only already banked money can close a round.
  if (run.tick >= ROUND_TICKS) {
    closeRound(run, 'time');
    return;
  }
  for (const item of run.objects) {
    if (!item.vx) continue;
    item.x += item.vx;
    if (item.x > item.max) { item.x = 2 * item.max - item.x; item.vx *= -1; }
    if (item.x < item.min) { item.x = 2 * item.min - item.x; item.vx *= -1; }
  }
  if (run.effects.length) run.effects = run.effects.filter(effect => run.tick - effect.tick <= 24);
  const hook = run.hook;
  if (hook.mode === 'swing') {
    hook.angle += hook.direction * STEP_ANGLE;
    if (hook.angle >= LIMIT) { hook.angle = 2 * LIMIT - hook.angle; hook.direction = -1; }
    if (hook.angle <= -LIMIT) { hook.angle = -2 * LIMIT - hook.angle; hook.direction = 1; }
  } else if (hook.mode === 'out') {
    const a = tip(hook.angle, hook.length);
    const b = tip(hook.angle, hook.length + DROP);
    const hit = firstContact(a, b, run.objects);
    if (hit) {
      hook.length += hit.distance;
      hook.mode = 'in';
      if (hit.item.kind === 'barrel') barrelBlast(run, hit.item);
      else {
        run.objects = run.objects.filter(item => item !== hit.item);
        hook.held = hit.item;
        event(run, 'captureStarted', { id: hit.item.id, kind: hit.item.kind });
      }
    } else {
      hook.length += DROP;
      if (b.x < 12 || b.x > FIELD.width - 12 || b.y >= FIELD.height - 12) hook.mode = 'in';
    }
  } else if (hook.mode === 'in') {
    const weight = hook.held?.weight ?? 0;
    hook.length = Math.max(REST, hook.length - Math.max(3, 11 + (run.modifiers.strength ?? 0) - weight));
    if (hook.length === REST) {
      hook.pending = hook.held;
      hook.held = null;
      hook.mode = hook.pending ? 'bank' : 'swing';
      hook.bankAt = run.tick + BANK_TICKS;
    }
  } else if (hook.mode === 'bank' && run.tick >= hook.bankAt) {
    const item = hook.pending;
    hook.pending = null;
    hook.mode = hook.queuedDrop ? 'out' : 'swing';
    hook.queuedDrop = false;
    if (item) payout(run, item);
  }
}

export function takeEvents(run) {
  return run.events.splice(0);
}

// Rendering can run at any refresh rate; simulation only sees integer ticks.
export function createClock(stepTick) {
  let remainder = 0;
  return {
    advance(ms) {
      remainder += Math.min(Math.max(0, ms), ROUND_TICKS * 1000 / S) * S;
      while (remainder >= 1000 - 1e-7) {
        remainder -= 1000;
        stepTick();
      }
    },
    reset() { remainder = 0; },
  };
}
