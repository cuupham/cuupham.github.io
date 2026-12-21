import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, GROUND } from '../src/features/games/an-phieu-du/engine.js';
import { ENDING, GEAR, INTRO, LEVELS } from '../src/features/games/an-phieu-du/levels.js';
import { advanceStory, decodeSave, finishObjective, getStory, mergeSave, resumeMode, stageStatus, startRun } from '../src/features/games/an-phieu-du/progress.js';

const TICK = 1 / 60;
const MODES = ['assist', 'standard'];

function until(game, done, input = () => ({}), limit = 2400) {
  for (let frame = 0; frame < limit && !done(game.state); frame++) {
    game.step(TICK, input(game.state, frame));
  }
  return done(game.state);
}

function steer(hero, x, deadZone = 15) {
  return { left: hero.x > x + deadZone, right: hero.x < x - deadZone };
}

function drive(state, tick, finish = true) {
  const { objective, hero, enemies, anchor, linked } = state;
  const foes = enemies.filter(enemy => enemy.hp > 0)
    .sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x));
  const enemy = foes[0];
  if (enemy) {
    const close = Math.abs(enemy.x - hero.x) < 165;
    const danger = foes.some(foe => foe.action === 'windup' && foe.timer < 0.26
      && Math.abs(foe.x - hero.x) <= foe.warning + 22);
    return {
      ...steer(hero, enemy.x, hero.face * (enemy.x - hero.x) < 0 ? 0 : 54),
      dodge: danger && tick % 2 === 0,
      attack: true,
      special: close && tick % 2 === 0 && hero.energy >= 30,
    };
  }

  const required = objective.anchor ? [objective.anchor]
    : objective.action === 'special' ? objective.sequence ?? objective.anchors.map(item => item.id) : [];
  if (required[linked.length]) {
    const next = objective.anchors.find(item => item.id === required[linked.length]);
    assert.ok(next, 'the next anchor must exist in the room');
    return {
      ...steer(hero, next.x),
      hook: anchor?.id === next.id && tick % 2 === 0,
    };
  }
  return {
    ...steer(hero, objective.target.x),
    interact: finish && (['interact', 'signal'].includes(objective.action) || (objective.action === 'rescue' && tick % 2 === 0)),
    special: finish && objective.action === 'special' && tick % 2 === 0,
  };
}

test('five regions have fifteen uniquely ordered tasks, valid landmarks and resolved rescue dialogue', () => {
  assert.equal(LEVELS.length, 5);
  assert.ok(INTRO.length >= 4 && ENDING.length >= 4);
  assert.deepEqual(Object.values(GEAR).map(item => item.unlock), [0, 1, 2, 3]);
  const levels = new Set();
  const tasks = new Set();
  for (const level of LEVELS) {
    assert.ok(!levels.has(level.id));
    levels.add(level.id);
    assert.equal(level.steps.length, 3);
    assert.ok(level.intro.length > 0 && level.outro.length > 0);
    for (const objective of level.steps) {
      assert.ok(!tasks.has(objective.id));
      tasks.add(objective.id);
      assert.ok(objective.done.length > 0);
      assert.ok(objective.target.x >= 18 && objective.target.x <= objective.width - 18);
      assert.ok(objective.target.y <= GROUND);
      const anchorIds = objective.anchors.map(anchor => anchor.id);
      assert.equal(new Set(anchorIds).size, anchorIds.length);
      if (['hook', 'rescue'].includes(objective.action)) assert.ok(anchorIds.includes(objective.anchor));
      if (objective.action === 'special') {
        const sequence = objective.sequence ?? anchorIds;
        assert.ok(sequence.length >= 2 && sequence.every(id => anchorIds.includes(id)));
      }
    }
  }
  assert.equal(tasks.size, 15);
  assert.deepEqual(LEVELS.at(-1).steps.map(objective => objective.id), ['cua-suon', 'be-tru', 'noi-hai-bo']);
});

for (const mode of MODES) {
  test(mode + ' reaches all fifteen objectives using directed movement and visible combat cues', () => {
    for (const level of LEVELS) {
      for (const [checkpoint, objective] of level.steps.entries()) {
        const game = createGame(level, { checkpoint, mode });
        const context = mode + '/' + level.id + '/' + objective.id;
        assert.equal(game.state.objective.id, objective.id, context);
        assert.equal(game.state.hero.hp, game.state.hero.maxHp, context);
        assert.ok(until(game, state => state.phase !== 'playing', drive), context + ' timed out');
        assert.equal(game.state.phase, 'won', context + ' at x=' + Math.round(game.state.hero.x));
        assert.ok(game.state.enemies.every(enemy => enemy.hp === 0), context);
        if (objective.action === 'signal' || objective.action === 'special') assert.equal(game.state.signal, 'green', context);
      }
    }
  });
}

