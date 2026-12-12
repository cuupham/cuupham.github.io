import test from 'node:test';
import assert from 'node:assert/strict';
import { isRepeatedGameActivation, nextOccupiedTile } from '../../src/features/noi-cap/navigation.js';

test('a diagonal last pair is reachable in both directions on the real 16×9 indices', () => {
  const board = Array(144).fill(null);
  board[31] = board[107] = 0;
  for (const key of ['ArrowLeft', 'ArrowRight']) {
    assert.equal(nextOccupiedTile(board, 16, 31, key), 107);
    assert.equal(nextOccupiedTile(board, 16, 107, key), 31);
  }
  for (const key of ['ArrowUp', 'ArrowDown']) assert.equal(nextOccupiedTile(board, 16, 31, key), -1);
});

test('horizontal navigation retains nearest in-row behavior and vertical navigation retains column', () => {
  const board = [0, null, 4, 6, null, null, 2, null, 9, null, 5, 8];
  assert.equal(nextOccupiedTile(board, 4, 0, 'ArrowRight'), 2);
  assert.equal(nextOccupiedTile(board, 4, 2, 'ArrowDown'), 6);
  assert.equal(nextOccupiedTile(board, 4, 10, 'ArrowUp'), 6);
  assert.equal(nextOccupiedTile(board, 4, 3, 'ArrowRight'), 6);
  assert.equal(nextOccupiedTile(board, 4, 6, 'ArrowLeft'), 3);
  assert.equal(nextOccupiedTile(board, 4, 0, 'ArrowLeft'), 11);
  assert.equal(nextOccupiedTile(board, 4, 11, 'ArrowRight'), 0);
  assert.equal(nextOccupiedTile([null, 0], 2, 1, 'ArrowRight'), -1);
});

test('horizontal focus visits every occupied cell in every 3×3 sparse mask', () => {
  for (let mask = 1; mask < 512; mask += 1) {
    const board = Array.from({ length: 9 }, (_, i) => mask & (1 << i) ? 0 : null);
    const occupied = board.flatMap((tile, index) => tile == null ? [] : [index]);
    for (const [key, order] of [['ArrowRight', occupied], ['ArrowLeft', occupied.toReversed()]]) {
      if (order.length === 1) {
        assert.equal(nextOccupiedTile(board, 3, order[0], key), -1);
      } else {
        order.forEach((index, i) => assert.equal(nextOccupiedTile(board, 3, index, key), order[(i + 1) % order.length]));
      }
    }
  }
});

test('only Enter autorepeat is swallowed; fresh Enter, Space, arrows and modified browser shortcuts remain native', () => {
  assert.equal(isRepeatedGameActivation({ key: 'Enter', repeat: true }), true);
  assert.equal(isRepeatedGameActivation({ key: 'Enter', repeat: true, shiftKey: true }), true);
  assert.equal(isRepeatedGameActivation({ key: 'Enter', repeat: false }), false);
  assert.equal(isRepeatedGameActivation({ key: ' ', repeat: true }), false);
  assert.equal(isRepeatedGameActivation({ key: 'ArrowRight', repeat: true }), false);
  for (const key of ['altKey', 'ctrlKey', 'metaKey']) {
    assert.equal(isRepeatedGameActivation({ key: 'Enter', repeat: true, [key]: true }), false);
  }
});
