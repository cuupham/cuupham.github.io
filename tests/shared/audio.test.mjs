import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import {
  createAudioContext,
  createTonePlayer,
  getAudioContextConstructor,
  playTone,
  unlockAudioContext,
} from '../../src/features/shared/audio.js';

const originalAudioContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
const originalWebkitAudioContext = Object.getOwnPropertyDescriptor(globalThis, 'webkitAudioContext');

function restoreGlobal(name, descriptor) {
  if (descriptor) Object.defineProperty(globalThis, name, descriptor);
  else delete globalThis[name];
}

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

function createFakeContext(state = 'running') {
  const calls = [];
  const listeners = new Map();
  const makeParam = (label) => ({
    setValueAtTime: (v, t) => calls.push([`${label}.set`, v, t]),
    linearRampToValueAtTime: (v, t) => calls.push([`${label}.lin`, v, t]),
    exponentialRampToValueAtTime: (v, t) => calls.push([`${label}.exp`, v, t]),
  });
  const osc = {
    type: 'sine',
    frequency: makeParam('freq'),
    connect: (target) => calls.push(['osc.connect', target === gain]),
    disconnect: () => calls.push(['osc.disconnect']),
    start: (t) => calls.push(['osc.start', t]),
    stop: (t) => calls.push(['osc.stop', t]),
    addEventListener: (event, fn, opts) => {
      calls.push(['osc.on', event, Boolean(opts?.once)]);
      listeners.set(event, fn);
    },
  };
  const gain = {
    gain: makeParam('gain'),
    connect: (target) => calls.push(['gain.connect', target === destination]),
    disconnect: () => calls.push(['gain.disconnect']),
  };
  const destination = { id: 'dest' };
  const ctx = {
    state,
    currentTime: 1,
    destination,
    createOscillator: () => osc,
    createGain: () => gain,
    resume() {
      calls.push(['ctx.resume']);
      ctx.state = 'running';
      return Promise.resolve();
    },
  };
  return { ctx, osc, calls, listeners };
}

afterEach(() => {
  restoreGlobal('AudioContext', originalAudioContext);
  restoreGlobal('webkitAudioContext', originalWebkitAudioContext);
});

test('getAudioContextConstructor prefers AudioContext, falls back to webkitAudioContext, then null', () => {
  class Standard {}
  class Webkit {}
  setGlobal('AudioContext', Standard);
  setGlobal('webkitAudioContext', Webkit);
  assert.equal(getAudioContextConstructor(), Standard);

  setGlobal('AudioContext', undefined);
  assert.equal(getAudioContextConstructor(), Webkit);

  setGlobal('webkitAudioContext', undefined);
  assert.equal(getAudioContextConstructor(), null);
});

test('createAudioContext handles missing and throwing constructors', () => {
  setGlobal('AudioContext', undefined);
  setGlobal('webkitAudioContext', undefined);
  assert.equal(createAudioContext(), null);

  setGlobal('AudioContext', class { constructor() { throw new Error('blocked'); } });
  assert.equal(createAudioContext(), null);

  setGlobal('AudioContext', class { constructor() { this.state = 'suspended'; } });
  assert.equal(createAudioContext().state, 'suspended');
});

test('unlockAudioContext resumes suspended and interrupted states and swallows rejections', async () => {
  unlockAudioContext(null);

  const running = createFakeContext('running');
  unlockAudioContext(running.ctx);
  assert.deepEqual(running.calls, []);

  const closed = createFakeContext('closed');
  unlockAudioContext(closed.ctx);
  assert.deepEqual(closed.calls, []);

  const suspended = createFakeContext('suspended');
  unlockAudioContext(suspended.ctx);
  assert.deepEqual(suspended.calls, [['ctx.resume']]);

  const interrupted = createFakeContext('interrupted');
  unlockAudioContext(interrupted.ctx);
  assert.deepEqual(interrupted.calls, [['ctx.resume']]);

  const rejecting = { state: 'suspended', resume: () => Promise.reject(new Error('nope')) };
  unlockAudioContext(rejecting);
  await Promise.resolve();
});