test('dodge honors a simultaneous direction and keeps its direction until it ends', () => {
  for (const direction of [-1, 1]) {
    const game = createGame(LEVELS[0], { mode: 'standard' });
    const { hero } = game.state;
    hero.x = 480;
    hero.face = -direction;
    const input = direction === -1 ? 'left' : 'right';
    const opposite = direction === -1 ? 'right' : 'left';
    game.step(TICK, { [input]: true, dodge: true }, new Set([input, 'dodge']));
    assert.equal(hero.action, 'dodge');
    assert.equal(hero.face, direction);
    assert.equal(Math.sign(hero.x - 480), direction);

    const afterStart = hero.x;
    game.step(TICK, { [opposite]: true });
    assert.equal(hero.face, direction);
    assert.equal(Math.sign(hero.x - afterStart), direction);
  }

  for (const input of [{ dodge: true }, { left: true, right: true, dodge: true }]) {
    const game = createGame(LEVELS[0], { mode: 'standard' });
    const { hero } = game.state;
    hero.x = 480;
    hero.face = -1;
    game.step(TICK, input);
    assert.equal(hero.action, 'dodge');
    assert.equal(hero.face, -1);
    assert.ok(hero.x < 480);
  }
});

test('a direction arriving just after a neutral dodge can commit the dodge once', () => {
  const game = createGame(LEVELS[0], { mode: 'standard' });
  const { hero } = game.state;
  hero.x = 480;
  game.step(TICK, { dodge: true });
  game.step(TICK);
  const beforeDirection = hero.x;
  game.step(TICK, { left: true });
  assert.ok(hero.x < beforeDirection);
  assert.equal(hero.face, -1);
  game.step(TICK, { right: true });
  assert.equal(hero.face, -1);

  const late = createGame(LEVELS[0], { mode: 'standard' });
  late.step(TICK, { dodge: true });
  for (let frame = 0; frame < 4; frame++) late.step(TICK);
  late.step(TICK, { left: true });
  assert.equal(late.state.hero.action, 'dodge');
  assert.equal(late.state.hero.face, 1);
});

test('combat and green signals gate progression even when interacting at the right landmark', () => {
  const combat = createGame(LEVELS[0], { checkpoint: 1 });
  assert.ok(until(combat, state => Math.abs(state.hero.x - state.objective.target.x) < 18,
    state => ({ ...steer(state.hero, state.objective.target.x), interact: true }), 300));
  assert.ok(combat.state.enemies.some(enemy => enemy.hp > 0));
  assert.equal(combat.state.phase, 'playing');

  const signal = createGame(LEVELS[0], { checkpoint: 2 });
  const atMarker = state => Math.abs(state.hero.x - state.objective.target.x) <= 16;
  assert.ok(until(signal, atMarker, state => steer(state.hero, state.objective.target.x), 350));
  assert.ok(until(signal, state => state.signal === 'red', () => ({}), 300));
  assert.ok(until(signal, state => state.signal === 'yellow', () => ({ interact: true }), 120));
  assert.equal(signal.state.phase, 'playing');
  assert.ok(until(signal, state => state.phase === 'won', () => ({ interact: true }), 130));
  assert.equal(signal.state.signal, 'green');
});

test('travel hook completes a crossing from zero energy', () => {
  const level = LEVELS[0];
  const lesson = level.steps[0];
  const room = { ...level, steps: [{ ...lesson, enemies: [{ type: 'cart', hp: 1, x: 140 }] }] };
  const game = createGame(room);
  const { hero } = game.state;
  game.step(TICK, { attack: true }); // The only enemy adds 10 to the starting 50.
  assert.equal(hero.energy, 60);
  game.step(TICK, { special: true });
  game.step(TICK);
  game.step(TICK, { special: true });
  assert.equal(hero.energy, 0);
  assert.ok(until(game, state => state.anchor !== null, () => ({ right: true }), 180));
  assert.ok(until(game, state => state.phase === 'won', () => ({ hook: true }), 80));
  assert.equal(hero.energy, 0);
  assert.deepEqual(game.state.linked, [game.state.objective.anchor]);
});

