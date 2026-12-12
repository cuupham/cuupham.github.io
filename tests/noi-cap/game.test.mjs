import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildShuffle, createGame, findLink, findPair, formatClock, LAYOUTS, PAIR_POINTS,
  reduceGame, remainingMs, ROUND_MS, STAGES, writeCampaignResult,
} from '../../src/features/noi-cap/index.js';

const layoutId = 'compact-6x8';
const dispatch = (state, type, now = 0, fields) => reduceGame(state, { type, ...fields }, now);
const fresh = (layout = layoutId) => dispatch(createGame(), 'START', 0, { layoutId: layout, seed: 'phase-1' });
const click = (state, index, now = 0) => dispatch(state, 'SELECT', now, { index });
const match = (state, [a, b], now) => click(click(state, a, now), b, now);
const unlock = (state, now = 0) => dispatch(state, 'TRANSITION_DONE', now, { token: state.transition.token });

test('ready clock, invalid selection, cancellation, and hints are independent of scoring', () => {
  const ready = createGame();
  assert.equal(ready.phase, 'ready');
  assert.equal(ready.deadlineMs, null);
  assert.equal(formatClock(remainingMs(ready, 999_000)), '9:36');
  assert.strictEqual(dispatch(ready, 'TICK', 999_000), ready);
  const state = fresh();
  const [a, b] = state.witness[0];
  const wrong = state.board.findIndex((value, i) => i !== a && value !== state.board[a]);
  let next = click(click(state, a), wrong);
  assert.equal(next.phase, 'playing');
  assert.equal(next.selected, wrong);
  assert.equal(next.notice, 'invalid-pair');
  for (const key of ['score', 'hintsLeft', 'shufflesLeft', 'deadlineMs']) assert.equal(next[key], state[key]);
  next = click(next, wrong);
  assert.equal(next.selected, null);
  next = dispatch(click(next, a), 'CLEAR_SELECTION');
  assert.equal(next.selected, null);
  for (let i = 2; i >= 0; i--) {
    next = dispatch(next, 'HINT');
    assert.deepEqual(next.hint, [a, b]);
    assert(findLink(next.board, layoutId, ...next.hint));
    assert.equal(next.hintsLeft, i);
    assert.equal(next.selected, null);
  }
  next = dispatch(next, 'HINT');
  assert.equal(next.hintsLeft, 0);
  assert.equal(next.notice, 'hints-empty');
  assert.equal(next.score, 0);
  assert.equal(formatClock(1234), '0:02');
});

test('a hint survives the first hinted click, but clears after a match or different choice', () => {
  const state = fresh();
  const [a, b] = state.witness[0];
  const other = state.board.findIndex((kind, index) => index !== a && index !== b && kind !== state.board[a]);
  const hinted = dispatch(click(state, other), 'HINT');
  assert.equal(hinted.selected, null);
  assert.deepEqual(hinted.hint, [a, b]);
  const first = click(hinted, a);
  assert.deepEqual(first.hint, [a, b]);
  assert.equal(first.selected, a);
  assert.equal(first.notice, 'hint');
  assert.equal(click(first, a).selected, null);
  assert.deepEqual(click(first, a).hint, [a, b]);
  assert.equal(dispatch(first, 'CLEAR_SELECTION').hint, null);
  assert.equal(click(first, other).hint, null);
  const linked = click(first, b);
  assert.equal(linked.hint, null);
  assert.equal(linked.score, state.score + PAIR_POINTS);
  assert.equal(linked.hintsLeft, state.hintsLeft - 1);
  assert.equal(linked.deadlineMs, state.deadlineMs);
  assert.equal(linked.shufflesLeft, state.shufflesLeft);
});

