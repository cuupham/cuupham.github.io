import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyGravity, findLink, generateBoard, LAYOUTS, removePair, STAGES, verifyWitness,
} from '../../src/features/noi-cap/index.js';

const compact = 'compact-6x8';
const full = 'full-16x9';
const grid = (layoutId, fill = null) => Array(LAYOUTS[layoutId].cols * LAYOUTS[layoutId].rows).fill(fill);

function boardFixture(layoutId, from, to, { filled = false, holes = [] } = {}) {
  const board = grid(layoutId, filled ? 2 : null);
  board[from] = board[to] = 1;
  for (const index of holes) board[index] = null;
  return board;
}

test('normal paths, one/two turns, blocked/unequal/same tile and exact sentinel ring', () => {
  const route = (...p) => p.map(([x, y]) => ({ x, y }));
  assert.deepEqual(findLink(boardFixture(compact, 6, 9), compact, 6, 9), route([0, 1], [3, 1]));
  assert.deepEqual(findLink(boardFixture(compact, 7, 15), compact, 7, 15), route([1, 1], [3, 1], [3, 2]));
  assert.deepEqual(findLink(boardFixture(compact, 0, 2, { filled: true }), compact, 0, 2),
    route([0, 0], [0, -1], [2, -1], [2, 0]));
  assert.deepEqual(findLink(boardFixture(compact, 19, 21, { filled: true, holes: [13, 14, 15] }), compact, 19, 21),
    route([1, 3], [1, 2], [3, 2], [3, 3]));
  // The only corridor is east → south → east → south (three turns).
  const three = boardFixture(compact, 7, 28, { filled: true, holes: [8, 9, 15, 21, 22] });
  assert.equal(findLink(three, compact, 7, 28), null);
  assert.equal(findLink(three, compact, 7, 8), null);
  assert.equal(findLink(three, compact, 7, 7), null);
  assert.equal(findLink(three, compact, -1, 28), null);
  assert.equal(findLink(boardFixture(compact, 0, 47, { filled: true }), compact, 0, 47), null);

  // Equivalent length bridge rows: prefer up before down under V1.
  const both = boardFixture(compact, 19, 21, { filled: true, holes: [13, 14, 15, 25, 26, 27] });
  assert.deepEqual(findLink(both, compact, 19, 21), route([1, 3], [1, 2], [3, 2], [3, 3]));
  const near = boardFixture(compact, 19, 21, { filled: true, holes: [7, 8, 9, 13, 15, 25, 26, 27] });
  assert.deepEqual(findLink(near, compact, 19, 21), route([1, 3], [1, 4], [3, 4], [3, 3]));
});

// Independent step-by-step graph search. It neither enumerates bridge
// rows/columns nor calls production gravity, routing or witness functions.
function oracle(board, cols, rows, a, b) {
  if (a === b || board[a] === null || board[a] !== board[b]) return false;
  const queue = [[a % cols, Math.floor(a / cols), -1, 0]];
  const targetX = b % cols;
  const targetY = Math.floor(b / cols);
  const seen = new Set();
  const offsets = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y, d, bends] = queue[i];
    for (let j = 0; j < offsets.length; j++) {
      if (d !== -1 && (j + 2) % 4 === d) continue;
      const n = bends + Number(d !== -1 && d !== j);
      if (n > 2) continue;
      const col = x + offsets[j][0];
      const row = y + offsets[j][1];
      if (col < -1 || row < -1 || col > cols || row > rows) continue;
      if (col === targetX && row === targetY) return true;
      if (col >= 0 && row >= 0 && col < cols && row < rows && board[row * cols + col] !== null) continue;
      const key = (((row + 1) * (cols + 2) + col + 1) * 4 + j) * 3 + n;
      if (!seen.has(key)) {
        seen.add(key);
        queue.push([col, row, j, n]);
      }
    }
  }
  return false;
}