test('refuge requires a rope and two separate rescues', () => {
  const game = createGame(LEVELS.at(-1), { checkpoint: 1 });
  const { objective, hero } = game.state;
  Object.assign(hero, objective.target);
  game.step(TICK, { interact: true });
  assert.equal(game.state.rescued, 0);
  assert.ok(until(game, state => state.linked.length === 1 && !state.hero.rope,
    (state, tick) => drive(state, tick, false), 600));
  game.step(TICK, { interact: true });
  assert.equal(game.state.rescued, 1);
  for (let tick = 0; tick < 40; tick += 1) game.step(TICK, { interact: true });
  assert.equal(game.state.phase, 'playing');
  game.step(TICK);
  game.step(TICK, { interact: true });
  assert.equal(game.state.rescued, 2);
  assert.equal(game.state.phase, 'won');
});

test('snow wind cannot push An on the sheltered ground route', () => {
  const game = createGame(LEVELS[3]);
  const wind = game.state.objective.hazards.find(hazard => hazard.type === 'wind');
  game.state.hero.x = wind.x + 20;
  const before = game.state.hero.x;
  game.step(TICK);
  assert.equal(game.state.signal, 'red');
  assert.equal(game.state.hero.x, before);
  game.state.hero.y = wind.y + 25;
  game.step(TICK);
  assert.ok(game.state.hero.x < before);
});

test('explicit presses count separate rescues even when no idle tick separates them', () => {
  const game = createGame(LEVELS.at(-1), { checkpoint: 1 });
  const { objective, hero } = game.state;
  Object.assign(hero, objective.target);
  assert.ok(until(game, state => state.linked.length === 1 && !state.hero.rope,
    (state, tick) => drive(state, tick, false), 600));

  const held = { interact: true };
  game.step(TICK, held, new Set(['interact']));
  assert.equal(game.state.rescued, 1);
  game.step(TICK, held, new Set());
  assert.equal(game.state.rescued, 1);
  game.step(TICK, held, new Set(['interact']));
  assert.equal(game.state.rescued, 2);
  assert.equal(game.state.phase, 'won');
});

test('final rescue cannot skip or reorder anchors, and waits for a green confirmation', () => {
  const level = LEVELS.at(-1);
  const game = createGame(level, { checkpoint: 2 });
  const { objective } = game.state;
  const required = objective.sequence ?? objective.anchors.map(item => item.id);
  const wrong = objective.anchors.find(anchor => anchor.id === required[1]);
  assert.ok(until(game, state => state.anchor?.id === wrong.id, () => ({ right: true }), 500));
  game.step(TICK, { hook: true, special: true });
  assert.equal(game.state.hero.rope?.id, wrong.id, 'wrong anchor was physically used');
  assert.deepEqual(game.state.linked, []);
  assert.equal(game.state.phase, 'playing');
  assert.ok(until(game, state => state.linked.length === required.length && !state.hero.rope,
    (state, frame) => drive(state, frame, false), 900));
  assert.deepEqual(game.state.linked, required);
  const atMarker = state => Math.abs(state.hero.x - objective.target.x) <= 16;
  assert.ok(until(game, atMarker, (state, frame) => drive(state, frame, false), 600));
  assert.ok(until(game, state => state.signal === 'red', () => ({}), 300));
  game.step(TICK, { special: true });
  assert.equal(game.state.phase, 'playing');
  assert.ok(until(game, state => state.phase === 'won', () => ({ special: true }), 300));
  assert.equal(game.state.signal, 'green');
});

test('invalid simulation ticks do not move An and long frames stay capped', () => {
  const game = createGame(LEVELS[0]);
  const { x, y } = game.state.hero;
  for (const dt of [0, -1, NaN, Infinity]) game.step(dt, { right: true, jump: true });
  assert.equal(game.state.time, 0);
  assert.equal(game.state.hero.x, x);
  assert.equal(game.state.hero.y, y);
  game.step(10, { right: true });
  assert.ok(game.state.time <= 0.05);
  assert.ok(game.state.hero.x > x && game.state.hero.x < x + 20);
});

