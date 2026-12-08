import { SWIPE_MIN_PX } from './game-common.js';

const STEP_BY_KEY = new Map([['arrowleft', -1], ['a', -1], ['arrowright', 1], ['d', 1]]);
const ACTIVE_PHASES = new Set(['playing', 'paused']);
const EDITABLE = 'input, select, textarea, [contenteditable], a[href]';

// Inputs share the same lane action. Game controllers still own physics, scoring,
// chosen lane, and clock. A canvas tap is optional and uses logical coordinates.
export function bindLaneControls({
  game, canvas, laneCount, getLane, moveBy, chooseLaneAt, togglePause,
}) {
  const steps = [...game.querySelectorAll('button[data-lane-step]')];
  const pause = game.querySelector('button[data-lane-pause]');
  const laneStatus = game.querySelector('[data-lane-status]');
  let phase = 'idle';
  let gesture;

  function sync(nextPhase = phase) {
    if (nextPhase !== phase || nextPhase !== 'playing') gesture = undefined;
    phase = nextPhase;
    const lane = getLane();
    for (const button of steps) button.disabled = phase !== 'playing';
    pause.disabled = !ACTIVE_PHASES.has(phase);
    pause.textContent = phase === 'paused' ? 'Tiếp tục' : 'Tạm dừng';
    const label = `Làn ${lane + 1}/${laneCount}`;
    if (laneStatus.textContent !== label) laneStatus.textContent = label;
  }

  function stepBy(step) {
    if (phase !== 'playing') return;
    moveBy(step);
    sync();
  }

  for (const button of steps) {
    button.addEventListener('click', () => stepBy(Number(button.dataset.laneStep)));
  }
  pause.addEventListener('click', togglePause);
  game.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
        (event.target instanceof Element && event.target.closest(EDITABLE))) return;
    const key = event.key.toLowerCase();
    if (key === 'p' && ACTIVE_PHASES.has(phase)) {
      event.preventDefault();
      if (!event.repeat) togglePause();
      return;
    }
    const step = STEP_BY_KEY.get(key);
    if (step && phase === 'playing') {
      event.preventDefault();
      if (!event.repeat) stepBy(step);
    }
  });

  canvas.addEventListener('pointerdown', event => {
    if (phase !== 'playing' || !event.isPrimary || event.button !== 0) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try { canvas.setPointerCapture(event.pointerId); } catch {}
  });
  canvas.addEventListener('pointerup', event => {
    if (phase !== 'playing' || gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    gesture = undefined;
    if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) {
      stepBy(Math.sign(dx));
    } else if (chooseLaneAt && Math.hypot(dx, dy) < SWIPE_MIN_PX / 2) {
      const bounds = canvas.getBoundingClientRect();
      if (bounds.width > 0 && event.clientX >= bounds.left && event.clientX <= bounds.right) {
        chooseLaneAt((event.clientX - bounds.left) / bounds.width * canvas.width);
        sync();
      }
    }
  });
  for (const type of ['lostpointercapture', 'pointercancel']) {
    canvas.addEventListener(type, event => {
      if (gesture?.id === event.pointerId) gesture = undefined;
    });
  }
  window.addEventListener('blur', () => { gesture = undefined; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'playing') togglePause();
  });

  sync();
  return { sync };
}
