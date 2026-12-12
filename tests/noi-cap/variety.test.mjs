import assert from 'node:assert/strict';
import test from 'node:test';
import { LAYOUTS, generateBoard, verifyWitness } from '../../src/features/noi-cap/index.js';

function openingShape(board) {
  const symbols = new Map();
  return board.map(tile => {
    if (!symbols.has(tile)) symbols.set(tile, symbols.size);
    return symbols.get(tile);
  }).join(',');
}

test('the full opening avoids a whole-board mirror without flooding the board with adjacent pairs', () => {
  const id = 'full-16x9';
  const { cols, rows } = LAYOUTS[id];
  let mirror = 0, adjacent = 0;
  const seeds = 80;
  for (let i = 0; i < seeds; i++) {
    const { board, witness, method } = generateBoard(id, 1, i);
    assert.equal(method, 'mixed-opening');
    assert(verifyWitness(id, 1, board, witness));
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const at = row * cols + col, tile = board[at];
        if (col < cols / 2 && tile === board[row * cols + cols - 1 - col]) mirror++;
        if (col < cols - 1 && tile === board[at + 1]) adjacent++;
        if (row < rows - 1 && tile === board[at + cols]) adjacent++;
      }
    }
  }
  assert(mirror / seeds <= 4);
  assert(adjacent / seeds >= 17 && adjacent / seeds <= 22);
});

test('late compact openings retain certified routes without a dominant fixed template', () => {
  for (const id of ['compact-6x8', 'compact-8x6']) {
    for (const stage of [7, 8, 9]) {
      const shapes = new Map();
      for (let i = 0; i < 120; i++) {
        const { board, witness, method } = generateBoard(id, stage, i);
        assert.equal(method, 'compact-finale');
        assert.equal(witness.length, 24);
        assert(verifyWitness(id, stage, board, witness));
        const shape = openingShape(board);
        shapes.set(shape, (shapes.get(shape) ?? 0) + 1);
      }
      assert(Math.max(...shapes.values()) <= 12, `${id}, stage ${stage}`);
    }
  }
});