test('equipment changes attack reach and damage without changing route requirements', () => {
  const level = LEVELS[0];
  const lesson = level.steps[1];
  const room = { ...level, steps: [{ ...lesson, enemies: [{ type: 'mantis', hp: 50, x: 190 }] }] };
  const firstStrike = gear => {
    const game = createGame(room, { gear });
    game.step(TICK, { attack: true });
    assert.equal(game.state.objective.id, lesson.id);
    assert.equal(game.state.phase, 'playing');
    return game.state.enemies[0].hp;
  };
  assert.equal(firstStrike('sword'), 50);
  assert.equal(firstStrike('shield'), 50);
  assert.ok(firstStrike('katana') < 50);
  assert.ok(firstStrike('wind') < 50);
  assert.ok(firstStrike('katana') < firstStrike('wind'));
});

test('story progress reloads the exact line before advancing into the next objective or ending', () => {
  const restore = run => decodeSave(JSON.stringify({ assist: run })).assist;
  let run = startRun();
  run = restore(advanceStory(run));
  assert.equal(getStory(run).lines[run.line], INTRO[1]);
  run = advanceStory(advanceStory(run, true), true);
  for (const [chapter, level] of LEVELS.entries()) {
    for (const [step, objective] of level.steps.entries()) {
      assert.deepEqual([run.chapter, run.step, run.screen], [chapter, step, 'play']);
      run = restore(finishObjective(run));
      assert.equal(getStory(run).lines[run.line], objective.done[0]);
      assert.equal(finishObjective(run), run, 'an already completed objective cannot advance twice');
      run = advanceStory(run, true);
      if (run.screen === 'chapter') run = advanceStory(run, true);
    }
  }
  assert.equal(run.screen, 'ending');
  for (let i = 0; i < ENDING.length; i++) {
    run = restore(run);
    assert.equal(getStory(run).lines[run.line], ENDING[i]);
    run = advanceStory(run);
  }
  assert.equal(restore(run).screen, 'finished');
});

test('save merges independent tabs and rejects an older writer on the same difficulty', () => {
  const original = advanceStory(advanceStory(startRun(), true), true);
  const newer = finishObjective(original);
  const raw = JSON.stringify({ assist: newer, muted: true });
  assert.equal(mergeSave(raw, 'assist', original, original), null);
  assert.deepEqual(mergeSave(raw, 'standard', null, original), {
    assist: newer, standard: original, lastPlayed: 'standard', muted: true,
  });
  assert.deepEqual(mergeSave(raw, null, null, null, false), { assist: newer, muted: false });
});

test('one continue target follows the last campaign played, even at an earlier checkpoint', () => {
  const early = startRun();
  const later = { ...early, chapter: 2, step: 1, screen: 'play' };
  const legacy = JSON.stringify({ assist: later, standard: early });
  assert.equal(resumeMode(decodeSave(legacy)), 'assist');
  const resumed = mergeSave(legacy, 'standard', early, early);
  assert.equal(resumeMode(resumed, resumed.lastPlayed), 'standard');
  assert.deepEqual(resumed.assist, later);
  assert.deepEqual(resumed.standard, early);

  const muted = mergeSave(JSON.stringify(resumed), null, null, null, true);
  assert.equal(muted.lastPlayed, 'standard');
  muted.standard = { ...early, chapter: 4, step: 2, screen: 'finished' };
  assert.equal(resumeMode(muted, muted.lastPlayed), 'assist');
  assert.equal(resumeMode({ standard: muted.standard }, 'standard'), undefined);
  assert.equal(decodeSave(JSON.stringify({ assist: later, lastPlayed: 'standard' })).lastPlayed, undefined);
});

test('legacy saves migrate and malformed gear or story cursors fall back safely', () => {
  const original = decodeSave(JSON.stringify({
    assist: { chapter: 2, step: 1, gear: 'wind' },
    standard: { chapter: 4, step: 2, finished: true, gear: 'katana' },
  }));
  assert.equal(original.assist.screen, 'play');
  assert.equal(original.assist.gear, 'sword');
  assert.equal(original.standard.screen, 'finished');
  assert.equal(decodeSave('{broken').assist, undefined);
  assert.equal(decodeSave(JSON.stringify({ assist: { ...startRun(), line: 999, gear: { toString: null } } })).assist.line, 0);
});

