const { test, expect } = require('@playwright/test');
const importSource = require('./import-source.js');

let engine;
let levels;
test.beforeAll(async () => {
  [engine, levels] = await Promise.all([
    importSource('../src/features/gold-miner/engine.js'),
    importSource('../src/features/gold-miner/levels.js'),
  ]);
});

const spot = (type, x = 400, y = 285) => ({ type, x, y });
const prng = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);

function play(items, rng = () => .5, next = items) {
  const state = engine.createGame({ rng, layoutFactory: level => level === 1 ? items : next });
  expect(engine.startGame(state)).toBe(true);
  return state;
}

function shootStraight(state) {
  state.hook.angle = 0;
  expect(engine.dropHook(state)).toBe(true);
}

function waitFor(state, predicate, max = 8) {
  for (let i = 0; i < max * 120; i++) {
    if (predicate(state)) return i / 120;
    engine.stepGame(state, 1 / 120);
  }
  throw new Error('Hook did not reach expected state within ' + max + 's');
}

test('hook sweeps within its limits, locks its angle on drop and collects only the first item hit', () => {
  const state = play([spot('goldSmall', 400, 220), spot('diamond', 400, 350)]);
  const seen = [];
  for (let i = 0; i < 60; i++) {
    engine.stepGame(state, .05);
    seen.push(state.hook.angle);
  }
  expect(Math.min(...seen)).toBeLessThan(-1);
  expect(Math.max(...seen)).toBeGreaterThan(1);
  expect(seen.every(a => Math.abs(a) <= engine.MAX_ANGLE)).toBe(true);

  shootStraight(state);
  expect(engine.dropHook(state)).toBe(false);
  waitFor(state, s => s.hook.mode === 'retract');
  expect(state.hook.angle).toBe(0);
  expect(state.hook.cargoId).toBe(state.items[0].id);
  expect(state.items[0].caught).toBe(true);
  expect(state.cash).toBe(0);
  waitFor(state, s => s.hook.mode === 'swing');
  expect(state.cash).toBe(50);
  expect(state.roundHits).toBe(1);
  expect(state.items.map(i => i.removed)).toEqual([true, false]);
  expect(state.event).toMatchObject({ type: 'collect', reward: 'cash', itemType: 'goldSmall', amount: 50 });
});

test('empty shots return to the swing without paying or using an item', () => {
  const state = play([spot('goldSmall', 610, 285)]);
  shootStraight(state);
  waitFor(state, s => s.hook.mode === 'retract');
  expect(state.event.type).toBe('miss');
  expect(state.hook.cargoId).toBeNull();
  waitFor(state, s => s.hook.mode === 'swing');
  expect(state.cash).toBe(0);
  expect(state.items[0].removed).toBe(false);
});

test('heavy rocks take longer to reel in; strength makes the heavy return faster', () => {
  function returnTime(type, strong = false) {
    const state = play([spot(type)]);
    state.buffs.strength = strong;
    shootStraight(state);
    waitFor(state, s => s.hook.mode === 'retract');
    return waitFor(state, s => s.hook.mode === 'swing');
  }
  const light = returnTime('goldSmall');
  const heavy = returnTime('rockLarge');
  const boosted = returnTime('rockLarge', true);
  expect(light + .3).toBeLessThan(heavy);
  expect(boosted + .3).toBeLessThan(heavy);
});

test('fictional dynamite clears only held cargo, uses one stock and awards no cash', () => {
  const state = play([spot('rockLarge'), spot('diamond', 500, 320)]);
  state.dynamite = 1;
  expect(engine.useDynamite(state)).toBe(false);
  shootStraight(state);
  waitFor(state, s => s.hook.mode === 'retract');
  expect(engine.useDynamite(state)).toBe(true);
  expect(state.dynamite).toBe(0);
  expect(engine.useDynamite(state)).toBe(false);
  expect(state.event).toMatchObject({ type: 'blast', itemType: 'rockLarge' });
  expect(state.items.map(i => i.removed)).toEqual([true, false]);
  waitFor(state, s => s.hook.mode === 'swing');
  expect(state.cash).toBe(0);
});

test('timer, pause, success, failed round and clean restart define a complete lifecycle', () => {
  const state = play([spot('diamond', 400, 220), spot('goldSmall', 400, 350)]);
  expect(engine.pauseGame(state)).toBe(true);
  expect(engine.dropHook(state)).toBe(false);
  const pos = engine.hookPoint(state);
  engine.stepGame(state, 30);
  expect(engine.hookPoint(state)).toEqual(pos);
  expect(state.timeLeft).toBe(60);
  expect(engine.resumeGame(state)).toBe(true);

  for (let i = 0; i < 2; i++) {
    shootStraight(state);
    waitFor(state, s => s.hook.mode === 'swing');
  }
  expect(state.cash).toBe(650);
  expect(state.phase).toBe('playing');
  engine.stepGame(state, 60);
  expect(state.phase).toBe('shop');
  expect(state.timeLeft).toBe(0);
  expect(state.shop).toHaveLength(5);
  expect(engine.advanceLevel(state)).toBe(true);
  expect(state.level).toBe(2);
  expect(state.timeLeft).toBe(60);
  expect(state.target).toBe(1195);
  expect(state.cash).toBe(650);
  engine.stepGame(state, 60);
  expect(state.phase).toBe('over');
  expect(state.event).toMatchObject({ type: 'round-fail', level: 2, amount: 650 });

  expect(engine.startGame(state)).toBe(true);
  expect(state.cash).toBe(0);
  expect(state.totalHits).toBe(0);
  expect(state.level).toBe(1);
});

