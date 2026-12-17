const ASSETS = '/assets/audio/games/tram-den-mua-nuoc/';
const SCENES = {
  menu: 'menu',
  stage1: 'stage-1',
  stage2: 'stage-2',
  stage3: 'stage-3',
  boss1: 'boss',
  boss2: 'boss',
  boss3: 'boss',
};

const CUES = {
  jump: [345, 725], land: [126, 43], dodge: [297, 103],
  hook: [475, 880], 'hook-miss': [418, 112],
  swing: [357, 88], hit: [161, 53], armor: [830, 501],
  break: [322, 94], pulse: [240, 713], 'pulse-hit': [367, 81],
  warning: [680, 598], hazard: [413, 339], 'boss-start': [142, 90], phase: [480, 626],
  hurt: [259, 116], oil: [558, 670], battery: [610, 790],
  checkpoint: [460, 740], light: [492, 963], upgrade: [555, 840],
  loss: [320, 195], victory: [540, 930],
};
const IMPORTANT = new Set(['hurt', 'warning', 'hazard', 'boss-start', 'phase', 'loss', 'victory']);
const WHILE_PAUSED = new Set(['loss', 'victory', 'upgrade', 'light', 'checkpoint']);

function clampVolume(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value)) : fallback;
}

function connectGain(context, level, destination) {
  const gain = context.createGain();
  gain.gain.value = level;
  gain.connect(destination);
  return gain;
}

async function fetchAsset(file) {
  const response = await fetch(ASSETS + file);
  if (!response.ok) throw new Error('Sound file unavailable');
  return response;
}