test('deadline -1/0/+1, once-only bonus, effect lock, and freeze/resume order', () => {
  const board = Array(48).fill(null);
  board[0] = board[1] = 0;
  const state = { ...fresh(), board, witness: [[0, 1]], score: 31, deadlineMs: 10_000 };
  const early = match(state, [0, 1], 9_999);
  assert.equal(early.phase, 'stage-clear');
  assert.equal(early.score, 31 + PAIR_POINTS);
  assert.equal(early.stageBonus, 0);
  assert.equal(early.timeLeftMs, 1);
  assert.equal(early.stagesCleared, 1);
  assert.equal(early.shufflesLeft, 11);
  assert.strictEqual(dispatch(early, 'NEXT_STAGE', 10_010), early);
  assert.strictEqual(click(early, 0, 10_010), early);
  const later = unlock(early, 11_000);
  assert.equal(later.score, early.score);
  assert.strictEqual(dispatch(later, 'TRANSITION_DONE', 12_000, { token: early.transition.token }), later);
  const rounded = match(state, [0, 1], 8_766);
  assert.equal(rounded.stageBonus, 1);
  assert.equal(rounded.score, 42);
  assert.equal(formatClock(remainingMs(rounded, 12_000)), '0:02');
  for (const time of [10_000, 10_001]) {
    assert.equal(click(click(state, 0, 9_999), 1, time).phase, 'lost-timeout');
    for (const reason of ['manual', 'guide', 'hidden']) {
      assert.equal(dispatch(state, 'PAUSE', time, { reason }).phase, 'lost-timeout');
    }
    assert.equal(click(click(state, 0, 9_999), 1, time).score, 31);
  }
  const pause = dispatch(state, 'PAUSE', 8_766, { reason: 'hidden' });
  assert.equal(pause.pauseReason, 'hidden');
  assert.equal(remainingMs(pause, 20_000), 1234);
  const again = dispatch(pause, 'RESUME', 25_000);
  assert.equal(again.deadlineMs, 26_234);
  assert.strictEqual(dispatch(again, 'TICK', 26_233), again);
  assert.equal(dispatch(again, 'TICK', 26_234).phase, 'lost-timeout');

  const active = fresh();
  const move = match(active, active.witness[0], ROUND_MS - 1);
  assert.equal(move.score, PAIR_POINTS);
  const blockedPair = move.witness[0];
  assert.strictEqual(click(move, blockedPair[0], ROUND_MS - 1), move);
  const expired = dispatch(move, 'TICK', ROUND_MS);
  assert.equal(expired.phase, 'lost-timeout');
  assert.equal(expired.score, PAIR_POINTS);
  assert.equal(expired.transition, null);
  assert.strictEqual(dispatch(expired, 'TRANSITION_DONE', ROUND_MS + 10, { token: move.transition.token }), expired);
});

test('all three full campaigns complete through real actions, and the ninth bonus counts exactly once', () => {
  for (const id of Object.keys(LAYOUTS)) {
    let state = fresh(id);
    let now = 1;
    let score = 0;
    for (const { index } of STAGES) {
      assert.equal(state.phase, 'playing');
      const witness = state.witness.slice();
      for (const pair of witness) {
        assert(findLink(state.board, id, ...pair));
        state = match(state, pair, now);
        score += PAIR_POINTS;
        assert(state.transition);
        state = unlock(state, now);
      }
      score += 575;
      assert.equal(state.score, score);
      assert.equal(state.stagesCleared, index);
      if (index < STAGES.length) {
        assert.equal(state.phase, 'stage-clear');
        assert.equal(state.shufflesLeft, 10 + index);
        now += 1000;
        state = dispatch(state, 'NEXT_STAGE', now);
        now += 1;
      }
    }
    assert.equal(state.phase, 'campaign-complete');
    assert.equal(state.stageIndex, 9);
    assert.equal(state.shufflesLeft, 18);
    assert.equal(state.score, LAYOUTS[id].maxScore - 9);
    assert.strictEqual(dispatch(state, 'NEXT_STAGE', now), state);
    state = dispatch(state, 'REPLAY', now);
    assert.equal(state.phase, 'ready');
    assert.equal(state.score, 0);
    assert.equal(state.deadlineMs, null);
  }
});

test('stale animation and reshuffle responses have no effect after reset or pause', () => {
  const old = fresh();
  const matchResult = match(old, old.witness[0], 1);
  const restarted = dispatch(dispatch(matchResult, 'REPLAY', 2), 'START', 3, { seed: 'second', layoutId });
  assert.strictEqual(dispatch(restarted, 'TRANSITION_DONE', ROUND_MS + 3, { token: matchResult.transition.token }), restarted);
  const pending = dispatch(restarted, 'SHUFFLE_REQUEST', 6);
  const { token } = pending.shuffleRequest;
  const result = buildShuffle(pending.shuffleRequest);
  assert(result);
  const paused = dispatch(pending, 'PAUSE', 50, { reason: 'guide' });
  const resumed = dispatch(paused, 'RESUME', 100);
  assert.strictEqual(dispatch(resumed, 'SHUFFLE_COMMIT', 101, { token, result }), resumed);
  assert.equal(resumed.shufflesLeft, 10);
});

