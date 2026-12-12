import { findLink, findPair, removePair, verifyWitness } from './board.js';
import { generateBoard, normalizeSeed, sameTiles, seedHash } from './generator.js?v=d330adddd48d';
import {
  INITIAL_HINTS, INITIAL_SHUFFLES, LAYOUTS, PAIR_POINTS, ROUND_MS, STAGES, isBoard, isBoardIndex,
} from './rules.js';

export function createGame({ layoutId = 'full-16x9' } = {}) {
  return {
    phase: 'ready',
    layoutId: Object.hasOwn(LAYOUTS, layoutId) ? layoutId : 'full-16x9',
    stageIndex: 1,
    runId: 0,
    revision: 0,
    seed: null,
    board: [],
    witness: [],
    deadlineMs: null,
    timeLeftMs: ROUND_MS,
    score: 0,
    stagesCleared: 0,
    hintsLeft: INITIAL_HINTS,
    shufflesLeft: INITIAL_SHUFFLES,
    selected: null,
    hint: null,
    transition: null,
    shuffleRequest: null,
    notice: null,
    pauseReason: null,
    stageBonus: null,
  };
}

export function remainingMs(state, nowMs) {
  return state.deadlineMs === null ? state.timeLeftMs
    : Math.max(0, Math.min(ROUND_MS, state.deadlineMs - nowMs));
}

export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function tokenFor(state, revision) {
  return { runId: state.runId, stageId: state.stageIndex, revision, transitionId: revision };
}

function equalToken(a, b) {
  return Boolean(a && b && a.runId === b.runId && a.stageId === b.stageId && a.revision === b.revision &&
    a.transitionId === b.transitionId);
}

function checkedToken(state, action) {
  if (action.type === 'TRANSITION_DONE') return equalToken(state.transition?.token, action.token);
  if (action.type === 'SHUFFLE_COMMIT' || action.type === 'SHUFFLE_CANCEL') {
    return equalToken(state.shuffleRequest?.token, action.token) && action.token.revision === state.revision;
  }
  return true;
}

function enterStage(state, stageIndex, nowMs) {
  const { board, witness } = generateBoard(state.layoutId, stageIndex, state.seed);
  return {
    ...state, phase: 'playing', stageIndex, board, witness,
    revision: state.revision + 1, deadlineMs: nowMs + ROUND_MS, timeLeftMs: ROUND_MS,
    selected: null, hint: null, transition: null, shuffleRequest: null,
    notice: null, pauseReason: null, stageBonus: null,
  };
}

function reset(state, notice = null) {
  return { ...createGame({ layoutId: state.layoutId }), runId: state.runId,
    revision: state.revision + 1, notice };
}

function finish(state, phase, notice, timeLeftMs = 0) {
  return { ...state, phase, timeLeftMs, notice, revision: state.revision + 1,
    deadlineMs: null, selected: null, hint: null, transition: null, shuffleRequest: null, pauseReason: null };
}

function matched(state, index, path, nowMs) {
  const pair = [state.selected, index];
  const [expected] = state.witness;
  const followsWitness = expected && expected.includes(pair[0]) && expected.includes(pair[1]);
  const witness = followsWitness ? state.witness.slice(1) : [];
  const board = removePair(state.board, state.layoutId, state.stageIndex, pair);
  const revision = state.revision + 1;
  const transition = { token: tokenFor(state, revision), matched: pair, path, beforeBoard: state.board };
  const next = {
    ...state, board, witness, revision, selected: null, hint: null, transition,
    score: state.score + PAIR_POINTS, notice: null,
  };

  if (board.every(tile => tile === null)) {
    const timeLeftMs = remainingMs(state, nowMs);
    const stageBonus = Math.floor(timeLeftMs / 1000);
    const phase = state.stageIndex === STAGES.length ? 'campaign-complete' : 'stage-clear';
    return { ...next, phase, notice: phase, timeLeftMs, deadlineMs: null,
      score: next.score + stageBonus, stagesCleared: state.stageIndex, stageBonus,
      shufflesLeft: state.shufflesLeft + Number(phase === 'stage-clear') };
  }

  // A certified nonempty suffix proves at least one move without scanning.
  if (witness.length || findPair(board, state.layoutId)) return next;
  if (!state.shufflesLeft) {
    return { ...finish(next, 'lost-stuck', 'no-moves', remainingMs(state, nowMs)), transition };
  }
  return { ...next, phase: 'stuck', notice: 'stuck',
    deadlineMs: null, timeLeftMs: remainingMs(state, nowMs) };
}