test('standard finale needs a fresh special press during green, while assist can hold', () => {
  const game = createGame(LEVELS.at(-1), { checkpoint: 2, mode: 'standard' });
  const { objective } = game.state;
  Object.assign(game.state.hero, objective.target);
  game.state.linked.push(...objective.anchors.map(anchor => anchor.id));
  assert.ok(until(game, state => state.signal === 'green', () => ({ special: true }), 200));
  assert.equal(game.state.phase, 'playing');
  game.step(TICK);
  game.step(TICK, { special: true });
  assert.equal(game.state.phase, 'won');
});

test('An keeps his stride moving through a grounded strike and resets it when he stops', () => {
  const game = createGame(LEVELS[0]);
  const { hero } = game.state;
  const start = hero.x;
  for (let i = 0; i < 24; i++) game.step(TICK, { right: true });
  assert.ok(hero.runDistance >= 96);
  assert.equal(hero.runDistance, hero.x - start);
  const distance = hero.runDistance;
  game.step(TICK, { left: true });
  assert.ok(hero.runDistance > distance);
  const beforeStrike = hero.runDistance;
  for (let i = 0; i < 7; i++) game.step(TICK, { left: true, attack: i === 0 });
  assert.equal(hero.action, 'attack');
  assert.ok(hero.runDistance > beforeStrike);
  game.step(TICK, {});
  assert.equal(hero.runDistance, 0);
  for (let i = 0; i < 20; i++) game.step(TICK);
  game.step(TICK, { right: true, jump: true });
  assert.equal(hero.runDistance, 0);
  assert.equal(hero.action, 'jump');
  for (let i = 0; i < 120; i++) game.step(TICK, { left: true });
  assert.equal(hero.action, 'idle');
  assert.equal(hero.runDistance, 0);
});

test('every enemy has a readable attack, fixed bounds, and an opening after it lands', () => {
  const profiles = new Set();
  const bosses = new Set();
  for (const level of LEVELS) {
    for (const room of level.steps) {
      for (const config of room.enemies) {
        const duel = { ...room, hazards: [], platforms: [], spawn: { x: 250, y: GROUND },
          enemies: [{ ...config, x: 295 }], action: 'interact' };
        const game = createGame({ ...level, steps: [duel] }, { mode: 'standard' });
        const { hero, enemies: [enemy] } = game.state;
        if (profiles.has(enemy.type)) continue;
        profiles.add(enemy.type);
        if (enemy.profile.boss) bosses.add(level.id);
        for (const spec of enemy.profile.moves) {
          hero.x = enemy.x - 42;
          assert.ok(until(game, () => enemy.action === 'windup', undefined, 180), spec.name);
          const locked = enemy.attack;
          assert.equal(locked.spec, spec);
          assert.ok(locked.left >= 18 && locked.right <= duel.width - 18 && locked.left < locked.right);
          hero.x = locked.left - 3;
          assert.ok(until(game, () => enemy.action === 'strike', undefined, 90));
          assert.equal(enemy.attack, locked);
          assert.equal(hero.hp, 100, spec.name + ' outside warning');
          hero.x = (locked.left + locked.right) / 2;
          game.step(TICK, {});
          assert.equal(hero.hp, 100 - spec.damage, spec.name + ' inside warning');
          assert.ok(until(game, () => enemy.action === 'recover', undefined, 60));
          assert.equal(hero.hp, 100 - spec.damage, spec.name + ' hits at most once');
          assert.equal(enemy.attack, null);
          assert.ok(enemy.timer >= .6);
          hero.hp = 100;
          hero.immunity = 0;
        }
      }
    }
  }
  assert.equal(profiles.size, 8);
  assert.equal(bosses.size, 5);
});

test('nearby machines take turns telegraphing and a defeated machine cannot land a queued hit', () => {
  const level = LEVELS[1];
  const duel = { ...level.steps[1], hazards: [], platforms: [], spawn: { x: 251, y: GROUND },
    enemies: [{ type: 'plow', x: 296, hp: 1 }, { type: 'cart', x: 289, hp: 26 }] };
  const game = createGame({ ...level, steps: [duel] }, { mode: 'standard' });
  const { enemies: [boss, partner], hero } = game.state;
  assert.ok(until(game, () => boss.action === 'windup' && boss.timer < .12, undefined, 120));
  assert.equal(partner.attack, null);
  game.step(TICK, { right: true, attack: true });
  assert.equal(boss.hp, 0);
  assert.equal(boss.attack, null);
  assert.equal(hero.hp, 100);
});

