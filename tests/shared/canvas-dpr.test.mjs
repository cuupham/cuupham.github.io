import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { setupHiDpiCanvas } from '../../src/features/shared/canvas-dpr.js';

const originalDpr = Object.getOwnPropertyDescriptor(globalThis, 'devicePixelRatio');

function setDpr(value) {
  Object.defineProperty(globalThis, 'devicePixelRatio', {
    value,
    configurable: true,
    writable: true,
  });
}

function makeCanvas(width, height) {
  let widthSets = 0;
  let heightSets = 0;
  let transform = null;
  let w = width;
  let h = height;
  const ctx = { setTransform: (...args) => { transform = args; } };
  const canvas = {
    get width() { return w; },
    set width(value) { widthSets++; w = value; },
    get height() { return h; },
    set height(value) { heightSets++; h = value; },
    getContext: (type) => {
      assert.equal(type, '2d');
      return ctx;
    },
  };
  return {
    canvas,
    ctx,
    stats: () => ({ width: w, height: h, widthSets, heightSets, transform }),
  };
}

afterEach(() => {
  if (originalDpr) Object.defineProperty(globalThis, 'devicePixelRatio', originalDpr);
  else delete globalThis.devicePixelRatio;
});

test('setupHiDpiCanvas normalizes DPR between 1 and maxDpr', () => {
  for (const [input, expected] of [
    [undefined, 1],
    [0.5, 1],
    [1, 1],
    [2, 2],
    [3, 2],
  ]) {
    setDpr(input);
    const { canvas, ctx, stats } = makeCanvas(300, 150);
    const result = setupHiDpiCanvas(canvas, 300, 150);
    assert.equal(result.ctx, ctx);
    assert.equal(result.dpr, expected);
    assert.equal(result.width, 300);
    assert.equal(result.height, 150);
    assert.deepEqual(stats().transform, [expected, 0, 0, expected, 0, 0]);
    assert.equal(stats().width, 300 * expected);
    assert.equal(stats().height, 150 * expected);
  }
});

test('setupHiDpiCanvas supports custom maxDpr and avoids resetting matching dimensions', () => {
  setDpr(3);
  const { canvas, stats } = makeCanvas(200, 100);
  const first = setupHiDpiCanvas(canvas, 200, 100, 3);
  assert.equal(first.dpr, 3);
  assert.equal(stats().width, 600);
  assert.equal(stats().height, 300);
  assert.equal(stats().widthSets, 1);
  assert.equal(stats().heightSets, 1);

  setupHiDpiCanvas(canvas, 200, 100, 3);
  assert.equal(stats().widthSets, 1);
  assert.equal(stats().heightSets, 1);
});