function select(state, index, nowMs) {
  if (!isBoardIndex(index, state.board) || state.board[index] === null) return state;
  const hint = state.hint?.includes(index) ? state.hint : null;
  const notice = hint ? 'hint' : null;
  if (state.selected === index) return { ...state, selected: null, hint, notice };
  if (state.selected === null) return { ...state, selected: index, hint, notice };
  const path = findLink(state.board, state.layoutId, state.selected, index);
  return path ? matched(state, index, path, nowMs) : { ...state, selected: index, hint: null, notice: 'invalid-pair' };
}

function requestShuffle(state) {
  if (!state.shufflesLeft) return { ...state, notice: 'shuffle-empty' };
  if (state.shuffleRequest || state.transition) return state;
  const revision = state.revision + 1;
  const token = tokenFor(state, revision);
  const seed = seedHash(JSON.stringify([state.seed, state.layoutId, state.stageIndex, revision]));
  const shuffleRequest = {
    token, seed, layoutId: state.layoutId, stageIndex: state.stageIndex, board: state.board.slice(),
  };
  return { ...state, revision, shuffleRequest, notice: 'shuffling' };
}

function applyShuffle(state, result) {
  const changed = { ...state, revision: state.revision + 1, shuffleRequest: null };
  if (!result || !isBoard(result.board, state.layoutId) ||
      !sameTiles(state.board, result.board) || result.board.every((tile, index) => tile === state.board[index]) ||
      !verifyWitness(state.layoutId, state.stageIndex, result.board, result.witness)) {
    return { ...changed, notice: 'shuffle-failed' };
  }

  const recovering = state.phase === 'stuck';
  return { ...changed, board: result.board.slice(), witness: result.witness.map(pair => pair.slice()),
    shufflesLeft: state.shufflesLeft - 1, selected: null, hint: null,
    phase: recovering ? 'paused' : 'playing', pauseReason: recovering ? 'shuffle' : null, notice: 'shuffled' };
}

export function reduceGame(state, action, nowMs) {
  if (!Number.isFinite(nowMs) || nowMs < 0) throw new TypeError('Pass a finite monotonic time in milliseconds');
  if (!action || !checkedToken(state, action)) return state;

  // Time is decided on reception, not by a deferred effect or UI event time.
  if (state.phase === 'playing' && nowMs >= state.deadlineMs) {
    return finish(state, 'lost-timeout', 'timeout');
  }

  if (action.type === 'REPLAY') return reset(state);
  if (action.type === 'END_RUN') {
    return state.phase === 'stuck'
      ? finish(state, 'lost-stuck', 'abandoned', state.timeLeftMs) : reset(state, 'abandoned');
  }
  if (action.type === 'TRANSITION_DONE') return { ...state, transition: null };

  if (state.phase === 'ready' && action.type === 'START') {
    const layoutId = action.layoutId ?? state.layoutId;
    if (!Object.hasOwn(LAYOUTS, layoutId)) return state;
    const seed = normalizeSeed(action.seed);
    return enterStage({ ...state, layoutId, runId: state.runId + 1, seed }, 1, nowMs);
  }
  if (state.phase === 'stage-clear' && action.type === 'NEXT_STAGE' && !state.transition) {
    return enterStage(state, state.stageIndex + 1, nowMs);
  }
  if (state.phase === 'paused' && action.type === 'RESUME' && !state.transition) {
    return { ...state, phase: 'playing', deadlineMs: nowMs + state.timeLeftMs, pauseReason: null, notice: null };
  }

  if (state.phase !== 'playing' && state.phase !== 'stuck') return state;
  if (state.phase === 'playing' && action.type === 'PAUSE') {
    const pauseReason = ['manual', 'guide', 'hidden'].includes(action.reason) ? action.reason : 'manual';
    return { ...state, phase: 'paused', pauseReason, timeLeftMs: remainingMs(state, nowMs),
      deadlineMs: null, shuffleRequest: null, revision: state.revision + 1, notice: 'paused' };
  }
  if (action.type === 'SHUFFLE_REQUEST') return requestShuffle(state);
  if (action.type === 'SHUFFLE_CANCEL') {
    return { ...state, shuffleRequest: null, revision: state.revision + 1, notice: 'shuffle-cancelled' };
  }
  if (action.type === 'SHUFFLE_COMMIT') return applyShuffle(state, action.result);

  if (state.phase !== 'playing' || state.transition || state.shuffleRequest) return state;
  switch (action.type) {
    case 'SELECT': return select(state, action.index, nowMs);
    case 'CLEAR_SELECTION': return { ...state, selected: null, hint: null, notice: null };
    case 'HINT': {
      if (!state.hintsLeft) return { ...state, notice: 'hints-empty' };
      const pair = state.witness[0] ?? findPair(state.board, state.layoutId);
      if (!pair) return state;
      return { ...state, hintsLeft: state.hintsLeft - 1, hint: pair.slice(),
        selected: pair.includes(state.selected) ? state.selected : null, notice: 'hint' };
    }
    default: return state;
  }
}
