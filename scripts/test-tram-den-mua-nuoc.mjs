import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame } from '../src/features/games/tram-den-mua-nuoc/game.js';
import { createStorage, isCampaign } from '../src/features/games/tram-den-mua-nuoc/storage.js';
import { ENEMY_TYPES, STAGES, UPGRADES } from '../src/features/games/tram-den-mua-nuoc/stages.js';

const tick = 1 / 60;
const gates = ['entry', 'mid', 'boss'];
const modes = ['standard', 'assist'];
const runId = 'ee7aa8c2-fe13-483d-8c34-8ab5aed43f62';

const saved = (stageNo, gate, overrides = {}) => ({
  runId,
  schemaVersion: 1,
  contentVersion: 1,
  stageNo,
  gate,
  cleared: false,
  upgrade1: stageNo >= 2 ? 'light_spool' : null,
  upgrade2: stageNo >= 3 ? 'reserve_cell' : null,
  activeMs: 0,
  deaths: 0,
  bestCombo: 0,
  ...overrides,
});

function play(game, frames, readInput = () => ({})) {
  for (let frame = 0; frame < frames; frame++) game.step(tick, readInput(frame, game.state));
}

function until(game, matches, readInput, frames = 1200) {
  for (let frame = 0; frame < frames; frame++) {
    if (matches(game.state)) return true;
    game.step(tick, readInput(frame, game.state));
  }
  return matches(game.state);
}

test('campaign content has ordered checkpoints, encounters, anchors and upgrade branches', () => {
  assert.equal(STAGES.length, 3);
  assert.equal(new Set(STAGES.map(stage => stage.id)).size, STAGES.length);
  assert.equal(new Set(STAGES.map(stage => stage.boss.type)).size, STAGES.length);
  assert.equal(UPGRADES.length, 2);
  for (const options of UPGRADES) assert.equal(new Set(options.map(option => option.id)).size, 2);
  for (const stage of STAGES) {
    const { checkpoints, boss, lamp, width } = stage;
    assert.ok(0 < checkpoints.entry && checkpoints.entry < checkpoints.mid);
    assert.ok(checkpoints.mid < checkpoints.boss && checkpoints.boss < boss.start);
    assert.ok(boss.start < boss.x && boss.x < lamp && lamp < width);
    const previousStarts = stage.gates.map(gate => gate.start);
    assert.deepEqual(previousStarts, [...previousStarts].sort((a, b) => a - b));
    assert.equal(new Set(stage.gates.map(gate => gate.id)).size, stage.gates.length);
    for (const gate of stage.gates) {
      assert.ok(gate.start < gate.end && gate.end < boss.start);
      assert.ok(gate.enemies.length <= 6);
      for (const [type, x] of gate.enemies) {
        assert.ok(Object.hasOwn(ENEMY_TYPES, type));
        assert.ok(gate.start < x && x <= gate.end);
      }
    }
    for (const anchor of stage.anchors) {
      assert.ok(anchor.x >= 0 && anchor.x <= width && anchor.y < stage.ground);
    }
    assert.equal(new Set(stage.anchors.map(anchor => anchor.id)).size, stage.anchors.length);
  }
});

test('both modes restore all nine checkpoint snapshots with a playable spawn', () => {
  for (const mode of modes) {
    for (const [index, stage] of STAGES.entries()) {
      for (const gate of gates) {
        const snapshot = saved(index + 1, gate, { deaths: 4, activeMs: 6000, bestCombo: 3 });
        const game = createGame({ snapshot, mode });
        assert.equal(game.state.mode, mode);
        assert.equal(game.state.stage.id, stage.id);
        assert.equal(game.state.hero.hp, game.state.hero.maxHp);
        assert.ok(Math.abs(game.state.hero.x - stage.checkpoints[gate]) <= 10);
        assert.deepEqual(game.getSnapshot(), snapshot);
        const before = game.state.hero.x;
        play(game, 7, () => ({ right: true }));
        assert.ok(game.state.hero.x > before, mode + '/' + stage.id + '/' + gate);
        assert.equal(game.state.hero.hp, game.state.hero.maxHp, 'checkpoint spawn remains safe');
      }
    }
  }
});

