import {
  ITEM_TYPES, SHOP_ITEMS, WORLD, MAX_ANGLE, ROUND_SECONDS,
  layoutForLevel, targetForLevel, randomUnit,
} from './levels.js?v=de5d458dcdf4';

export { ITEM_TYPES, SHOP_ITEMS, WORLD, MAX_ANGLE, ROUND_SECONDS, targetForLevel };

const HOOK_REST = 22;
const HOOK_RADIUS = 8;
const DROP_SPEED = 445;
const REEL_SPEED = 470;
const SWING_SPEED = 1.49;
const STEP_MAX = 1 / 120;
const EPSILON = 1e-8;

const emptyBuffs = () => ({ strength: false, clover: false, rockBook: false, polish: false });
const emptyHook = () => ({ mode: 'swing', angle: -.55, direction: 1, length: HOOK_REST, cargoId: null });

function emit(state, type, details = {}) {
  state.event = { id: ++state.eventId, type, ...details };
}

// All mutating exports only affect the supplied state and consume its injected
// RNG. The caller owns frame timing, controls, audio, rendering and storage.
export function createGame({ rng = Math.random, layoutFactory = layoutForLevel } = {}) {
  return init({ rng, layoutFactory, eventId: 0 });
}

function init(state) {
  Object.assign(state, {
    phase: 'ready', paused: false, level: 1, cash: 0, target: targetForLevel(1),
    timeLeft: ROUND_SECONDS, roundHits: 0, totalHits: 0, dynamite: 0,
    buffs: emptyBuffs(), nextBuffs: emptyBuffs(),
    shop: [], nextLayout: null, minCashAfterShop: 0, event: null, elapsed: 0, hook: emptyHook(),
  });
  populate(state, 1);
  return state;
}

export function resetGame(state) {
  init(state);
  emit(state, 'ready');
  return true;
}

function populate(state, level, layout = state.layoutFactory(level, state.rng)) {
  state.items = layout.map((obj, i) => ({
    ...obj, id: i + 1, radius: ITEM_TYPES[obj.type].radius, caught: false, removed: false,
  }));
}

function beginRound(state, level) {
  // The ready screen shows the exact first field that Start will use.
  if (level !== 1) populate(state, level, state.nextLayout ?? undefined);
  state.nextLayout = null;
  state.minCashAfterShop = 0;
  state.phase = 'playing';
  state.paused = false;
  state.level = level;
  state.target = targetForLevel(level);
  state.timeLeft = ROUND_SECONDS;
  state.roundHits = 0;
  state.elapsed = 0;
  state.hook = emptyHook();
  state.shop = [];
  state.buffs = state.nextBuffs;
  state.nextBuffs = emptyBuffs();
  emit(state, 'round-start', { level, target: state.target });
}

export function startGame(state) {
  if (state.phase === 'over') init(state);
  if (state.phase !== 'ready') return false;
  beginRound(state, 1);
  return true;
}

export function advanceLevel(state) {
  if (state.phase !== 'shop') return false;
  beginRound(state, state.level + 1);
  return true;
}

export function pauseGame(state) {
  if (state.phase !== 'playing' || state.paused) return false;
  state.paused = true;
  emit(state, 'pause');
  return true;
}

export function resumeGame(state) {
  if (state.phase !== 'playing' || !state.paused) return false;
  state.paused = false;
  emit(state, 'resume');
  return true;
}

export function dropHook(state) {
  if (state.phase !== 'playing' || state.paused || state.hook.mode !== 'swing') return false;
  state.hook.mode = 'extend';
  emit(state, 'drop');
  return true;
}

export function hookPoint(state) {
  const { angle, length } = state.hook;
  return { x: WORLD.pivotX + Math.sin(angle) * length, y: WORLD.pivotY + Math.cos(angle) * length };
}

