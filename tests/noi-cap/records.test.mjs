import assert from 'node:assert/strict';
import test from 'node:test';
import {
  campaignRecordKey, createGame, LAYOUTS, PAIR_POINTS, readCampaignRecords, reduceGame,
  ROUND_MS, RULESET_VERSION, STAGES, writeCampaignResult,
} from '../../src/features/noi-cap/index.js';

const portrait = 'compact-6x8';
const landscape = 'compact-8x6';
const full = 'full-16x9';
const loss = (score, stagesCleared, phase = 'lost-timeout') => ({ phase, score, stagesCleared });
const win = score => ({ phase: 'campaign-complete', score, stagesCleared: 9 });
const entry = (score, stagesCleared) => ({ score, stagesCleared });

function memory(initial = []) {
  const values = new Map(initial);
  const reads = [];
  const writes = [];
  return {
    values, reads, writes,
    getItem(key) { reads.push(key); return values.get(key) ?? null; },
    setItem(key, value) { writes.push([key, value]); values.set(key, value); },
  };
}

const envelope = (layoutId, completed, unfinished, schemaVersion = 2) =>
  JSON.stringify({ schemaVersion, rulesetVersion: RULESET_VERSION, layoutId, completed, unfinished });

test('v2 never reads or migrates legacy keys and stores separate categories on the exact layout only', () => {
  const old = [
    [`tobirift:noi-cap:best:${RULESET_VERSION}:${portrait}`, '{"schemaVersion":1,"score":40,"stagesCleared":0}'],
    ['tobirift-memory-best', '{"unrelated":true}'],
  ];
  const storage = memory(old);
  const key = campaignRecordKey(portrait);
  assert.equal(key, `tobirift:noi-cap:campaign-records:v2:${RULESET_VERSION}:${portrait}`);
  assert.equal(campaignRecordKey('invalid'), null);
  assert.deepEqual(readCampaignRecords(storage, portrait), { completed: null, unfinished: null, storageStatus: 'ok' });

  const actual = { ...loss(40, 0), timestamp: 123, account: 'unused', seed: 'unused' };
  assert.deepEqual(writeCampaignResult(storage, portrait, actual),
    { completed: null, unfinished: entry(40, 0), storageStatus: 'ok', writeStatus: 'saved' });
  assert.deepEqual(writeCampaignResult(storage, portrait, win(2350)).completed, entry(2350, 9));
  assert.equal(storage.values.get(key), envelope(portrait, entry(2350, 9), entry(40, 0)));
  assert.deepEqual(readCampaignRecords(storage, portrait),
    { completed: entry(2350, 9), unfinished: entry(40, 0), storageStatus: 'ok' });
  assert.deepEqual(readCampaignRecords(storage, landscape), { completed: null, unfinished: null, storageStatus: 'ok' });
  assert.deepEqual(readCampaignRecords(storage, full), { completed: null, unfinished: null, storageStatus: 'ok' });
  assert.equal(writeCampaignResult(storage, landscape, loss(70, 0)).writeStatus, 'saved');
  assert.deepEqual(readCampaignRecords(storage, portrait).unfinished, entry(40, 0));
  for (const [oldKey, oldVal] of old) {
    assert(!storage.reads.includes(oldKey));
    assert(!storage.writes.some(([slot]) => slot === oldKey));
    assert.equal(storage.values.get(oldKey), oldVal);
  }
});

test('completed campaigns compare score; unfinished losses compare progress then score; ties do not write', () => {
  const s = memory();
  assert.equal(writeCampaignResult(s, portrait, win(2200)).writeStatus, 'saved');
  assert.equal(writeCampaignResult(s, portrait, win(2190)).writeStatus, 'unchanged');
  assert.equal(writeCampaignResult(s, portrait, win(2200)).writeStatus, 'unchanged');
  assert.equal(writeCampaignResult(s, portrait, win(2250)).writeStatus, 'saved');
  assert.equal(writeCampaignResult(s, portrait, loss(1300, 2)).writeStatus, 'saved');
  assert.equal(writeCampaignResult(s, portrait, loss(1000, 3, 'lost-stuck')).writeStatus, 'saved');
  assert.equal(writeCampaignResult(s, portrait, loss(1640, 2)).writeStatus, 'unchanged');
  assert.equal(writeCampaignResult(s, portrait, loss(1000, 3)).writeStatus, 'unchanged');
  assert.equal(writeCampaignResult(s, portrait, loss(1075, 3)).writeStatus, 'saved');
  assert.deepEqual(readCampaignRecords(s, portrait),
    { completed: entry(2250, 9), unfinished: entry(1075, 3), storageStatus: 'ok' });
  assert.equal(s.writes.length, 5);
});

test('active, interrupted, or marked abandoned sessions cannot write', () => {
  const storage = memory();
  for (const phase of ['ready', 'playing', 'paused', 'stuck', 'stage-clear', 'abandoned', 'won', undefined]) {
    assert.equal(writeCampaignResult(storage, portrait, loss(40, 0, phase === undefined ? null : phase)).writeStatus, 'ignored');
  }
  assert.equal(writeCampaignResult(storage, portrait, undefined).writeStatus, 'ignored');
  assert.equal(writeCampaignResult(storage, portrait, { ...loss(40, 0, 'lost-stuck'), abandoned: true }).writeStatus, 'ignored');
  assert.equal(writeCampaignResult(storage, portrait, { ...win(2300), abandoned: true }).writeStatus, 'ignored');
  assert.equal(writeCampaignResult(storage, portrait, { ...loss(60, 0), layoutId: landscape }).writeStatus, 'ignored');
  assert.equal(storage.writes.length, 0);
});