test('playTone no-ops unless running and schedules ramps, envelopes, and disconnect', () => {
  const paused = createFakeContext('suspended');
  playTone(paused.ctx, { from: 440 });
  assert.deepEqual(paused.calls, []);
  playTone(null, { from: 440 });

  const { ctx, osc, calls, listeners } = createFakeContext('running');
  playTone(ctx, {
    from: 220,
    to: 440,
    ramp: 'linear',
    duration: 0.2,
    delay: 0.5,
    type: 'triangle',
    gain: 0.1,
    endGain: 0,
    attack: 0.02,
    release: 0.04,
    disconnect: true,
  });
  assert.equal(osc.type, 'triangle');
  assert.ok(calls.some(([k, v, t]) => k === 'freq.set' && v === 220 && t === 1.5));
  assert.ok(calls.some(([k, v, t]) => k === 'freq.lin' && v === 440 && Math.abs(t - 1.7) < 1e-9));
  assert.ok(calls.some(([k, v]) => k === 'gain.set' && v === 0));
  assert.ok(calls.some(([k, v, t]) => k === 'gain.lin' && v === 0.1 && Math.abs(t - 1.52) < 1e-9));
  assert.ok(calls.some(([k, v, t]) => k === 'gain.lin' && v === 0.1 && Math.abs(t - 1.66) < 1e-9));
  assert.ok(calls.some(([k, v, t]) => k === 'gain.lin' && v === 0 && Math.abs(t - 1.7) < 1e-9));
  assert.ok(calls.some(([k, ok]) => k === 'osc.connect' && ok));
  assert.ok(calls.some(([k, ok]) => k === 'gain.connect' && ok));
  assert.ok(calls.some(([k, event, once]) => k === 'osc.on' && event === 'ended' && once));

  listeners.get('ended')();
  assert.ok(calls.some(([k]) => k === 'osc.disconnect'));
  assert.ok(calls.some(([k]) => k === 'gain.disconnect'));

  const exp = createFakeContext('running');
  playTone(exp.ctx, { from: 300, to: 150, duration: 0.1, gain: 0.05, endGain: 0.001 });
  assert.ok(exp.calls.some(([k, v]) => k === 'freq.exp' && v === 150));
  assert.ok(exp.calls.some(([k, v]) => k === 'gain.exp' && v === 0.001));
});

test('createTonePlayer respects supported, enabled, and requireRunning flags and swallows errors', () => {
  setGlobal('AudioContext', undefined);
  setGlobal('webkitAudioContext', undefined);
  const unsupported = createTonePlayer();
  assert.equal(unsupported.supported, false);
  assert.equal(unsupported.unlock(), null);
  unsupported.play({ from: 440 });

  const instance = createFakeContext('suspended');
  setGlobal('AudioContext', class { constructor() { return instance.ctx; } });
  let on = false;
  const gated = createTonePlayer({ enabled: () => on });
  assert.equal(gated.supported, true);
  assert.equal(gated.unlock(), null);
  assert.equal(gated.context, null);

  on = true;
  gated.play({ from: 440 }); // requireRunning: true, context still null
  assert.equal(gated.context, null);
  assert.equal(gated.unlock(), instance.ctx);
  assert.equal(instance.ctx.state, 'running');
  gated.play({ from: 440 });
  assert.ok(instance.calls.some(([k]) => k === 'osc.start'));

  const lazyInstance = createFakeContext('suspended');
  setGlobal('AudioContext', class { constructor() { return lazyInstance.ctx; } });
  const lazy = createTonePlayer({ requireRunning: false });
  lazy.play({ from: 520 });
  assert.equal(lazy.context, lazyInstance.ctx);
  assert.ok(lazyInstance.calls.some(([k]) => k === 'osc.start'));

  const throwing = createFakeContext('running');
  throwing.ctx.createOscillator = () => { throw new Error('boom'); };
  setGlobal('AudioContext', class { constructor() { return throwing.ctx; } });
  const safe = createTonePlayer({ requireRunning: false });
  assert.doesNotThrow(() => safe.play({ from: 440 }));
});
