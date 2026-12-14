import test from 'node:test';
import assert from 'node:assert/strict';
import { createMascotFeedback } from '../../src/features/noi-cap/mascot.js';

test('the mascot cheers only on quick successive matches, restarting on each', () => {
  const element = { dataset: {} };
  const mascot = createMascotFeedback(element);
  mascot.match(0);
  assert.equal(element.dataset.cheer, undefined);
  mascot.match(4000);
  assert.equal(element.dataset.cheer, '1');
  mascot.match(4600);
  assert.equal(element.dataset.cheer, '0');
  mascot.match(8601);
  assert.equal(element.dataset.cheer, undefined);
});

test('pausing or changing stage can clear the previous match streak', () => {
  const element = { dataset: {} };
  const mascot = createMascotFeedback(element);
  mascot.match(5);
  mascot.match(405);
  assert.ok(element.dataset.cheer);
  mascot.reset();
  assert.equal(element.dataset.cheer, undefined);
  mascot.match(605);
  assert.equal(element.dataset.cheer, undefined);
});
