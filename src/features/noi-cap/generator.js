import { shuffle } from '../shared/shuffle.js';
import {
  GENERATOR_VERSION, RULESET_VERSION, TILE_TYPE_COUNT, getLayout, getStage, isBoard,
} from './rules.js';
import { gravityPlan, verifyWitness } from './board.js';

export function seedHash(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return hash >>> 0;
}

function randomFrom(seed) {
  let value = seedHash(seed);
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let n = Math.imul(value ^ (value >>> 15), value | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeSeed(seed) {
  if ((typeof seed === 'string' && seed.length > 0 && seed.length <= 128) || Number.isSafeInteger(seed)) {
    return String(seed);
  }
  throw new TypeError('A finite integer or nonempty seed (up to 128 characters) is required');
}

function certificate(layoutId, stageIndex, seed, board, witness) {
  const digest = seedHash(JSON.stringify([
    RULESET_VERSION, GENERATOR_VERSION, layoutId, stageIndex, seed, board, witness,
  ])).toString(16).padStart(8, '0');
  return { rulesetVersion: RULESET_VERSION, generatorVersion: GENERATOR_VERSION, layoutId, stageIndex,
    seed, board, witness, digest };
}

export function countTiles(board) {
  const counts = Array(TILE_TYPE_COUNT).fill(0);
  for (const tile of board) if (tile !== null) counts[tile]++;
  return counts;
}

export function sameTiles(a, b) {
  const counts = countTiles(a);
  return countTiles(b).every((count, type) => count === counts[type]);
}

const range = (start, end) => Array.from({ length: end - start }, (_, i) => start + i);

// A band runs across the gravity axis. Within each independent gravity
// segment, fill bands from the packed edge and clear from the exposed edge.
// Removing from that edge cannot move any uncleared band. A band may hold
// nested pairs such as A B C C B A, with the inner pairs certified first.
function construct(layoutId, stageIndex, pairs, random, nested) {
  const { cols, rows } = getLayout(layoutId);
  const { vertical, segments } = gravityPlan(layoutId, getStage(stageIndex).gravityId);
  const cross = vertical ? cols : rows;
  const pairedCross = cross - cross % 2;
  const bands = [];
  const extra = [];
  for (const { start, end, towardEnd } of segments) {
    let positions = range(start, end);
    if (towardEnd === false) positions = positions.reverse();
    for (const pos of positions) {
      const cells = range(0, pairedCross).map(line => vertical ? pos * cols + line : line * cols + pos);
      bands.push({ cells, pairs: [] });
    }
    // Horizontal gravity on 16×9 leaves an unpaired last row. These pairs
    // pack independently along that row and do not straddle split segments.
    if (pairedCross !== cross) {
      const evenEnd = end - (end - start) % 2;
      const cells = range(start, evenEnd).map(pos => pairedCross * cols + pos);
      if (towardEnd === false) cells.reverse();
      extra.push({ cells, pairs: [] });
    }
  }

  // Prefer paired bands; use the independent odd row only for remaining pairs.
  const pool = shuffle(pairs.slice(), random);
  for (const band of [...bands].reverse().concat(extra)) {
    const count = Math.min(Math.floor(band.cells.length / 2), pool.length);
    for (let i = 0; i < count; i++) band.pairs.push(pool.pop());
  }
  if (pool.length) return null;

  const board = Array(cols * rows).fill(null);
  const witness = [];
  const splitChance = stageIndex <= 3 ? .19 : stageIndex <= 6 ? .11 : .045;

  function neighbors(index) {
    const col = index % cols;
    return [index - cols, col < cols - 1 ? index + 1 : -1,
      index + cols, col > 0 ? index - 1 : -1];
  }

  function placeBand(cells, pairs, start, trackCompaction = false) {
    let used = range(start, start + pairs.length * 2);
    function takeType(a, b) {
      // Keep comparable silhouettes across the grid without creating an
      // avoidable trivial match between different certified pairs.
      const borders = [...neighbors(a), ...neighbors(b)].filter(index => index !== a && index !== b);
      let best = 0;
      let penalty = Infinity;
      for (let i = 0; i < pairs.length; i++) {
        const count = borders.filter(index => board[index] === pairs[i]).length;
        if (count < penalty) {
          best = i;
          penalty = count;
          if (penalty === 0) break;
        }
      }
      return pairs.splice(best, 1)[0];
    }

    function fill(left, count) {
      if (!count) return;
      const split = nested && count > 1 && random() < splitChance;
      const depth = !nested ? 1 : split ? count - 1 - Math.floor(random() * Math.min(3, count - 1)) : count;
      const right = left + depth * 2 - 1;
      const a = cells[left];
      const b = cells[right];
      board[a] = board[b] = takeType(a, b);
      fill(left + 1, depth - 1);
      if (trackCompaction) {
        const offset = cells.length - used.length;
        witness.push([cells[offset + used.indexOf(left)], cells[offset + used.indexOf(right)]]);
        used = used.filter(slot => slot !== left && slot !== right);
      } else {
        witness.push([a, b]);
      }
      fill(right + 1, count - depth);
    }
    fill(start, pairs.length);
  }

  for (const { cells, pairs: types } of bands) {
    // Even offsets keep the adjacent fallback's paired lines aligned.
    const free = cells.length - types.length * 2;
    const start = 2 * Math.floor(random() * (free / 2 + 1));
    placeBand(cells, types, start);
  }

  for (const { cells, pairs: types } of extra) {
    // After matching in the odd row, remaining cells compact toward this
    // strip's end. Track identities, not the now-stale original coordinates.
    placeBand(cells, types, cells.length - types.length * 2, true);
  }
  return { board, witness };
}

function makeVerified(layoutId, stageIndex, seed, pairTypes, before = null) {
  // Fixed constructive budget: at most two nested boards and the verified
  // adjacent-pair fallback; no search failures can trigger unbounded retries.
  for (let candidate = 0; candidate < 3; candidate++) {
    const random = randomFrom(JSON.stringify([GENERATOR_VERSION, layoutId, stageIndex, seed, candidate]));
    const result = construct(layoutId, stageIndex, pairTypes, random, candidate !== 2);
    if (!result || (before && result.board.every((tile, i) => tile === before[i]))) continue;
    if (verifyWitness(layoutId, stageIndex, result.board, result.witness)) {
      return { ...certificate(layoutId, stageIndex, seed, result.board, result.witness),
        method: candidate === 2 ? 'adjacent-fallback' : 'nested-bands' };
    }
  }
  return null;
}

export function generateBoard(layoutId, stageIndex, value) {
  const { cols, rows } = getLayout(layoutId);
  getStage(stageIndex);
  const seed = normalizeSeed(value);
  const types = shuffle(Array.from({ length: TILE_TYPE_COUNT }, (_, i) => i),
    randomFrom(JSON.stringify([GENERATOR_VERSION, 'types', layoutId, stageIndex, seed])));
  const pairTypes = Array.from({ length: cols * rows / 2 }, (_, i) => types[i % types.length]);
  const verified = makeVerified(layoutId, stageIndex, seed, pairTypes);
  if (!verified) throw new Error('No verified starting board');
  return verified;
}

export function buildShuffle({ layoutId, stageIndex, board, seed: value }) {
  if (!isBoard(board, layoutId)) return null;
  getStage(stageIndex);
  const counts = countTiles(board);
  if (counts.some(count => count % 2) || counts.every(count => count === 0)) return null;
  const pairTypes = counts.flatMap((count, type) => Array(count / 2).fill(type));
  return makeVerified(layoutId, stageIndex, normalizeSeed(value), pairTypes, board);
}

// Test/recovery entry for the adjacent construction alone, independent of
// whether a nested candidate succeeded. Useful for exhaustive pair counts.
export function adjacentFallback(layoutId, stageIndex, board, seedValue) {
  if (!isBoard(board, layoutId)) return null;
  const counts = countTiles(board);
  if (counts.some(count => count % 2)) return null;
  const seed = normalizeSeed(seedValue);
  const values = counts.flatMap((count, type) => Array(count / 2).fill(type));
  const result = construct(layoutId, stageIndex, values, randomFrom(seed), false);
  if (!result || !verifyWitness(layoutId, stageIndex, result.board, result.witness)) return null;
  return certificate(layoutId, stageIndex, seed, result.board, result.witness);
}
