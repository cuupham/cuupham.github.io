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
  if (!context || context.state !== 'suspended') return;
  void context.resume?.().catch(() => {});
}