test('movement, landing and camera stay inside the map', () => {
  const game = createGame({ snapshot: saved(1, 'entry') });
  play(game, 90, () => ({ left: true }));
  assert.ok(game.state.hero.x >= 0);
  assert.ok(game.state.cameraX >= 0);
  const ground = game.state.hero.y;
  play(game, 15, frame => ({ jump: frame === 0 }));
  assert.ok(game.state.hero.y < ground - 30);
  play(game, 55);
  assert.equal(game.state.hero.y, ground);
  assert.ok(game.state.hero.grounded);
});

test('a missed hook is free and a missed pulse costs energy', () => {
  const events = [];
  const game = createGame({ snapshot: saved(1, 'entry'), onEvent: event => events.push(event.type) });
  const energy = game.state.hero.energy;
  play(game, 1, () => ({ hook: true }));
  assert.equal(game.state.hero.energy, energy);
  assert.ok(events.includes('hook-miss'));
  play(game, 30, frame => ({ pulse: frame === 0 }));
  assert.ok(game.state.hero.energy <= energy - 34);
  assert.ok(events.includes('pulse'));
});

test('a quét điện pressed during the end of a swing is buffered once', () => {
  const events = [];
  const game = createGame({ snapshot: saved(1, 'entry'), onEvent: event => events.push(event) });
  play(game, 1, () => ({ attack: true }));
  play(game, 14);
  assert.equal(game.state.hero.action, 'attack');
  play(game, 40, frame => ({ pulse: frame === 0 }));
  assert.equal(game.state.hero.energy, 15);
  assert.equal(events.filter(event => event.type === 'pulse').length, 1);
});

test('a quét điện refused for low energy gives feedback and spends no charge', () => {
  const events = [];
  const game = createGame({ snapshot: saved(1, 'entry'), onEvent: event => events.push(event) });
  play(game, 40, frame => ({ pulse: frame === 0 }));
  const energy = game.state.hero.energy;
  play(game, 1, () => ({ pulse: true }));
  assert.equal(game.state.hero.energy, energy);
  assert.equal(events.at(-1).type, 'pulse-miss');
  assert.equal(events.at(-1).reason, 'energy');
});

test('successful hook consumes charge and moves An toward the selected anchor', () => {
  const events = [];
  const game = createGame({ snapshot: saved(1, 'entry'), onEvent: event => events.push(event.type) });
  assert.ok(until(game, state => Boolean(state.hookTarget), () => ({ right: true }), 120));
  const { x, y, energy } = game.state.hero;
  play(game, 18, frame => ({ right: true, hook: frame === 0 }));
  assert.ok(events.includes('hook'));
  assert.ok(game.state.hero.x > x + 20 && game.state.hero.y < y - 20);
  assert.ok(game.state.hero.energy <= energy - 19);
});

function autopilot() {
  let nextAttack = 0;
  return ({ hero, enemies, time, gate }) => {
    const living = enemies.filter(enemy => enemy.hp > 0)
      .sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x));
    const target = living[0];
    if (!gate || !target) return { right: true };
    const dx = target.x - hero.x;
    // Read the same telegraphed rectangle the renderer draws and move to its nearer edge.
    const incoming = living.find(enemy => (enemy.action === 'active'
      || (enemy.action === 'windup' && enemy.actionTime > enemy.attack.delay - 0.48))
      && enemy.warning.x - 18 <= hero.x
      && enemy.warning.x + enemy.warning.w + 18 >= hero.x
      && enemy.warning.y <= hero.y - 15
      && enemy.warning.y + enemy.warning.h >= hero.y - 52);
    if (incoming) {
      const box = incoming.warning;
      const preferRight = hero.x > box.x + box.w / 2;
      const right = (preferRight && box.x + box.w + 12 < gate.end - 17)
        || (!preferRight && box.x - 12 < gate.start - 135);
      return {
        right,
        left: !right,
        dodge: !hero.dodgeCooldown
          && (incoming.action === 'active' || incoming.actionTime > incoming.attack.delay - 0.13),
        jump: hero.grounded && incoming.attack.kind !== 'beam' && box.h <= 78
          && incoming.action === 'windup',
      };
    }
    const attack = Math.abs(dx) <= 117 && time >= nextAttack;
    if (attack) nextAttack = time + 0.105;
    return {
      left: dx < -48,
      right: dx > 48,
      attack,
      pulse: Math.abs(dx) <= 135 && hero.energy >= 42 && !hero.attack,
    };
  };
}