test('only a timely changed and verified shuffle with correct multiset costs one', () => {
  const state = fresh();
  const pending = dispatch(state, 'SHUFFLE_REQUEST', 50);
  const { token } = pending.shuffleRequest;
  const result = buildShuffle(pending.shuffleRequest);
  assert(result);

  const after = dispatch(pending, 'SHUFFLE_COMMIT', 100, { token, result });
  assert.deepEqual(after.board, result.board);
  assert.notDeepEqual(after.board, state.board);
  assert.equal(after.shufflesLeft, state.shufflesLeft - 1);
  assert.equal(after.deadlineMs, state.deadlineMs);
  assert.equal(after.score, state.score);
  assert.equal(after.stageIndex, state.stageIndex);
  assert.strictEqual(dispatch(after, 'SHUFFLE_COMMIT', 100, { token, result }), after);

  const bad = result.board.slice();
  bad[result.witness[0][0]] = null;
  for (const corrupt of [null, { ...result, board: bad }, { ...result, board: state.board }, { ...result, witness: [] }]) {
    const rejected = dispatch(pending, 'SHUFFLE_COMMIT', 100, { token, result: corrupt });
    assert.equal(rejected.notice, 'shuffle-failed');
    assert.equal(rejected.shufflesLeft, 10);
    assert.deepEqual(rejected.board, state.board);
  }
  const canceled = dispatch(pending, 'SHUFFLE_CANCEL', 100, { token });
  assert.equal(canceled.shufflesLeft, 10);
  assert.strictEqual(dispatch(canceled, 'SHUFFLE_COMMIT', 120, { token, result }), canceled);
  const expired = dispatch(pending, 'SHUFFLE_COMMIT', ROUND_MS, { token, result });
  assert.equal(expired.phase, 'lost-timeout');
  assert.equal(expired.shufflesLeft, 10);
  assert.deepEqual(expired.board, state.board);
});

test('no legal pair freezes a parity-valid board; recovery does not silently restart the timer', () => {
  const board = [22,6,23,17,2,18,8,20,1,21,6,7,null,10,23,18,16,0,17,20,13,3,21,0,
    null,11,14,7,12,8,13,14,16,5,4,12,5,2,15,3,11,9,15,4,22,1,9,10];
  const base = { ...fresh(), board, witness: [] };
  const reached = match(base, [17, 23], 1234);
  assert.equal(reached.phase, 'stuck');
  assert.equal(findPair(reached.board, layoutId), null);
  assert.equal(reached.score, 10);
  assert.equal(reached.shufflesLeft, 10);
  assert.equal(remainingMs(reached, 900_000), ROUND_MS - 1234);
  const stuck = unlock(reached, 1300);
  assert.strictEqual(dispatch(stuck, 'RESUME', 1500), stuck);
  const pending = dispatch(stuck, 'SHUFFLE_REQUEST', 2000);
  const result = buildShuffle(pending.shuffleRequest);
  assert(result);
  const pause = dispatch(pending, 'SHUFFLE_COMMIT', 800_000, { token: pending.shuffleRequest.token, result });
  assert.equal(pause.phase, 'paused');
  assert.equal(pause.pauseReason, 'shuffle');
  assert.equal(pause.shufflesLeft, 9);
  assert.equal(remainingMs(pause, 999_000), ROUND_MS - 1234);
  assert.equal(dispatch(pause, 'RESUME', 999_000).deadlineMs, 999_000 + ROUND_MS - 1234);
  const noMoves = match({ ...base, shufflesLeft: 0 }, [17, 23], 1234);
  assert.equal(noMoves.phase, 'lost-stuck');
  assert.equal(noMoves.score, 10);
  assert.equal(noMoves.notice, 'no-moves');
  const abandoned = dispatch(stuck, 'END_RUN', 1300);
  assert.equal(abandoned.phase, 'lost-stuck'); // Presentation and accounting, not a rules change.
  assert.equal(abandoned.notice, 'abandoned');
  assert.equal(abandoned.shufflesLeft, 10);
  assert.equal(abandoned.score, noMoves.score);
  assert.equal(abandoned.timeLeftMs, noMoves.timeLeftMs);
  const storage = {
    value: null,
    getItem() { return this.value; },
    setItem(_key, value) { this.value = value; },
  };
  function storeTerminal(result) {
    return writeCampaignResult(storage, layoutId, { ...result, abandoned: result.notice === 'abandoned' });
  }
  assert.equal(storeTerminal(abandoned).writeStatus, 'ignored');
  assert.equal(storage.value, null);
  assert.equal(storeTerminal(noMoves).writeStatus, 'saved');
  assert.equal(storeTerminal(abandoned).writeStatus, 'ignored');
  assert.deepEqual(JSON.parse(storage.value).unfinished, { score: 10, stagesCleared: 0 });
  const stillPlayable = { ...fresh(), shufflesLeft: 0 };
  assert.equal(match(stillPlayable, stillPlayable.witness[0], 10).phase, 'playing');
});
