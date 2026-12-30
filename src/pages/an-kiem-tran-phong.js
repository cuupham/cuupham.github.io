import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readStorageText, recordGamePlay, removeStorageItem, writeStorageText } from '../features/shared/game-common.js';
import { ARTS, CHAPTERS, SAVE_KEY, sanitizeSave, createRun, begin, pause, resume, retry, choose, tick } from '../features/an-kiem/engine.js?v=01a22f6ca736';
import { draw } from '../features/an-kiem/renderer.js?v=52d9e268f363';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const byId = id => document.getElementById(id);
const game = document.querySelector('.an-kiem-game');
const canvas = byId('an-kiem-canvas'), playerFrame = byId('an-kiem-frame');
const panel = byId('an-kiem-overlay'), primary = byId('start'), secondary = byId('an-kiem-continue');
const upgrades = byId('an-kiem-upgrades'), touch = byId('an-kiem-touch');
const chapter = byId('an-kiem-chapter'), headline = byId('game-status'), story = byId('game-summary');
const status = byId('an-kiem-event'), hp = byId('an-kiem-hp'), sp = byId('an-kiem-sp');
const hpText = byId('an-kiem-hpn'), spText = byId('an-kiem-spn'), gates = byId('an-kiem-gate');
const pauseButton = byId('an-kiem-pause'), soundButton = byId('an-kiem-sound');
const help = byId('an-kiem-help'), helpOpen = byId('an-kiem-help-open');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const inputMap = new Map(Object.entries({
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', KeyJ: 'attack',
  KeyK: 'jump', Space: 'jump', KeyL: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
  KeyI: 'skill', KeyU: 'guard',
}));
const oneShot = new Set(['jump', 'dash', 'skill']);
const held = new Map(), pointers = new Map(), pending = new Map();
const soundKey = SAVE_KEY + ':sound';
const step = 1 / 120;
const read = key => { try { return readStorageText(key); } catch { return null; } };
const write = (key, value) => { try { writeStorageText(key, value); } catch {} };
const forget = () => { try { removeStorageItem(SAVE_KEY); } catch {} };
const readSave = () => { try { return sanitizeSave(JSON.parse(read(SAVE_KEY))); } catch { return null; } };
let saved = readSave(), state = createRun(saved), screen = 'menu', sound = read(soundKey) !== 'off';
let audio, frame = 0, previous = 0, lag = 0, effectSeen = null;