test('practice opens the saved boss arena and retry is immediate', () => {
  for (const [index, stage] of STAGES.entries()) {
    const events = [];
    const snapshot = saved(index + 1, 'boss', { deaths: 2, activeMs: 5000, bestCombo: 4 });
    const game = createGame({ snapshot, practice: true, onEvent: event => events.push(event) });
    assert.ok(until(game, () => events.some(event => event.type === 'boss-start'), () => ({ right: true })), stage.name);
    assert.ok(game.state.enemies.some(enemy => enemy.type === stage.boss.type));
    assert.equal(game.getSnapshot().gate, 'boss');
    assert.ok(until(game, state => state.phase === 'lost', () => ({}), 4800), stage.name + ' deals damage');
    const start = performance.now();
    game.retry();
    assert.ok(performance.now() - start < 2000);
    assert.equal(game.state.phase, 'playing');
    assert.equal(game.state.hero.hp, game.state.hero.maxHp);
    assert.ok(game.state.hero.x >= stage.checkpoints.boss - 10);
    assert.ok(!events.some(event => event.type === 'checkpoint'), 'practice must not generate campaign writes');
  }
});

test('campaign reaches the ending through each upgrade branch on both difficulties', () => {
  for (const mode of modes) {
    for (const early of UPGRADES[0]) {
      for (const late of UPGRADES[1]) {
        const events = [];
        const game = createGame({ snapshot: saved(1, 'entry'), mode, onEvent: event => events.push(event) });
        for (const [index, stage] of STAGES.entries()) {
          const readInput = autopilot();
          for (let frame = 0; frame < 7200 && game.state.phase === 'playing'; frame++) {
            game.step(tick, readInput(game.state));
          }
          const endState = index === STAGES.length - 1 ? 'won' : 'upgrade';
          assert.equal(game.state.phase, endState, `${mode}/${stage.id} at ${game.state.hero.x.toFixed(0)}`);
          if (game.state.phase === 'upgrade') {
            assert.equal(game.nextStage('invalid-upgrade'), false);
            assert.equal(game.nextStage([early.id, late.id][index]), true);
          }
        }
        const snapshot = game.getSnapshot();
        assert.ok(snapshot.cleared && snapshot.gate === 'boss');
        assert.equal(snapshot.upgrade1, early.id);
        assert.equal(snapshot.upgrade2, late.id);
        assert.equal(events.filter(event => event.type === 'boss-down').length, 3);
        assert.equal(events.filter(event => event.type === 'checkpoint').length, 8);
        assert.ok(events.filter(event => event.type === 'phase').length >= 4);
        assert.equal(events.filter(event => event.type === 'victory').length, 1);
        assert.equal(createGame({ snapshot, mode }).state.phase, 'won');
      }
    }
  }
});

test('storage has isolated guest slots and recovery after explicitly choosing a remote save', async () => {
  const storage = createStorage(null);
  const guest = saved(1, 'mid', { activeMs: 600 });
  const local = saved(2, 'entry', { activeMs: 1200 });
  const remote = { snapshot: saved(1, 'boss', { activeMs: 950 }), revision: 3, updatedAt: '2026-12-16T00:00:00Z' };
  assert.equal(isCampaign(saved(1, 'not-a-checkpoint')), false);
  await storage.commit('guest', 'standard', guest);
  await storage.commit('owner-id', 'standard', local);
  assert.equal(storage.persistent, false);
  assert.equal(await storage.prepare('guest', 'standard'), null);
  assert.equal((await storage.campaigns('guest')).assist, null);
  await storage.useRemote('owner-id', 'standard', remote);
  assert.deepEqual((await storage.campaigns('owner-id')).standard.snapshot, remote.snapshot);
  assert.deepEqual(await storage.recovery('owner-id', 'standard'), local);
  await storage.clearProfile('owner-id');
  assert.equal((await storage.campaigns('owner-id')).standard, null);
  assert.equal(await storage.recovery('owner-id', 'standard'), null);
  assert.deepEqual((await storage.campaigns('guest')).standard.snapshot, guest);
});

