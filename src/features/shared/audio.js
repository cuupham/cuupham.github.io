export function getAudioContextConstructor() {
  return globalThis.AudioContext ?? globalThis.webkitAudioContext ?? null;
}

export function createAudioContext() {
  const Context = getAudioContextConstructor();
  if (!Context) return null;
  try {
    return new Context();
  } catch {
    return null;
  }
}

export function unlockAudioContext(context) {
  if (!context || context.state === 'running' || context.state === 'closed') return;
  void context.resume?.().catch(() => {});
}

export function playTone(context, {
  from,
  to = null,
  ramp = 'exponential',
  duration = 0.08,
  gain: peakGain = 0.06,
  endGain = 0.001,
  type = null,
  delay = 0,
  attack = 0,
  hold = 0,
  release = 0,
  disconnect = false,
}) {
  if (!context || context.state !== 'running') return;
  const start = context.currentTime + delay;
  const end = start + duration;
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();
  if (type) oscillator.type = type;
  if (to != null) {
    oscillator.frequency.setValueAtTime(from, start);
    if (ramp === 'linear') oscillator.frequency.linearRampToValueAtTime(to, end);
    else oscillator.frequency.exponentialRampToValueAtTime(to, end);
  } else {
    oscillator.frequency.setValueAtTime(from, start);
  }
  if (attack > 0) {
    gainNode.gain.setValueAtTime(0, start);
    gainNode.gain.linearRampToValueAtTime(peakGain, start + attack);
    if (hold > 0) gainNode.gain.setValueAtTime(peakGain, start + hold);
    else if (release > 0) gainNode.gain.linearRampToValueAtTime(peakGain, end - release);
    gainNode.gain.linearRampToValueAtTime(endGain, end);
  } else {
    gainNode.gain.setValueAtTime(peakGain, start);
    if (ramp === 'linear' && endGain === 0) gainNode.gain.linearRampToValueAtTime(0, end);
    else gainNode.gain.exponentialRampToValueAtTime(endGain, end);
  }
  oscillator.connect(gainNode);
  gainNode.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(end);
  if (disconnect) {
    oscillator.addEventListener('ended', () => {
      oscillator.disconnect();
      gainNode.disconnect();
    }, { once: true });
  }
}

export function createTonePlayer({ enabled = () => true, requireRunning = true } = {}) {
  let context = null;
  const unlock = () => {
    if (!enabled()) return null;
    context ??= createAudioContext();
    unlockAudioContext(context);
    return context;
  };
  return {
    get supported() { return Boolean(getAudioContextConstructor()); },
    get context() { return context; },
    unlock,
    play(options) {
      if (!enabled()) return;
      const ctx = requireRunning ? context : unlock();
      if (!ctx || ctx.state !== 'running') return;
      try {
        playTone(ctx, options);
      } catch {}
    },
  };
}