test('a timed jump clears the winch sweep and the boss core takes extra damage in recovery', () => {
  const level = LEVELS[0];
  const room = { ...level.steps[1], hazards: [], platforms: [], spawn: { x: 250, y: GROUND },
    enemies: [{ type: 'winch', x: 305, hp: 104 }] };
  const game = createGame({ ...level, steps: [room] }, { mode: 'standard' });
  const { hero, enemies: [enemy] } = game.state;
  assert.ok(until(game, () => enemy.action === 'windup' && enemy.timer < .23, undefined, 120));
  game.step(TICK, { right: true, attack: true });
  assert.equal(enemy.hp, 93);
  assert.equal(enemy.x, 305);
  assert.ok(game.state.effects.some(effect => effect.kind === 'hit-armor'));
  const lockedBounds = enemy.attack;
  game.step(TICK, { jump: true });
  assert.ok(until(game, () => enemy.action === 'strike', undefined, 60));
  assert.equal(enemy.attack, lockedBounds);
  assert.ok(hero.y < enemy.attack.top);
  assert.ok(until(game, () => enemy.action === 'recover' && hero.grounded, undefined, 60));
  assert.equal(hero.hp, 100);
  game.step(TICK, { attack: true });
  assert.equal(enemy.hp, 65);
  assert.equal(enemy.x, 305);
  assert.ok(game.state.effects.some(effect => effect.kind === 'hit-core'));
});

test('both attacks from each boss can be cleared with a timed jump from the ground', () => {
  const types = ['winch', 'plow', 'mantis', 'hoist', 'beacon'];
  for (const level of LEVELS) {
    const room = level.steps.find(step => step.enemies.some(enemy => types.includes(enemy.type)));
    const config = room.enemies.find(enemy => types.includes(enemy.type));
    const duel = { ...room, hazards: [], platforms: [], spawn: { x: 250, y: GROUND },
      enemies: [{ ...config, x: 295 }] };
    for (let move = 0; move < 2; move++) {
      const game = createGame({ ...level, steps: [duel] }, { mode: 'standard' });
      const { hero, enemies: [enemy] } = game.state;
      enemy.moveIndex = move;
      const title = level.name + ' · ' + enemy.profile.moves[move].name;
      assert.ok(until(game, () => enemy.action === 'windup' && enemy.timer < .24, undefined, 180), title);
      game.step(TICK, { jump: true });
      assert.ok(until(game, () => enemy.action === 'recover', undefined, 120), title);
      assert.equal(hero.hp, hero.maxHp, title);
    }
  }
});

test('the cape reports the actual source and amount when water and beam overlap', () => {
  const game = createGame(LEVELS[4], { mode: 'standard' });
  const { hero, enemies: [beacon] } = game.state;
  hero.x = 560;
  game.step(TICK);
  assert.equal(hero.hp, 90);
  assert.deepEqual(game.state.lastDamage, { source: 'Nước xiết', amount: 10, time: game.state.time });
  assert.ok(until(game, () => beacon.action === 'strike', undefined, 120));
  assert.equal(hero.hp, 63);
  assert.deepEqual(game.state.lastDamage, { source: 'Quét luồng', amount: 17, time: game.state.time });
});

test('the cape does not report a beam hit when An is clear of its vertical range', () => {
  const game = createGame(LEVELS[4], { mode: 'standard' });
  const { hero, enemies: [beacon] } = game.state;
  hero.x = 700;
  assert.ok(until(game, () => beacon.action === 'windup', undefined, 120));
  hero.y = 349;
  assert.ok(until(game, () => beacon.action === 'recover', undefined, 120));
  assert.equal(hero.hp, 100);
  assert.equal(game.state.lastDamage, null);
});

test('the cape rope seats An on the first platform from different positions beneath it', () => {
  for (const x of [390, 428, 450, 480, 520]) {
    const game = createGame(LEVELS[4], { mode: 'standard' });
    const { hero } = game.state;
    hero.x = x;
    game.step(TICK, { hook: true });
    assert.equal(hero.rope?.id, 'dan-toi');
    assert.ok(until(game, () => !hero.rope && hero.grounded, undefined, 60));
    assert.equal(hero.y, 330, 'platform missed from x=' + x);
  }
});