test('outbox retry keeps the in-flight request and sends later progress after revision advances', async () => {
  const storage = createStorage(null);
  const profile = 'owner-id';
  const mode = 'standard';
  const initial = saved(1, 'entry');
  const next = saved(1, 'mid', { activeMs: 100 });
  await storage.commit(profile, mode, initial);
  const request = await storage.prepare(profile, mode);
  await storage.commit(profile, mode, next);
  assert.deepEqual(await storage.prepare(profile, mode), request);
  assert.equal(await storage.acknowledge(profile, mode, request.requestId, { revision: 1 }), true);
  const nextRequest = await storage.prepare(profile, mode);
  assert.notEqual(nextRequest.requestId, request.requestId);
  assert.equal(nextRequest.expectedRevision, 1);
  assert.deepEqual(nextRequest.snapshot, next);
  assert.equal(await storage.acknowledge(profile, mode, nextRequest.requestId, { revision: 2 }), false);
  assert.equal(await storage.prepare(profile, mode), null);
});

test('offline restart can sync progressed checkpoints without an invalid restart operation', async () => {
  const storage = createStorage(null);
  const profile = 'owner-id';
  const mode = 'assist';
  await storage.useRemote(profile, mode, {
    revision: 4, snapshot: saved(1, 'boss'), updatedAt: '2026-12-16T00:00:00Z',
  });
  const restarted = { runId: 'ee7aa8c2-fe13-483d-8c34-8ab5aed43f63' };
  await storage.commit(profile, mode, saved(1, 'entry', restarted), { op: 'restart' });
  await storage.commit(profile, mode, saved(1, 'mid', { ...restarted, activeMs: 250 }));
  const request = await storage.prepare(profile, mode);
  assert.equal(request.expectedRevision, 4);
  assert.ok(request.op !== 'restart' || request.snapshot.gate === 'entry',
    'backend only accepts restart at a fresh campaign entry');
});

test('an older local tab cannot roll back a more advanced checkpoint or a completed campaign', async () => {
  const storage = createStorage(null);
  await storage.commit('guest', 'standard', saved(1, 'mid', { activeMs: 100 }));
  await assert.rejects(
    storage.commit('guest', 'standard', saved(1, 'entry', { activeMs: 200 })),
    { code: 'local_conflict' },
  );
  await storage.commit('guest', 'standard', saved(3, 'boss', { activeMs: 900, cleared: true }));
  await assert.rejects(
    storage.commit('guest', 'standard', saved(3, 'boss', { activeMs: 950 })),
    { code: 'local_conflict' },
  );
});

test('an old in-flight acknowledgement never replaces progress in a newer run', async () => {
  const storage = createStorage(null);
  const profile = 'owner-id';
  const mode = 'assist';
  await storage.commit(profile, mode, saved(1, 'entry'), { op: 'restart' });
  const original = await storage.prepare(profile, mode);
  const newRun = 'ee7aa8c2-fe13-483d-8c34-8ab5aed43f63';
  await storage.commit(profile, mode, saved(1, 'entry', { runId: newRun }), { op: 'restart' });
  const next = saved(1, 'mid', { runId: newRun, activeMs: 800 });
  await storage.commit(profile, mode, next);
  assert.equal(await storage.acknowledge(profile, mode, original.requestId, { revision: 1 }), true);
  const request = await storage.prepare(profile, mode);
  assert.equal(request.expectedRevision, 1);
  assert.equal(request.op, 'replace');
  assert.deepEqual(request.snapshot, next);
  await storage.acknowledge(profile, mode, original.requestId, { revision: 1 });
  assert.deepEqual(await storage.prepare(profile, mode), request);
});
