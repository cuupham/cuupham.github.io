// Explicit offline release gate. The quick npm/CI suite is *.test.mjs only.
// Usage: node tests/noi-cap/corpus.mjs
import assert from 'node:assert/strict';
import {
  adjacentFallback, buildShuffle, GENERATOR_VERSION, generateBoard, LAYOUTS, STAGES, TILE_TYPE_COUNT,
  verifyWitness,
} from '../../src/features/noi-cap/index.js';

const seedCount = 1000;
const elapsed = [];
let total = 0;
let fallbackCases = 0;
let shuffleCases = 0;
const stats = [];
const start = performance.now();

function counts(board) {
  const histogram = Array(TILE_TYPE_COUNT).fill(0);
  for (const value of board) if (value !== null) histogram[value]++;
  return histogram;
}

for (const { id, cols, rows } of Object.values(LAYOUTS)) {
  const size = cols * rows;
  for (const { index, gravityId } of STAGES) {
    let fallbackBoards = 0;
    const distinctBoards = new Set();
    const times = [];
    for (let i = 0; i < seedCount; i++) {
      const now = performance.now();
      const result = generateBoard(id, index, `release-${i}`);
      const took = performance.now() - now;
      times.push(took);
      elapsed.push(took);
      assert(result.board.every(value => value !== null));
      assert(verifyWitness(id, index, result.board, result.witness), `${id}/${index}/${i}`);
      assert.equal(result.witness.length, size / 2);
      distinctBoards.add(result.board.join(','));
      fallbackBoards += Number(result.method === 'adjacent-fallback');
      total++;
    }
    assert(distinctBoards.size >= 995, `${id}/${index}: too many duplicate initial boards`);

    for (let pairCount = 0; pairCount <= size / 2; pairCount++) {
      // Even per-type counts, arbitrary existing gaps distributed around the board.
      const board = Array(size).fill(null);
      for (let i = 0; i < pairCount * 2; i++) {
        board[(i % 2 ? size - 1 - Math.floor(i / 2) : Math.floor(i / 2))] =
          Math.floor(i / 2) % TILE_TYPE_COUNT;
      }
      const fallback = adjacentFallback(id, index, board, `fallback-${index}-${pairCount}`);
      assert(fallback, `${id}/${index}/${pairCount}: constructive fallback`);
      assert.equal(fallback.witness.length, pairCount);
      assert.deepEqual(counts(fallback.board), counts(board));
      assert(verifyWitness(id, index, fallback.board, fallback.witness));
      fallbackCases++;
      const shuffled = buildShuffle({ layoutId: id, stageIndex: index, board, seed: `shuffle-${index}-${pairCount}` });
      if (pairCount === 0) { assert.equal(shuffled, null); continue; }
      assert(shuffled, `${id}/${index}/${pairCount}: timely reshuffle`);
      assert.notDeepEqual(shuffled.board, board);
      assert.deepEqual(counts(shuffled.board), counts(board));
      assert(verifyWitness(id, index, shuffled.board, shuffled.witness));
      shuffleCases++;
    }
    times.sort((a, b) => a - b);
    stats.push({ id, stage: index, gravityId, seeds: seedCount, distinctBoards: distinctBoards.size,
      fallbackBoards, p95Ms: times[Math.floor(times.length * .95)], maxMs: times.at(-1) });
  }
}

elapsed.sort((a, b) => a - b);
console.log(JSON.stringify({
  generator: GENERATOR_VERSION, seedRange: 'release-0 through release-999',
  boardCertificates: total, fallbackCases, shuffleCases, p95Ms: elapsed[Math.floor(total * .95)],
  maxMs: elapsed.at(-1), totalMs: performance.now() - start, stats,
}, null, 2));