test('shop preserves the next target as attainable, debits purchases and applies temporary boosts for one round', () => {
  // All possible sales would leave a next target impossible, so purchases
  // cannot spend the mathematical reserve needed alongside remaining loot.
  const next = [spot('diamond', 400, 235), spot('goldMedium', 500, 290), spot('goldSmall', 610, 320)];
  const state = play([], () => 0, next);
  state.cash = 650;
  engine.stepGame(state, 60);
  expect(state.minCashAfterShop).toBe(445);
  expect(state.nextLayout).toEqual(next);
  expect(engine.buyItem(state, 'strength')).toBe(true);
  expect(state.buffs.strength).toBe(false);
  expect(state.nextBuffs.strength).toBe(true);
  expect(engine.buyItem(state, 'strength')).toBe(false);
  expect(engine.buyItem(state, 'dynamite')).toBe(true);
  expect(state.cash).toBe(475);
  expect(state.dynamite).toBe(1);
  expect(engine.canBuyItem(state, 'rockBook')).toBe(false);
  expect(engine.buyItem(state, 'rockBook')).toBe(false);
  expect(engine.advanceLevel(state)).toBe(true);
  expect(state.buffs.strength).toBe(true);
  expect(state.nextBuffs.strength).toBe(false);
  expect(state.dynamite).toBe(1);
  state.cash = state.target;
  engine.stepGame(state, 60);
  engine.advanceLevel(state);
  expect(state.buffs.strength).toBe(false);
  expect(state.dynamite).toBe(1);
});

test('mystery bags reward fictional supplies or money; clover improves a matched cash roll', () => {
  function collectBag(rng, clover = false) {
    const state = play([spot('bag')], rng);
    state.buffs.clover = clover;
    shootStraight(state);
    waitFor(state, s => s.hook.mode === 'swing');
    return state;
  }
  expect(collectBag(() => .1).dynamite).toBe(1);
  expect(collectBag(() => .16).buffs.strength).toBe(true);
  expect(collectBag(() => .32).cash).toBe(40);
  expect(collectBag(() => .32, true).cash).toBe(200);
});

test('book and polish improve only the relevant gear-enabled catches', () => {
  const state = play([spot('rockLarge', 400, 235), spot('diamond', 400, 360)]);
  state.buffs.rockBook = true;
  state.buffs.polish = true;
  shootStraight(state);
  waitFor(state, s => s.hook.mode === 'swing');
  expect(state.cash).toBe(60);
  shootStraight(state);
  waitFor(state, s => s.hook.mode === 'swing');
  expect(state.cash).toBe(960);
  expect(state.roundHits).toBe(0);
});

test('the gem-carrying mole moves within a clear lane and can be caught', () => {
  const state = play([{ ...spot('mole', 400, 285), minX: 390, maxX: 410, facing: 1, speed: 20 }]);
  engine.stepGame(state, .75);
  expect(state.items[0].facing).toBe(-1);
  expect(state.items[0].x).toBeCloseTo(405, 1);
  shootStraight(state);
  waitFor(state, s => s.hook.mode === 'retract');
  expect(state.items[0].caught).toBe(true);
  const x = state.items[0].x;
  engine.stepGame(state, .04);
  expect(state.items[0].x).toBe(x);
  waitFor(state, s => s.hook.mode === 'swing');
  expect(state.cash).toBe(550);
  expect(state.roundHits).toBe(0);
});

test('resets generate new first-round maps with repeatable, varied injected randomness', () => {
  const state = engine.createGame({ rng: prng(341) });
  const stamp = () => state.items.map(({ type, x, y }) => [type, x, y]).join('|');
  const a = stamp();
  engine.startGame(state);
  expect(stamp()).toBe(a);
  engine.resetGame(state);
  const b = stamp();
  expect(b).not.toBe(a);
  engine.resetGame(state);
  expect(new Set([a, b, stamp()]).size).toBe(3);
});

test('generated fields keep all loot in the hook sweep, spaced apart and valuable enough for the target', () => {
  let checked = 0;
  const violations = [];
  for (let seed = 1; seed <= 60; seed++) {
    const rng = prng(seed);
    for (const level of [1, 2, 3, 4, 5, 7, 10, 25, 90, 500]) {
      const items = levels.layoutForLevel(level, rng);
      const gap = levels.targetForLevel(level) - (level === 1 ? 0 : levels.targetForLevel(level - 1));
      const faceValue = items.filter(i => i.type !== 'mole').reduce((sum, i) => sum + engine.ITEM_TYPES[i.type].value, 0);
      if (faceValue < gap) violations.push({ seed, level, issue: 'goal' });
      if (level >= 3 && !items.some(i => i.type === 'mole')) violations.push({ seed, level, issue: 'missing moving target' });
      for (const [i, item] of items.entries()) {
        const r = engine.ITEM_TYPES[item.type].radius;
        const angle = Math.atan2(item.x - engine.WORLD.pivotX, item.y - engine.WORLD.pivotY);
        if (item.x - r < 12 || item.x + r > 788 || item.y - r <= 146 || item.y + r > 512 || Math.abs(angle) >= engine.MAX_ANGLE) {
          violations.push({ seed, level, issue: 'geometry', item });
        }
        for (const next of items.slice(i + 1)) {
          const otherRadius = engine.ITEM_TYPES[next.type].radius;
          const nearX = next.type === 'mole' ? Math.max(next.minX, Math.min(next.maxX, item.x)) : next.x;
          if (Math.hypot(item.x - nearX, item.y - next.y) < r + otherRadius + 8) {
            violations.push({ seed, level, issue: 'overlap', item, next });
          }
        }
      }
      checked++;
    }
  }
  expect(checked).toBe(600);
  expect(violations).toEqual([]);
});
