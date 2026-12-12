import assert from 'node:assert/strict';
import test from 'node:test';
import { gameCard, gameRecord } from '../../src/features/catalog/game-card.js';
import { sortedItems } from '../../src/features/catalog/engine.js';
import { GAMES_COLLECTION } from '../../src/features/catalog/games-collection.js';
import { recordGamePlay } from '../../src/features/shared/game-common.js';

class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; }
  append(...children) { this.children.push(...children); }
  prepend(...children) { this.children.unshift(...children); }
  setAttribute(key, value) { this[key] = value; }
}
const all = node => [node, ...node.children.flatMap(all)];

test('every catalog card shows its category without reading or showing play history', () => {
  const descriptors = Object.fromEntries(['localStorage', 'document'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let accesses = 0;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { accesses++; throw new Error('No catalog storage access'); } });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: tag => new Element(tag) } });
  try {
    for (const game of GAMES_COLLECTION.source) {
      const nodes = all(gameCard(game));
      assert.equal(nodes.find(node => node.className === 'card game-card').href, game.href);
      assert.equal(nodes.filter(node => node.className === 'game-card-genre').length, 1);
      assert.equal(nodes.filter(node => node.className === 'game-card-status').length, 0);
      assert.equal(gameRecord(game.id).lastPlayed, 0);
    }
    const newest = sortedItems(GAMES_COLLECTION);
    assert.deepEqual(sortedItems(GAMES_COLLECTION, undefined, 'lastPlayed'), newest);
    assert.deepEqual(sortedItems(GAMES_COLLECTION, undefined, 'score'), newest);
    assert.equal(accesses, 0);
    recordGamePlay({ dataset: { gameId: '2048' } });
    assert.equal(accesses, 0, 'legacy controller hook must not write play history');
  } finally {
    for (const [key, value] of Object.entries(descriptors)) {
      delete globalThis[key];
      if (value) Object.defineProperty(globalThis, key, value);
    }
  }
});