export function useDynamite(state) {
  const { hook } = state;
  if (state.phase !== 'playing' || state.paused || hook.mode !== 'retract' ||
      hook.cargoId === null || state.dynamite <= 0) return false;
  const item = state.items.find(i => i.id === hook.cargoId);
  if (!item || item.removed) return false;

  const point = hookPoint(state);
  state.dynamite--;
  item.caught = false;
  item.removed = true;
  hook.cargoId = null;
  emit(state, 'blast', { ...point, itemId: item.id, itemType: item.type });
  return true;
}

function openShop(state) {
  state.nextLayout = state.layoutFactory(state.level + 1, state.rng);
  // A player may buy several offers. Do not let purchases make the next
  // target mathematically impossible even if all ordinary loot is recovered.
  const ordinaryValue = state.nextLayout.reduce((sum, item) =>
    sum + (item.type === 'mole' ? 0 : ITEM_TYPES[item.type].value), 0);
  state.minCashAfterShop = Math.max(0, targetForLevel(state.level + 1) - ordinaryValue);
  state.shop = Object.entries(SHOP_ITEMS).map(([id, { min, max, name, description }]) => {
    const cost = min + randomUnit(state.rng) * (max - min) + Math.min(40, 3 * (state.level - 1));
    return { id, name, description, price: Math.round(cost / 5) * 5, sold: false };
  });
}

export function canBuyItem(state, id) {
  if (state.phase !== 'shop') return false;
  const item = state.shop.find(i => i.id === id);
  return Boolean(item && !item.sold && state.cash - item.price >= state.minCashAfterShop);
}

export function buyItem(state, id) {
  if (!canBuyItem(state, id)) return false;
  const item = state.shop.find(i => i.id === id);
  state.cash -= item.price;
  item.sold = true;
  if (id === 'dynamite') state.dynamite++;
  else state.nextBuffs[id] = true;
  emit(state, 'purchase', { shopId: id, amount: item.price });
  return true;
}

function finishRound(state) {
  state.timeLeft = 0;
  const item = state.items.find(i => i.id === state.hook.cargoId);
  if (item) item.caught = false;
  state.hook = emptyHook();
  if (state.cash >= state.target) {
    state.phase = 'shop';
    openShop(state);
    emit(state, 'round-pass', { level: state.level, amount: state.cash, target: state.target });
  } else {
    state.phase = 'over';
    emit(state, 'round-fail', { level: state.level, amount: state.cash, target: state.target });
  }
}

function bagReward(state) {
  const roll = randomUnit(state.rng);
  if (state.buffs.clover) {
    if (roll < .14) return { reward: 'dynamite', amount: 0 };
    if (roll < .26) return { reward: 'strength', amount: 0 };
    return { reward: 'cash', amount: roll < .60 ? 200 : roll < .84 ? 400 : 800 };
  }
  if (roll < .12) return { reward: 'dynamite', amount: 0 };
  if (roll < .20) return { reward: 'strength', amount: 0 };
  return { reward: 'cash', amount: roll < .45 ? 40 : roll < .72 ? 100 : roll < .93 ? 200 : 500 };
}

function collect(state, item) {
  const { family, value } = ITEM_TYPES[item.type];
  let outcome = { reward: 'cash', amount: value };
  if (family === 'bag') {
    outcome = bagReward(state);
    if (outcome.reward === 'dynamite') state.dynamite++;
    if (outcome.reward === 'strength') state.buffs.strength = true;
  }
  if (family === 'rock' && state.buffs.rockBook) outcome.amount *= 3;
  if (family === 'diamond' && state.buffs.polish) outcome.amount = 900;
  if (family === 'gold') {
    state.roundHits++;
    state.totalHits++;
  }
  item.caught = false;
  item.removed = true;
  state.cash += outcome.amount;
  emit(state, 'collect', { itemType: item.type, itemId: item.id, ...outcome });
}

