const { createHash } = require('node:crypto');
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

const prng = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const stageSamples = [4, 8, 12, 20];
const families = [
  { name: 'Cửa đá', index: 3, strategies: [[1, 2], [[9, 10]]], avoid: [1, 2, 3] },
  { name: 'Hai mạch', index: 4, strategies: [[[1, 2, 3, 4], [1, 2, 3, 4]], [[10, 11, 12, 13]]], avoid: [1, 2, 3, 4] },
];

function seededLayout(level, family, seed, mirror) {
  const sample = prng(seed);
  let call = 0;
  return levels.layoutForLevel(level, () => {
    if (call++ === 0) return (family + .5) / 5;
    if (call === 2 && mirror !== undefined) return mirror ? .75 : .25;
    return sample();
  });
}

test('levels 1–3 and original late templates retain their exact seeded geometry and RNG use', () => {
  const originalOpenings = [1, 42, 341, 93817, 20261209, 419990603]
    .flatMap(seed => [1, 2, 3].map(level => levels.layoutForLevel(level, prng(seed))));
  const originalLate = [0, 1, 2].flatMap(family => [1024, 93817, 20261209]
    .map(seed => seededLayout(12, family, seed)));
  // Baseline fingerprints from the last shipped levels.js, including mole paths.
  expect(digest(originalOpenings)).toBe('bb8df244d9dcf5a8702e8efcfdde5b51033e503a8fe079ddcb70e9083821f6c0');
  expect(digest(originalLate)).toBe('c3daa059ab4e326d36d72bf2b3c950dfec7d2c289ca00831f28ef7315bde7a88');
});

function playField(level, layout) {
  const state = engine.createGame({ rng: () => .25, layoutFactory: () => layout });
  state.phase = 'shop';
  state.level = level - 1;
  state.cash = levels.targetForLevel(level - 1);
  expect(engine.advanceLevel(state)).toBe(true);
  return state;
}

function copyState(state) {
  return {
    ...state,
    hook: { ...state.hook },
    items: state.items.map(item => ({ ...item })),
    buffs: { ...state.buffs },
  };
}

const step = 1 / 60;
function lowerAndReel(state) {
  const start = state.elapsed;
  const before = state.cash;
  if (!engine.dropHook(state)) return null;
  while (state.phase === 'playing' && state.hook.mode !== 'swing' && state.elapsed < start + 5) {
    engine.stepGame(state, step);
  }
  if (state.hook.mode !== 'swing' || state.event.type !== 'collect') return null;
  return { id: state.event.itemId, type: state.event.itemType, value: state.cash - before, took: state.elapsed - start };
}

function safeShotWindows(state) {
  const swing = copyState(state);
  const windows = [];
  let window;
  // One full back-and-forth swing. Every point and contact uses the real
  // hook movement/physics, including the moving mole. Sample at 60 Hz and
  // give the player a real margin instead of assuming a perfect angle.
  for (let i = 0; i <= 194; i++) {
    const hit = lowerAndReel(copyState(swing));
    if (!hit || hit.value <= 0 || hit.type === 'bag' || hit.type === 'mole') {
      window = undefined;
    } else if (window?.id === hit.id) {
      window.end = i;
    } else {
      window = { ...hit, start: i, end: i };
      windows.push(window);
    }
    engine.stepGame(swing, step);
  }
  return windows.filter(window => window.end - window.start >= 6);
}

function playRoute(level, layout, firstChoices, forbidden = []) {
  const state = playField(level, layout);
  const taken = [];
  while (taken.length < 12 && state.elapsed < 30 && state.cash < state.target) {
    const allowed = firstChoices[taken.length];
    // Include a real deliberation pause, then choose a reasonably wide window.
    engine.stepGame(state, 1.25);
    const windows = safeShotWindows(state).filter(({ id }) => !forbidden.includes(id) &&
      (allowed === undefined || (Array.isArray(allowed) ? allowed.includes(id) : id === allowed)));
    const rank = window => window.value / (.4 + (window.start + window.end) / 2 * step + window.took);
    windows.sort((a, b) => rank(b) - rank(a));
    if (!windows.length) throw new Error(`No wide window after ${JSON.stringify(taken)} with choice ${allowed}`);
    const selected = windows[0];
    const midpoint = (selected.start + selected.end) / 2;
    engine.stepGame(state, Math.floor(midpoint) * step);
    const result = lowerAndReel(state);
    expect(result?.id).toBe(selected.id);
    taken.push({ ...result, window: (selected.end - selected.start) * step });
  }
  const elapsed = state.elapsed;
  expect(state.cash).toBeGreaterThanOrEqual(state.target);
  expect(elapsed).toBeLessThan(30); // Half a minute of slack even without gear.
  expect(taken.every(hit => hit.type !== 'mole' && hit.type !== 'bag' && hit.window >= .1)).toBe(true);
  expect(state.dynamite).toBe(0);
  expect(Object.values(state.buffs).every(value => !value)).toBe(true);
  engine.stepGame(state, state.timeLeft);
  expect(state.phase).toBe('shop');
  return { elapsed, taken };
}