export function createGameAudio() {
  let context;
  let master, musicBus, sceneBus, effectsBus;
  let scene = 'menu';
  let paused = false;
  let disposed = false;
  let musicVolume = .62;
  let effectVolume = .80;
  let phase = 1;
  let generation = 0;
  let track;
  let offset = 0;
  let effectPack;
  let effectRequest;
  const compositions = new Map();
  const activeCues = new Set();
  const recentCues = new Map();

  function prepareContext() {
    if (context) return;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    context = new Audio();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.knee.value = 12;
    limiter.ratio.value = 6;
    limiter.attack.value = .003;
    limiter.release.value = .17;
    limiter.connect(context.destination);
    master = connectGain(context, .90, limiter);
    musicBus = connectGain(context, musicVolume, master);
    sceneBus = connectGain(context, 1, musicBus);
    effectsBus = connectGain(context, effectVolume, master);
    context.addEventListener?.('statechange', () => {
      if (context.state === 'running') void startMusic();
    });
  }

  async function loadComposition(name) {
    if (compositions.has(name)) {
      const cached = compositions.get(name);
      compositions.delete(name);
      compositions.set(name, cached);
      return cached;
    }
    const request = (async () => {
      for (const extension of name === 'effects' ? ['ogg'] : ['ogg', 'm4a']) {
        try {
          const response = await fetchAsset(name + '.' + extension);
          return await context.decodeAudioData(await response.arrayBuffer());
        } catch {
          // Safari and older mobile browsers can use the AAC rendition.
        }
      }
      return null;
    })();
    compositions.set(name, request);
    if (compositions.size > 3) compositions.delete(compositions.keys().next().value);
    const buffer = await request;
    if (!buffer && compositions.get(name) === request) compositions.delete(name);
    return buffer;
  }

  function preloadEffects() {
    if (effectRequest || effectPack) return;
    effectRequest = Promise.all([loadComposition('effects'), fetchAsset('effects.json')])
      .then(async ([compressed, manifest]) => {
        const fallback = async () => {
          const wave = await fetchAsset('effects.wav');
          return context.decodeAudioData(await wave.arrayBuffer());
        };
        const [buffer, cues] = await Promise.all([
          compressed || fallback(),
          manifest.json(),
        ]);
        if (!disposed) effectPack = { buffer, cues };
      })
      .catch(() => {})
      .finally(() => { effectRequest = undefined; });
  }

  function stopMusic(remember = false) {
    generation++;
    if (!track) return;
    const now = context.currentTime;
    if (remember) {
      offset = (track.offset + Math.max(0, now - track.startedAt)) % track.duration;
    }
    for (const { source, gain } of track.layers) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, .035);
      source.stop(now + .15);
    }
    track = undefined;
  }

  function updateIntensity() {
    const layer = track?.layers[1];
    if (!layer) return;
    layer.gain.gain.setTargetAtTime(phase >= 3 ? .69 : phase >= 2 ? .49 : .01,
      context.currentTime, .20);
  }

  async function startMusic() {
    if (!context || context.state !== 'running' || disposed || paused || track) return;
    const name = SCENES[scene];
    if (!name) return;
    const token = ++generation;
    const [main, intense] = await Promise.all([
      loadComposition(name),
      name === 'boss' ? loadComposition('boss-intense') : null,
    ]);
    if (!main || paused || disposed || generation !== token) return;
    const startedAt = context.currentTime + .025;
    const loopLength = intense ? Math.min(main.duration, intense.duration) : main.duration;
    const position = offset % loopLength;
    const layers = [main, intense].filter(Boolean).map((buffer, index) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopEnd = loopLength;
      const gain = connectGain(context, 0, sceneBus);
      source.connect(gain);
      source.addEventListener('ended', () => { source.disconnect(); gain.disconnect(); }, { once: true });
      source.start(startedAt, position);
      if (index === 0) gain.gain.setTargetAtTime(.88, startedAt, .11);
      return { source, gain };
    });
    track = { duration: loopLength, startedAt, layers, offset: position };
    updateIntensity();
  }

  async function unlock() {
    if (disposed) return false;
    try {
      prepareContext();
      if (!context) return false;
      if (context.state !== 'running') await context.resume();
      if (disposed) return false;
      preloadEffects();
      void startMusic();
      return context.state === 'running';
    } catch {
      return false;
    }
  }

  function setScene(value) {
    if (value === scene || disposed) return;
    const keepBossBeat = SCENES[value] === 'boss' && SCENES[scene] === 'boss';
    scene = value;
    phase = 1;
    if (keepBossBeat) {
      updateIntensity();
      return;
    }
    offset = 0;
    stopMusic();
    void startMusic();
  }

  function setPaused(value) {
    if (paused === Boolean(value) || disposed) return;
    paused = Boolean(value);
    if (paused) {
      stopMusic(true);
      for (const cue of activeCues) {
        if (!WHILE_PAUSED.has(cue.type)) {
          try { cue.source.stop(context.currentTime); } catch { /* Already ended. */ }
        }
      }
    } else {
      void startMusic();
    }
  }

  function settings(options = {}) {
    musicVolume = clampVolume(options.music, musicVolume);
    effectVolume = clampVolume(options.sfx, effectVolume);
    if (context && !disposed) {
      musicBus.gain.setTargetAtTime(musicVolume, context.currentTime, .035);
      effectsBus.gain.setTargetAtTime(effectVolume, context.currentTime, .035);
    }
  }

  function synthCue(type, now) {
    const [start, end] = CUES[type];
    const source = context.createOscillator();
    source.type = ['armor', 'break', 'hit', 'hazard'].includes(type) ? 'triangle' : 'sine';
    source.frequency.setValueAtTime(start, now);
    source.frequency.exponentialRampToValueAtTime(end, now + .14);
    const gain = connectGain(context, 0, effectsBus);
    gain.gain.setValueAtTime(.001, now);
    gain.gain.exponentialRampToValueAtTime(.19, now + .014);
    gain.gain.exponentialRampToValueAtTime(.001, now + .174);
    source.connect(gain);
    source.start(now);
    source.stop(now + .18);
    return { source, gain };
  }

  function playCue(type) {
    if (!context || context.state !== 'running' || !effectVolume ||
        (paused && !WHILE_PAUSED.has(type))) return;
    const now = context.currentTime;
    const cooldown = type === 'warning' ? .14 : .045;
    if (now - (recentCues.get(type) ?? -Infinity) < cooldown) return;
    if (activeCues.size >= 8) {
      const old = [...activeCues].find(cue => !IMPORTANT.has(cue.type));
      if (!old) return;
      activeCues.delete(old);
      try { old.source.stop(now); } catch { /* Already ended. */ }
    }
    recentCues.set(type, now);
    if (IMPORTANT.has(type)) {
      sceneBus.gain.cancelScheduledValues(now);
      sceneBus.gain.setTargetAtTime(.45, now, .025);
      sceneBus.gain.setTargetAtTime(1, now + .30, .22);
    }

    let voice;
    const clip = effectPack?.cues[type];
    if (clip) {
      const [start, duration] = clip;
      const source = context.createBufferSource();
      const gain = connectGain(context, 1, effectsBus);
      source.buffer = effectPack.buffer;
      source.connect(gain);
      source.start(now, start, duration);
      voice = { source, gain };
    } else {
      voice = synthCue(type, now);
    }
    voice.type = type;
    activeCues.add(voice);
    voice.source.addEventListener('ended', () => {
      activeCues.delete(voice);
      voice.source.disconnect();
      voice.gain.disconnect();
    }, { once: true });
  }

  function event(data) {
    const type = typeof data === 'string' ? data : data?.type;
    if (disposed || !Object.hasOwn(CUES, type)) return;
    if (type === 'phase') {
      phase = Number.isFinite(data?.phase) ? data.phase : phase + 1;
      updateIntensity();
    }
    playCue(type);
  }

  async function dispose() {
    if (disposed) return;
    disposed = true;
    stopMusic();
    compositions.clear();
    effectPack = undefined;
    if (context && context.state !== 'closed') {
      try { await context.close(); } catch { /* Context already ended. */ }
    }
  }

  return { unlock, setScene, setPaused, settings, event, dispose };
}