function sweep(hook, dt) {
  hook.angle += hook.direction * SWING_SPEED * dt;
  if (hook.angle > MAX_ANGLE) {
    hook.angle = 2 * MAX_ANGLE - hook.angle;
    hook.direction = -1;
  } else if (hook.angle < -MAX_ANGLE) {
    hook.angle = -2 * MAX_ANGLE - hook.angle;
    hook.direction = 1;
  }
}

function extend(state, dt) {
  const { hook } = state;
  const dx = Math.sin(hook.angle);
  const dy = Math.cos(hook.angle);
  const edge = HOOK_RADIUS + 6;
  const maxBottom = (WORLD.height - edge - WORLD.pivotY) / dy;
  const maxSide = Math.abs(dx) > EPSILON
    ? (dx > 0 ? WORLD.width - edge - WORLD.pivotX : WORLD.pivotX - edge) / Math.abs(dx)
    : Infinity;
  const maxLength = Math.min(maxBottom, maxSide);
  const next = Math.min(maxLength, hook.length + DROP_SPEED * dt);

  // Use the first circle intersection along the newly swept rope segment:
  // high refresh/low refresh cannot skip a small diamond.
  let contact = null;
  let eventDistance = Infinity;
  for (const item of state.items) {
    if (item.removed || item.caught) continue;
    const ix = item.x - WORLD.pivotX;
    const iy = item.y - WORLD.pivotY;
    const along = ix * dx + iy * dy;
    const across = ix * dy - iy * dx;
    const reach = item.radius + HOOK_RADIUS;
    if (along < 0 || Math.abs(across) > reach) continue;
    const halfChord = Math.sqrt(Math.max(0, reach * reach - across * across));
    const enter = Math.max(hook.length, along - halfChord);
    if (along + halfChord >= hook.length && enter <= next && enter < eventDistance) {
      contact = item;
      eventDistance = enter;
    }
  }

  if (contact) {
    contact.caught = true;
    hook.length = eventDistance;
    hook.mode = 'retract';
    hook.cargoId = contact.id;
    emit(state, 'catch', { itemId: contact.id, itemType: contact.type });
  } else {
    hook.length = next;
    if (next >= maxLength) {
      hook.mode = 'retract';
      emit(state, 'miss');
    }
  }
}

function retract(state, dt) {
  const { hook } = state;
  const cargo = hook.cargoId === null ? null : state.items.find(i => i.id === hook.cargoId);
  const weight = cargo ? ITEM_TYPES[cargo.type].weight : 0;
  const speed = REEL_SPEED / (1 + weight * (state.buffs.strength ? .16 : .44));
  hook.length = Math.max(HOOK_REST, hook.length - speed * dt);
  if (hook.length === HOOK_REST) {
    hook.mode = 'swing';
    hook.cargoId = null;
    if (cargo) collect(state, cargo);
  }
}

function stepItems(state, dt) {
  for (const item of state.items) {
    if (item.type !== 'mole' || item.removed || item.caught || !Number.isFinite(item.speed)) continue;
    item.x += item.facing * item.speed * dt;
    if (item.x > item.maxX) {
      item.x = 2 * item.maxX - item.x;
      item.facing = -1;
    } else if (item.x < item.minX) {
      item.x = 2 * item.minX - item.x;
      item.facing = 1;
    }
  }
}

export function stepGame(state, dtSeconds) {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0 || state.paused || state.phase !== 'playing') return;
  // Fixed upper bound per collision step while accepting large fake-clock
  // deltas in tests. There is never more than one level's worth of work here.
  let left = Math.min(dtSeconds, state.timeLeft);
  while (left > EPSILON) {
    const dt = Math.min(STEP_MAX, left);
    stepItems(state, dt);
    const { hook } = state;
    if (hook.mode === 'swing') sweep(hook, dt);
    else if (hook.mode === 'extend') extend(state, dt);
    else retract(state, dt);
    state.elapsed += dt;
    left -= dt;
  }
  state.timeLeft = Math.max(0, state.timeLeft - dtSeconds);
  if (state.timeLeft <= EPSILON) finishRound(state);
}