test('the two new families change geometry, not loot mix, and spread ordinary first targets over the sweep', () => {
  const quiet = family => levels.layoutForLevel(4, (() => {
    let first = true;
    return () => { if (first) { first = false; return (family + .5) / 5; } return .5; };
  })());
  const stamp = field => field.filter(item => item.type !== 'mole').map(item => [Math.min(item.x, levels.WORLD.width - item.x), item.y]);
  const loot = field => field.filter(item => item.type !== 'mole').map(item => item.type).sort();
  const fields = [0, 1, 2, 3, 4].map(quiet);
  expect(new Set(fields.map(field => JSON.stringify(stamp(field)))).size).toBe(3);
  for (const [index, field] of fields.slice(3).entries()) {
    expect(loot(field)).toEqual(loot(fields[0]));
    const state = playField(4, field);
    const windows = safeShotWindows(state);
    expect(new Set(windows.filter(w => w.value >= 100).map(w => w.id)).size).toBeGreaterThanOrEqual(index ? 5 : 4);
  }
});

test('new anchors and randomized fallback fields keep the full object and mole clearance', () => {
  const { width, height, pivotX, pivotY } = levels.WORLD;
  const failures = [];
  const verify = (items, id) => {
    for (const [index, item] of items.entries()) {
      const r = levels.ITEM_TYPES[item.type].radius;
      const positions = item.type === 'mole' ? [item.minX, item.maxX] : [item.x];
      for (const x of positions) {
        const angle = Math.atan2(x - pivotX, item.y - pivotY);
        if (x - r < 12 || x + r > width - 12 || item.y - r <= pivotY + 22 ||
            item.y + r > height - 8 || Math.abs(angle) > levels.MAX_ANGLE - .03) {
          if (failures.length < 10) failures.push({ id, index, item, reason: 'bounds' });
        }
      }
      for (const [offset, other] of items.slice(index + 1).entries()) {
        const closestX = other.type === 'mole' ? Math.max(other.minX, Math.min(other.maxX, item.x)) : other.x;
        const spacing = Math.hypot(item.x - closestX, item.y - other.y);
        if (spacing < r + levels.ITEM_TYPES[other.type].radius + 8 && failures.length < 10) {
          failures.push({ id, index, other: index + 1 + offset, spacing, reason: 'clearance' });
        }
      }
    }
  };
  for (const { index } of families) {
    // With .5 jitter, these are the authored fallback anchors, not just lucky
    // accepted offsets. Also exercise negative/extreme and non-finite RNG input.
    for (const value of [0, .25, .499, .5, .75, .999, 1, NaN]) {
      let first = true;
      const items = levels.layoutForLevel(4, () => {
        if (first) { first = false; return (index + .5) / 5; }
        return value;
      });
      verify(items, `${index} constant ${value}`);
    }
    for (let i = 0; i < 8192; i++) {
      const level = stageSamples[i % stageSamples.length];
      const seed = Math.imul(i + 1, 0x9e3779b1) >>> 0;
      verify(seededLayout(level, index, seed), `${index} rng ${seed}`);
    }
  }
  expect(failures).toEqual([]);
});

test('the shop reveals the already rolled new field without rerolling it after a purchase', () => {
  for (const { index } of families) {
    const expected = seededLayout(4, index, 341);
    const generated = [];
    const state = engine.createGame({ rng: prng(93817), layoutFactory(level) {
      generated.push(level);
      return level === 4 ? expected : [];
    } });
    engine.startGame(state);
    // Set up a passed level 3 using a unit fixture. Expiry, shop debit,
    // and switching to the generated layout itself remain actual engine paths.
    state.level = 3;
    state.target = levels.targetForLevel(3);
    state.cash = state.target;
    engine.stepGame(state, 60);
    expect(state.phase).toBe('shop');
    expect(state.nextLayout).toEqual(expected);
    expect(engine.buyItem(state, 'strength')).toBe(true);
    expect(engine.advanceLevel(state)).toBe(true);
    expect(generated).toEqual([1, 4]);
    expect(state.items.map(({ id, radius, caught, removed, ...item }) => item)).toEqual(expected);
    expect(state.nextLayout).toBeNull();
  }
});

for (const family of families) for (const level of stageSamples) {
  test(`${family.name}, level ${level}: two mirrored, jittered routes actually pass without bonus loot or purchases`, () => {
    for (const seed of [1, 341, 1024, 93817, 20261209, 419990603]) for (const mirror of [false, true]) {
      const field = seededLayout(level, family.index, seed, mirror);
      const first = playRoute(level, field, family.strategies[0]);
      const second = playRoute(level, field, family.strategies[1], family.avoid);
      expect(first.taken[0].id).not.toBe(second.taken[0].id);
      expect(first.taken.some(hit => !second.taken.some(other => hit.id === other.id))).toBe(true);
      if (family.index === 4) {
        // The central-right diamond (#11) is attractive, not compulsory;
        // the other routes can make the full marginal target without it.
        const bypass = playRoute(level, field, [], [11]);
        expect(bypass.taken.every(hit => hit.id !== 11)).toBe(true);
      }
      if (family.index === 3) {
        const state = playField(level, field);
        const guarded = state.items[1];
        state.hook.angle = Math.atan2(guarded.x - levels.WORLD.pivotX, guarded.y - levels.WORLD.pivotY);
        expect(lowerAndReel(state)).toMatchObject({ id: 1, type: 'rockLarge' });
        expect(lowerAndReel(state)).toMatchObject({ id: 2, type: 'diamond' });
      }
    }
  });
}
