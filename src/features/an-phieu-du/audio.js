const themes = {
  menu: { pace: .38, root: 62, wave: 'triangle', notes: [0, 2, 4, null, 7, 4, 2, null, 0, 4, 9, 7, 4, 2, 0, null] },
  'ben-lach': { pace: .31, root: 60, wave: 'triangle', notes: [0, 4, 7, 9, 7, 4, 2, null, 4, 7, 12, 9, 7, 4, 2, 0] },
  'cho-doc-cam': { pace: .24, root: 64, wave: 'triangle', notes: [0, 0, 4, 7, 4, 2, null, 2, 7, 7, 9, 12, 9, 7, 4, null] },
  'rung-truc': { pace: .34, root: 57, wave: 'sine', notes: [0, 3, null, 7, 5, null, 3, 2, 0, null, 5, 7, 10, 7, 5, null] },
  'deo-may': { pace: .44, root: 59, wave: 'sine', notes: [0, null, 7, 10, null, 7, 5, null, 3, null, 10, 12, null, 10, 7, null] },
  'mui-hai-au': { pace: .265, root: 60, wave: 'triangle', notes: [0, 3, 7, 7, 10, 7, null, 5, 3, 5, 7, 10, 12, 10, 7, null] },
  ending: { pace: .37, root: 62, wave: 'sine', notes: [0, 2, 4, null, 7, 9, 12, null, 9, 7, 4, 2, 4, 2, 0, null] },
};

const cues = {
  'enemy-ready': { wave: 'triangle', notes: [44, 53], interval: .09, duration: .11, gain: .12 },
  'enemy-chain': { wave: 'triangle', notes: [66, 53, 40], interval: .029, duration: .054, gain: .15 },
  'enemy-pulse': { wave: 'sine', notes: [36, 27], interval: .065, duration: .17, gain: .22 },
  'enemy-ram': { wave: 'triangle', notes: [34, 43], interval: .06, duration: .095, gain: .16 },
  'enemy-cleave': { wave: 'triangle', notes: [64, 40], interval: .05, duration: .075, gain: .13 },
  'enemy-trap': { wave: 'sine', notes: [56, 59, 38], interval: .035, duration: .09, gain: .14 },
  'enemy-beam': { wave: 'triangle', notes: [48, 64, 70], interval: .054, duration: .14, gain: .16 },
  attack: { wave: 'triangle', notes: [62, 45], interval: .034, duration: .060, gain: .14 },
  'hit-armor': { wave: 'triangle', notes: [80, 71], interval: .024, duration: .065, gain: .13 },
  'hit-core': { wave: 'sine', notes: [44, 31, 26], interval: .035, duration: .085, gain: .22 },
  hit: { wave: 'triangle', notes: [39, 31], interval: .027, duration: .052, gain: .21 },
  hurt: { wave: 'sine', notes: [54, 44, 37], interval: .055, duration: .075, gain: .19 },
  hook: { wave: 'triangle', notes: [60, 69, 81], interval: .047, duration: .085, gain: .12 },
  signal: { wave: 'sine', notes: [77, 77, 81], interval: .115, duration: .105, gain: .20 },
  win: { wave: 'triangle', notes: [64, 69, 76, 81], interval: .092, duration: .24, gain: .16 },
  lose: { wave: 'sine', notes: [69, 64, 57], interval: .13, duration: .24, gain: .17 },
  select: { wave: 'sine', notes: [72, 79], interval: .052, duration: .082, gain: .13 },
};

const toHz = midi => 440 * 2 ** ((midi - 69) / 12);

export function createAudio() {
  let context;
  let master;
  let timer;
  let muted = false;
  let paused = false;
  let current = themes.menu;
  let cursor = 0;
  let nextBeat = 0;

  function note(pitch, start, duration, volume, wave) {
    if (pitch === null) return;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = toHz(pitch);
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + .012);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(master);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(start + duration + .02);
  }

  function beat() {
    const now = context.currentTime;
    // After background throttling, play one beat rather than replaying missed notes.
    if (nextBeat < now) nextBeat = now + .015;
    if (nextBeat > now + .11) return;
    const offset = current.notes[cursor];
    const melody = offset === null ? null : current.root + offset;
    note(melody, nextBeat, current.pace * 1.8, .09, current.wave);
    if (cursor % 4 === 0) {
      const bass = cursor % 8 === 0 ? current.root - 12 : current.root - 5;
      note(bass, nextBeat, current.pace * 3, .055, 'sine');
    }
    cursor = (cursor + 1) % current.notes.length;
    nextBeat += current.pace;
  }

  function sync() {
    if (!context) return;
    const audible = context.state === 'running' && !muted && !paused;
    if (context.state !== 'closed') {
      master.gain.setTargetAtTime(audible ? .23 : 0, context.currentTime, .025);
    }
    if (audible && timer === undefined) {
      nextBeat = context.currentTime + .02;
      beat();
      timer = setInterval(beat, 75);
    } else if (!audible && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  }

  return {
    async unlock() {
      try {
        if (!context) {
          const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
          if (!Audio) return;
          context = new Audio();
          master = context.createGain();
          master.gain.value = 0;
          master.connect(context.destination);
          context.addEventListener('statechange', sync);
        }
        if (context.state !== 'running') await context.resume();
        sync();
      } catch {
        // The game remains playable when audio is unavailable or blocked.
      }
    },
    scene(id) {
      const theme = themes[id] ?? themes.menu;
      if (current === theme) return;
      current = theme;
      cursor = 0;
    },
    play(name) {
      const cue = cues[name];
      if (!cue || !context || context.state !== 'running' || muted || paused) return;
      const start = context.currentTime + .008;
      cue.notes.forEach((pitch, index) => {
        note(pitch, start + index * cue.interval, cue.duration, cue.gain, cue.wave);
      });
    },
    mute(value) {
      muted = Boolean(value);
      sync();
    },
    pause(value) {
      paused = Boolean(value);
      sync();
    },
  };
}