test('grounded blade swings cycle through three poses without changing repeat cadence', () => {
  for (const [gear, framesBetween] of [['sword', 18], ['katana', 24]]) {
    const game = createGame(LEVELS[0], { mode: 'standard', gear });
    const swings = [];
    for (let frame = 0; frame <= framesBetween * 3; frame++) {
      game.step(TICK, { attack: true });
      const fresh = game.state.effects.find(effect => effect.kind === 'attack' && effect.ttl === .34);
      if (fresh) swings.push([frame, fresh.swing]);
    }
    assert.deepEqual(swings, [[0, 0], [framesBetween, 1], [framesBetween * 2, 2], [framesBetween * 3, 0]]);
  }
});

test('blade variations reset after a pause between strikes and when leaving the ground', () => {
  const game = createGame(LEVELS[0], { mode: 'standard' });
  game.step(TICK, { attack: true });
  for (let frame = 0; frame < 34; frame++) game.step(TICK);
  game.step(TICK, { attack: true });
  assert.equal(game.state.hero.swing?.index, 0);
  game.step(TICK, { jump: true });
  assert.equal(game.state.hero.swing, null);

  for (const gear of ['shield', 'wind']) {
    const game = createGame(LEVELS[2], { mode: 'standard', gear });
    game.step(TICK, { attack: true });
    assert.equal(game.state.hero.swing, null);
    assert.equal(game.state.effects.find(effect => effect.kind === 'attack')?.swing, 0);
  }
});

test('moving blade attacks have their own poses and release into jump or dodge movement', () => {
  for (const [gear, action, form] of [['sword', 'jump', 'air'], ['katana', 'dodge', 'low']]) {
    const game = createGame(LEVELS[0], { mode: 'standard', gear });
    game.step(TICK, { right: true, attack: true, [action]: true });
    const { hero, effects } = game.state;
    assert.deepEqual(hero.movingStrike, { form, phase: 'strike' });
    assert.equal(effects.find(effect => effect.kind === 'attack')?.movingStrike, form);
    assert.equal(hero.swing, null);
    for (let frame = 0; frame < 5; frame++) game.step(TICK);
    assert.deepEqual(hero.movingStrike, { form, phase: 'recover' });
    for (let frame = 0; frame < 8; frame++) game.step(TICK);
    assert.equal(hero.movingStrike, null);
    assert.equal(hero.grounded, action === 'dodge');
    if (action === 'jump') assert.equal(hero.pose, 'rise');
  }
  const game = createGame(LEVELS[0], { mode: 'standard', gear: 'shield' });
  game.step(TICK, { attack: true, jump: true });
  assert.equal(game.state.hero.movingStrike, null);
  assert.equal(game.state.effects.find(effect => effect.kind === 'attack')?.movingStrike, null);
});

test('a released hook carries the tuck pose into the jump and a new strike takes priority', () => {
  const game = createGame(LEVELS[4], { mode: 'standard' });
  const { hero } = game.state;
  hero.x = 395;
  game.step(TICK, { hook: true });
  assert.ok(hero.rope);
  assert.ok(until(game, () => !hero.rope, undefined, 40));
  assert.equal(hero.pose, 'vault');
  assert.equal(hero.y, 328);
  game.step(TICK, { attack: true });
  assert.equal(hero.pose, 'strike');
  assert.deepEqual(hero.movingStrike, { form: 'air', phase: 'strike' });
});

test('stage selection unlocks only the saved route and preserves finished campaigns', () => {
  assert.equal(stageStatus(null, 0, 0), 'available');
  assert.equal(stageStatus(null, 0, 1), 'locked');
  assert.equal(stageStatus(null, 5, 0), 'locked');

  const halfway = { ...startRun(), chapter: 2, step: 1, screen: 'play' };
  assert.equal(stageStatus(halfway, 2, 0), 'cleared');
  assert.equal(stageStatus(halfway, 2, 1), 'available');
  assert.equal(stageStatus(halfway, 2, 2), 'locked');
  assert.equal(stageStatus(halfway, 3, 0), 'locked');
  assert.equal(stageStatus({ ...halfway, screen: 'outcome' }, 2, 1), 'cleared');
  assert.equal(stageStatus({ ...halfway, screen: 'outcome' }, 2, 2), 'locked');

  for (const screen of ['ending', 'finished']) {
    const completed = { ...halfway, chapter: LEVELS.length - 1, step: 2, screen };
    for (const [chapter, region] of LEVELS.entries()) {
      for (const step of region.steps.keys()) assert.equal(stageStatus(completed, chapter, step), 'cleared');
    }
  }
});