function label(el, value) { if (el.textContent !== value) el.textContent = value; }
function meter(el, value, max) { if (el.max !== max) el.max = max; if (el.value !== value) el.value = value; }
function clearInput() {
  held.clear(); pointers.clear(); pending.clear();
  touch.querySelectorAll('[data-held]').forEach(el => el.removeAttribute('data-held'));
}
function audioStart() {
  if (!sound) return;
  const Context = getAudioContextConstructor();
  if (!Context) return;
  try { audio ??= new Context(); if (audio.state !== 'running') void audio.resume().catch(() => {}); } catch {}
}
function tone(kind) {
  if (!sound || audio?.state !== 'running') return;
  const pair = { hit: [460, 300], end: [560, 840], wave: [210, 430], guard: [540, 720], gate: [360, 700] }[kind];
  if (!pair) return;
  const oscillator = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
  oscillator.type = kind === 'wave' ? 'sine' : 'triangle';
  oscillator.frequency.setValueAtTime(pair[0], now);
  oscillator.frequency.exponentialRampToValueAtTime(pair[1], now + .12);
  gain.gain.setValueAtTime(.045, now); gain.gain.exponentialRampToValueAtTime(.001, now + .14);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now); oscillator.stop(now + .15);
}
function updateHud() {
  const stage = CHAPTERS[state.stage], p = state.p, energy = Math.floor(p.sp);
  label(chapter, (state.stage + 1) + '/3 · ' + stage.title);
  label(gates, state.gate + '/' + stage.gates.length + ' cửa');
  meter(hp, p.hp, p.max); meter(sp, energy, 100);
  label(hpText, p.hp + '/' + p.max); label(spText, energy + '/100');
  const message = state.noticeTime > 0 ? state.notice
    : state.locked ? 'Hóa giải linh ảnh để mở đường.' : 'Tiến về phía dấu ấn.';
  label(status, state.mode === 'play' ? message : '');
}
function focus(el) { el?.focus({ preventScroll: true }); }
function visibleFrame() {
  const r = playerFrame.getBoundingClientRect();
  const last = touch.getClientRects().length ? touch : canvas;
  const header = document.fullscreenElement ? 0 : Math.max(0, document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0);
  if (r.top < header || last.getBoundingClientRect().bottom > innerHeight) {
    playerFrame.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }
}
function renderScreen(withFocus = true) {
  const playing = screen === 'run' && state.mode === 'play';
  panel.hidden = playing; pauseButton.disabled = !playing && state.mode !== 'pause';
  label(pauseButton, state.mode === 'pause' ? 'Tiếp tục' : 'Tạm dừng');
  touch.inert = !playing; touch.toggleAttribute('data-disabled', !playing);
  updateHud(); draw(canvas, state, reduced.matches);
  if (playing) { if (withFocus) focus(canvas); visibleFrame(); return; }
  const stage = CHAPTERS[state.stage];
  secondary.hidden = true; upgrades.hidden = true; primary.hidden = false;
  panel.dataset.gameState = screen === 'menu' ? 'opening' : state.mode === 'won' ? 'result' : state.mode;
  const SCREEN_STATES = {
    menu: () => ({
      title: 'Ấn Kiếm: Trấn Phong',
      body: saved ? 'Tiếp tục từ mốc đã lưu, hoặc bắt đầu lại hành trình.' : 'Ba hồi. Một lời thề giữ gió. Cùng Linh đưa mảnh ấn trở về đỉnh núi.',
      primaryLabel: saved ? 'Chơi từ đầu' : 'Bắt đầu',
      secondaryLabel: saved ? 'Tiếp tục · ' + CHAPTERS[saved.stage].title : null,
    }),
    story: () => ({
      title: stage.title + ' · ' + stage.subtitle,
      body: stage.story,
      primaryLabel: 'Vào trận',
    }),
    pause: () => ({
      title: 'Tạm dừng',
      body: 'Tiếp tục khi sẵn sàng.',
      primaryLabel: 'Tiếp tục',
      secondaryLabel: 'Thử lại chương',
    }),
    upgrade: () => ({
      title: 'Đã qua ' + stage.title,
      body: stage.end + ' Chọn một bí thuật cho hồi sau.',
      showUpgrades: true,
    }),
    lost: () => ({
      title: 'Linh đã kiệt sức',
      body: 'Thử lại hồi này với đầy sinh lực và bí thuật đã chọn.',
      primaryLabel: 'Thử lại chương',
    }),
    won: () => ({
      title: 'Trấn Phong đã sáng',
      body: stage.end,
      primaryLabel: 'Chơi lại',
    }),
  };
  const view = SCREEN_STATES[screen === 'menu' ? 'menu' : state.mode]?.();
  if (view) {
    label(headline, view.title);
    label(story, view.body);
    if (view.showUpgrades) {
      primary.hidden = true;
      upgrades.hidden = false;
    } else {
      label(primary, view.primaryLabel);
    }
    if (view.secondaryLabel) {
      secondary.hidden = false;
      label(secondary, view.secondaryLabel);
    }
  }
  if (withFocus) focus(primary.hidden ? upgrades.querySelector('button') : primary);
}
function stop() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0; previous = 0; lag = 0; effectSeen = null; clearInput();
}
function loop(now) {
  if (state.mode !== 'play') { frame = 0; return; }
  if (!previous) previous = now;
  lag = Math.min(lag + Math.min((now - previous) / 1000, .066), step * 8); previous = now;
  while (lag >= step && state.mode === 'play') {
    const actions = new Set([...held.values(), ...pointers.values()]);
    for (const [key, time] of pending) {
      if (time > 0) { actions.add(key); pending.set(key, time - step); }
      else pending.delete(key);
    }
    tick(state, {
      x: Number(actions.has('right')) - Number(actions.has('left')),
      y: Number(actions.has('down')) - Number(actions.has('up')),
      attack: actions.has('attack'), guard: actions.has('guard'),
      jump: actions.has('jump'), dash: actions.has('dash'), skill: actions.has('skill'),
    }, step);
    lag -= step;
  }
  const latest = state.fx.at(-1);
  if (latest && latest !== effectSeen && latest.t < .04) { tone(latest.kind); effectSeen = latest; }
  updateHud(); draw(canvas, state, reduced.matches);
  if (state.mode === 'play') frame = requestAnimationFrame(loop);
  else {
    const focusOwned = document.activeElement === canvas;
    stop();
    if (state.mode === 'won') { saved = null; forget(); }
    renderScreen(focusOwned);
  }
}
const PLAY_ACTIONS = {
  menu: () => { state = createRun(); saved = null; forget(); screen = 'run'; renderScreen(); },
  story: () => { recordGamePlay(game); begin(state); audioStart(); renderScreen(); frame = requestAnimationFrame(loop); },
  pause: () => { resume(state); audioStart(); renderScreen(); frame = requestAnimationFrame(loop); },
  lost: () => { state = retry(state); renderScreen(); },
  won: () => { state = createRun(); renderScreen(); },
};
function play() {
  PLAY_ACTIONS[screen === 'menu' ? 'menu' : state.mode]?.();
}
function halt(withFocus = true) {
  if (pause(state)) { stop(); renderScreen(withFocus); }
}
primary.addEventListener('click', play);
secondary.addEventListener('click', () => {
  if (state.mode === 'pause') { state = retry(state); renderScreen(); return; }
  if (saved) { screen = 'run'; state = createRun(saved); renderScreen(); }
});
upgrades.addEventListener('click', event => {
  const button = event.target.closest('button[data-art]');
  if (!button || !Object.hasOwn(ARTS, button.dataset.art)) return;
  const next = choose(state, button.dataset.art);
  if (!next) return;
  state = next; saved = next.checkpoint;
  write(SAVE_KEY, JSON.stringify(saved)); renderScreen();
});
pauseButton.addEventListener('click', () => state.mode === 'pause' ? play() : halt());
function syncSound() {
  soundButton.setAttribute('aria-pressed', String(sound));
  label(soundButton, sound ? 'Âm thanh bật' : 'Âm thanh tắt');
}
soundButton.addEventListener('click', () => {
  sound = !sound; write(soundKey, sound ? 'on' : 'off'); syncSound(); audioStart();
});
function containHelpBackdrop(event) {
  if (!help.open || event.target !== help || event.ctrlKey || event.metaKey || event.touches?.length > 1) return;
  const { clientX, clientY } = event.touches?.[0] ?? event;
  const { left, top, right, bottom } = help.getBoundingClientRect();
  if (clientX < left || clientX > right || clientY < top || clientY > bottom) event.preventDefault();
}
helpOpen.addEventListener('click', () => {
  halt(false);
  help.showModal();
  document.addEventListener('wheel', containHelpBackdrop, { capture: true, passive: false });
});
help.addEventListener('touchmove', containHelpBackdrop, { passive: false });
help.addEventListener('close', () => {
  if (help.open) return;
  document.removeEventListener('wheel', containHelpBackdrop, true);
  focus(helpOpen);
});
game.addEventListener('keydown', event => {
  const target = event.target;
  if (event.repeat && event.key === 'Enter' && !event.altKey && !event.ctrlKey && !event.metaKey &&
      (target === primary || target === secondary || upgrades.contains(target))) {
    event.preventDefault();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey || help.open ||
      event.target !== canvas || state.mode !== 'play') return;
  if (event.code === 'KeyP' || event.code === 'Escape' && !document.fullscreenElement) {
    event.preventDefault(); if (!event.repeat) halt(); return;
  }
  const action = inputMap.get(event.code);
  if (!action) return;
  event.preventDefault();
  if (oneShot.has(action)) { if (!event.repeat) pending.set(action, .11); }
  else {
    held.set(event.code, action);
    if (action === 'attack' && !event.repeat) pending.set(action, .11);
  }
});
window.addEventListener('keyup', event => held.delete(event.code));
window.addEventListener('blur', () => { if (state.mode === 'play') halt(false); else clearInput(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) halt(false); });
canvas.addEventListener('blur', clearInput);
canvas.addEventListener('pointerdown', () => { if (state.mode === 'play') focus(canvas); });
function release(event) {
  const action = pointers.get(event.pointerId);
  pointers.delete(event.pointerId);
  if (action && ![...pointers.values()].includes(action)) touch.querySelector('[data-act="' + action + '"]')?.removeAttribute('data-held');
}
touch.addEventListener('pointerdown', event => {
  const button = event.target.closest('button[data-act]');
  if (!button || state.mode !== 'play' || event.button !== 0) return;
  event.preventDefault();
  focus(canvas);
  const action = button.dataset.act;
  button.setPointerCapture(event.pointerId);
  if (oneShot.has(action)) pending.set(action, .11);
  else {
    button.setAttribute('data-held', '');
    pointers.set(event.pointerId, action);
    if (action === 'attack') pending.set(action, .11);
  }
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) touch.addEventListener(event, release);
touch.addEventListener('click', event => {
  const action = event.target.closest('button[data-act]')?.dataset.act;
  if (action && event.detail === 0 && state.mode === 'play') pending.set(action, .15);
});
reduced.addEventListener('change', () => draw(canvas, state, reduced.matches));
syncSound(); renderScreen(false);
