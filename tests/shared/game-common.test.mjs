import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import {
  bestKey,
  clamp,
  lastPlayedKey,
  readGameRecord,
  readGameScore,
  readStorageText,
  reducedMotionQuery,
  removeStorageItem,
  writeGameRecord,
  writeStorageText,
} from '../../src/features/shared/game-common.js';

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const originalMatchMedia = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');

function restoreGlobal(name, descriptor) {
  if (descriptor) Object.defineProperty(globalThis, name, descriptor);
  else delete globalThis[name];
}

function installMemoryStorage() {
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: (k) => { store.delete(k); },
    },
  });
  return store;
}

function installThrowingStorage() {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('QuotaExceededError'); },
      removeItem: () => { throw new Error('SecurityError'); },
    },
  });
}

afterEach(() => {
  restoreGlobal('localStorage', originalStorage);
  restoreGlobal('matchMedia', originalMatchMedia);
});

test('clamp bounds values inclusively', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-3, 0, 10), 0);
  assert.equal(clamp(12, 0, 10), 10);
  assert.equal(clamp(0, 0, 0), 0);
});

test('reducedMotionQuery uses matchMedia when present and returns a safe fallback when missing', () => {
  delete globalThis.matchMedia;
  const fallback = reducedMotionQuery();
  assert.equal(fallback.matches, false);
  assert.doesNotThrow(() => fallback.addEventListener('change', () => {}));
  assert.doesNotThrow(() => fallback.removeEventListener('change', () => {}));

  const stub = { matches: true, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(globalThis, 'matchMedia', {
    configurable: true,
    value: (query) => {
      assert.equal(query, '(prefers-reduced-motion: reduce)');
      return stub;
    },
  });
  assert.equal(reducedMotionQuery(), stub);
});

test('key builders produce stable tobirift storage keys', () => {
  assert.equal(bestKey('snake'), 'tobirift-snake-best');
  assert.equal(lastPlayedKey('snake'), 'tobirift-snake-last-played');
});

test('storage helpers work with localStorage and fail safely when blocked', () => {
  const store = installMemoryStorage();
  assert.equal(readStorageText('k'), null);
  assert.equal(writeStorageText('k', 42), true);
  assert.equal(readStorageText('k'), '42');
  assert.equal(removeStorageItem('k'), true);
  assert.equal(store.size, 0);

  installThrowingStorage();
  assert.equal(readStorageText('k'), null);
  assert.equal(writeStorageText('k', 42), false);
  assert.equal(removeStorageItem('k'), false);
});

test('record and score helpers validate values and enforce monotonic high scores', () => {
  installMemoryStorage();
  assert.equal(readGameRecord('r'), null);
  assert.equal(readGameScore('s'), 0);

  writeStorageText('r', '{bad json');
  assert.equal(readGameRecord('r'), null);

  writeStorageText('s', '-5');
  assert.equal(readGameScore('s'), 0);
  writeStorageText('s', '3.5');
  assert.equal(readGameScore('s'), 0);
  writeStorageText('s', 'NaN');
  assert.equal(readGameScore('s'), 0);

  assert.equal(writeGameRecord('s', 10), true);
  assert.equal(readGameScore('s'), 10);
  assert.equal(writeGameRecord('s', 10), false);
  assert.equal(writeGameRecord('s', 8), false);
  assert.equal(writeGameRecord('s', -1), false);
  assert.equal(writeGameRecord('s', 15), true);
  assert.equal(readGameScore('s'), 15);

  assert.equal(writeGameRecord('obj', { level: 3, score: 90 }), true);
  assert.deepEqual(readGameRecord('obj'), { level: 3, score: 90 });
});