function checkRenderedPath(board, cols, rows, from, to, path) {
  assert(path.length >= 2 && path.length <= 4);
  const traversed = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    assert.notEqual(a.x === b.x, a.y === b.y);
    const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
    for (let x = a.x, y = a.y; x !== b.x || y !== b.y; x += dx, y += dy) traversed.push([x, y]);
  }
  traversed.push([path.at(-1).x, path.at(-1).y]);
  assert.deepEqual(traversed[0], [from % cols, Math.floor(from / cols)]);
  assert.deepEqual(traversed.at(-1), [to % cols, Math.floor(to / cols)]);
  for (const [x, y] of traversed.slice(1, -1)) {
    assert(x >= -1 && x <= cols && y >= -1 && y <= rows);
    if (x >= 0 && x < cols && y >= 0 && y < rows) assert.equal(board[y * cols + x], null);
  }
}

test('independent routing oracle has no false accept/reject in 3,456 seeded probes', () => {
  let seed = 57281;
  function int(limit) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * limit);
  }

  for (const { id, cols, rows } of Object.values(LAYOUTS)) {
    const size = cols * rows;
    for (let i = 0; i < 1152; i++) {
      const board = Array.from({ length: size }, () => int(16) < i % 16 ? null : int(5));
      const a = int(size), b = int(size);
      board[a] = board[b] = 5;
      const route = findLink(board, id, a, b);
      assert.equal(Boolean(route), oracle(board, cols, rows, a, b), JSON.stringify({ id, i, a, b, board }));
      if (route) checkRenderedPath(board, cols, rows, a, b, route);
    }
  }
});

test('all nine gravity rules preserve order, empties and the odd fixed middle', () => {
  const column = [0, null, 1, null, 2, null, 3, null, 4];
  const b = grid(full);
  column.forEach((tile, y) => { b[y * 16 + 6] = tile; });
  const scan = id => applyGravity(b, full, id).filter((_, k) => k % 16 === 6);
  assert.deepEqual(scan('fixed'), column);
  assert.deepEqual(scan('down'), [null, null, null, null, 0, 1, 2, 3, 4]);
  assert.deepEqual(scan('up'), [0, 1, 2, 3, 4, null, null, null, null]);
  assert.deepEqual(scan('vertical-out'), [0, 1, null, null, 2, null, null, 3, 4]);
  assert.deepEqual(scan('vertical-in'), [null, null, 0, 1, 2, 3, 4, null, null]);

  const wide = grid(full);
  [0, null, 1, null, 2, null, 3, null, 4, null, 5, null, 6, null, 7, null]
    .forEach((tile, x) => { wide[64 + x] = tile; });
  const row = rule => applyGravity(wide, full, rule).slice(64, 80);
  assert.deepEqual(row('left'), [0, 1, 2, 3, 4, 5, 6, 7, ...Array(8).fill(null)]);
  assert.deepEqual(row('right'), [...Array(8).fill(null), 0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(row('horizontal-out'), [0, 1, 2, 3, null, null, null, null, null, null, null, null, 4, 5, 6, 7]);
  assert.deepEqual(row('horizontal-in'), [null, null, null, null, 0, 1, 2, 3, 4, 5, 6, 7, null, null, null, null]);

  const short = grid(compact);
  [0, null, 1, null, 2, null].forEach((tile, i) => { short[i] = tile; });
  assert.deepEqual(applyGravity(short, compact, 'horizontal-in').slice(0, 6), [null, 0, 1, 2, null, null]);
  assert.deepEqual(b.filter((_, i) => i % 16 === 6), column, 'gravity must not mutate its input');
});

test('certificate replays across all rule/layout IDs and rejects a corrupted witness', () => {
  for (const layout of Object.values(LAYOUTS)) {
    for (const stage of STAGES) {
      const result = generateBoard(layout.id, stage.index, 'ci-first');
      assert.equal(result.board.length, layout.cols * layout.rows);
      assert.equal(result.witness.length, result.board.length / 2);
      assert(verifyWitness(layout.id, stage.index, result.board, result.witness));
      assert.deepEqual(generateBoard(layout.id, stage.index, 'ci-first'), result);
      const [first, ...rest] = result.witness;
      assert(!verifyWitness(layout.id, stage.index, result.board, [[first[0], first[0]], ...rest]));
      assert.equal(removePair(result.board, layout.id, stage.index, first).filter(x => x === null).length, 2);
    }
  }
});