test('per-layout feasible score bounds, exact finished stage count, and no current-board bonus on losses', () => {
  for (const layout of Object.values(LAYOUTS)) {
    const s = memory();
    const pairPoints = layout.cols * layout.rows / 2 * PAIR_POINTS;
    const firstMax = pairPoints - PAIR_POINTS;
    const notCleared = STAGES.length - 1;
    const lastLossMax = notCleared * (pairPoints + ROUND_MS / 1000) + firstMax;
    for (const bad of [
      loss(-10, 0), loss(0, -1), loss(0, 1.2), loss(3, 0), loss(firstMax + PAIR_POINTS, 0),
      loss(Number.NaN, 0), loss(Number.MAX_SAFE_INTEGER + 1, 0), loss(0, notCleared),
      loss(lastLossMax + 1, notCleared), loss(lastLossMax + 1, STAGES.length),
      win(pairPoints * STAGES.length - 1), win(layout.maxScore + 1),
      { ...win(layout.maxScore), stagesCleared: notCleared },
    ]) assert.equal(writeCampaignResult(s, layout.id, bad).writeStatus, 'ignored');
    assert.equal(writeCampaignResult(s, layout.id, loss(firstMax, 0)).writeStatus, 'saved');
    assert.equal(writeCampaignResult(s, layout.id, loss(lastLossMax, notCleared)).writeStatus, 'saved');
    assert.equal(writeCampaignResult(s, layout.id, win(layout.maxScore)).writeStatus, 'saved');
  }
});

test('malformed, cross-layout and future-version envelopes do not contaminate records; valid sibling survives', () => {
  const s = memory();
  const key = campaignRecordKey(portrait);
  for (const raw of ['{', 'null', '[]', '{}', envelope(landscape, null, entry(20, 0)),
    envelope(portrait, null, entry(20, 0), 3), envelope(portrait, null, entry(20, 0)).replace(RULESET_VERSION, 'unknown')]) {
    s.values.set(key, raw);
    assert.deepEqual(readCampaignRecords(s, portrait), { completed: null, unfinished: null, storageStatus: 'corrupt' });
  }
  s.values.set(key, envelope(portrait, entry(2250, 9), entry(8000, 0)));
  assert.deepEqual(readCampaignRecords(s, portrait), { completed: entry(2250, 9), unfinished: null, storageStatus: 'corrupt' });
  assert.equal(writeCampaignResult(s, portrait, loss(50, 0)).writeStatus, 'saved');
  assert.equal(s.values.get(key), envelope(portrait, entry(2250, 9), entry(50, 0)));
  s.values.set(key, envelope(portrait, null, undefined));
  assert.equal(readCampaignRecords(s, portrait).storageStatus, 'corrupt');
});

test('unavailable read fails closed; denied write never claims an unsaved record', () => {
  const unreadable = { getItem() { throw Error('security'); }, setItem() { assert.fail('Cannot overwrite unreadable storage'); } };
  assert.equal(readCampaignRecords(unreadable, portrait).storageStatus, 'unavailable');
  assert.equal(writeCampaignResult(unreadable, portrait, loss(10, 0)).writeStatus, 'unavailable');
  assert.equal(readCampaignRecords(null, portrait).storageStatus, 'unavailable');
  const readonly = { getItem() { return envelope(portrait, null, entry(20, 0)); }, setItem() { throw Error('quota'); } };
  assert.deepEqual(writeCampaignResult(readonly, portrait, loss(50, 0)),
    { completed: null, unfinished: entry(20, 0), storageStatus: 'unavailable', writeStatus: 'unavailable' });
  const invalid = memory();
  assert.equal(writeCampaignResult(invalid, 'no-layout', loss(10, 0)).writeStatus, 'unavailable');
  assert.equal(invalid.reads.length, 0);
  assert.equal(invalid.writes.length, 0);
});

test('actual engine timeout and complete outputs qualify; live states require no write', () => {
  const s = memory();
  const active = reduceGame(createGame(), { type: 'START', seed: 'actual-terminal', layoutId: portrait }, 0);
  assert.equal(writeCampaignResult(s, portrait, active).writeStatus, 'ignored');
  const timeout = reduceGame(active, { type: 'TICK' }, ROUND_MS);
  assert.equal(timeout.phase, 'lost-timeout');
  assert.deepEqual(writeCampaignResult(s, portrait, timeout).unfinished, entry(0, 0));
  let state = active;
  for (let n = 1; n <= STAGES.length; n++) {
    for (const [a, b] of state.witness) {
      state = reduceGame(state, { type: 'SELECT', index: a }, n);
      state = reduceGame(state, { type: 'SELECT', index: b }, n);
      state = reduceGame(state, { type: 'TRANSITION_DONE', token: state.transition.token }, n);
    }
    if (n < STAGES.length) state = reduceGame(state, { type: 'NEXT_STAGE' }, n);
  }
  assert.equal(state.phase, 'campaign-complete');
  const saved = writeCampaignResult(s, portrait, state);
  assert.deepEqual(saved.completed, entry(state.score, 9));
  assert.deepEqual(saved.unfinished, entry(0, 0));
  assert.equal(writeCampaignResult(s, portrait, state).writeStatus, 'unchanged');
});
