export function createInputController({
  frame,
  canvas,
  controls,
  guideIcons,
  get,
  bindings,
  getView,
  isModalOpen,
  isArtOnly,
  isMainMenu,
  onClearArtOnly,
  onPause,
  onCycleGear,
  onAdvanceStory,
}) {
  const held = new Map();
  const pointers = new Map();
  const queued = new Map();
  const coarsePointer = matchMedia('(pointer: coarse)');
  const anyCoarsePointer = matchMedia('(any-pointer: coarse)');
  const finePointer = matchMedia('(any-pointer: fine)');

  function preferTouch() {
    return coarsePointer.matches || (navigator.maxTouchPoints > 0 && !finePointer.matches);
  }

  guideIcons.replaceChildren(...controls.map(control => {
    const item = document.createElement('li');
    item.append(control.querySelector('svg').cloneNode(true), control.getAttribute('aria-label'));
    return item;
  }));

  let recentInput;
  let showPad = preferTouch();

  function syncPad() {
    frame.toggleAttribute('data-touch-capable', navigator.maxTouchPoints > 0 || anyCoarsePointer.matches);
    showPad = (recentInput ?? (preferTouch() ? 'touch' : 'keyboard')) === 'touch' || pointers.size > 0;
    const pad = get('controls');
    pad.hidden = getView() !== 'play' || !showPad;
    pad.inert = pad.hidden;
    get('guide-intro').hidden = showPad;
    get('guide-keys').hidden = showPad;
    get('guide-touch').hidden = !showPad;
    guideIcons.hidden = !showPad;
    canvas.setAttribute('aria-describedby', showPad ? 'apd-guide-touch' : 'apd-guide-intro');
  }

  function clearInput() {
    held.clear();
    pointers.clear();
    queued.clear();
    controls.forEach(button => button.removeAttribute('data-held'));
    syncPad();
  }

  function consumeFrameInput() {
    const pressed = new Set(queued.values());
    const touching = [...pointers.values()].map(pointer => pointer.name);
    const input = Object.fromEntries([...held.values(), ...touching, ...pressed].map(name => [name, true]));
    queued.clear();
    return { input, pressed };
  }

  for (const query of [coarsePointer, anyCoarsePointer, finePointer]) {
    query.addEventListener('change', syncPad);
  }

  frame.closest('main').addEventListener('pointerdown', event => {
    if (!event.isTrusted) return;
    const isTouch = event.pointerType === 'touch' || event.pointerType === 'pen';
    if (!isTouch && event.pointerType !== 'mouse') return;
    recentInput = isTouch ? 'touch' : 'keyboard';
    syncPad();
  }, { capture: true });

  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (isModalOpen()) return;
    if (isMainMenu() && ['ArrowUp', 'ArrowDown'].includes(event.code)
      && (event.target === get('title') || get('actions').contains(event.target))) {
      event.preventDefault();
      const choices = [...get('actions').querySelectorAll('button:enabled')];
      const index = choices.indexOf(document.activeElement);
      const next = index < 0 ? (event.code === 'ArrowUp' ? choices.length - 1 : 0)
        : (index + (event.code === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
      choices[next]?.focus();
      return;
    }
    if (event.isTrusted && (bindings[event.code] || event.code === 'KeyQ' || event.code === 'Escape')) {
      recentInput = 'keyboard';
      syncPad();
    }
    if (event.code === 'Escape' && isArtOnly()) {
      event.preventDefault();
      onClearArtOnly();
      return;
    }
    const view = getView();
    if (event.code === 'Escape' && ['play', 'pause'].includes(view)) {
      event.preventDefault();
      if (!event.repeat) onPause();
      return;
    }
    if (view === 'story' && ['Enter', 'Space'].includes(event.code) && event.target === get('title')) {
      event.preventDefault();
      if (!event.repeat) onAdvanceStory();
      return;
    }
    if (view !== 'play' || event.target?.closest?.('button, select, summary, a')) return;
    if (event.code === 'KeyQ' && !event.repeat) {
      onCycleGear();
      return;
    }
    const name = bindings[event.code];
    if (!name) return;
    event.preventDefault();
    if (event.repeat) return;
    queued.set(event.code, name);
    held.set(event.code, name);
  });

  window.addEventListener('keyup', event => held.delete(event.code));

  for (const node of controls) {
    const name = node.dataset.key;
    node.addEventListener('pointerdown', event => {
      if (getView() !== 'play' || event.button !== 0) return;
      event.preventDefault();
      node.setPointerCapture(event.pointerId);
      const pointer = { name };
      pointers.set(event.pointerId, pointer);
      queued.set(pointer, name);
      node.setAttribute('data-held', '');
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      node.addEventListener(type, event => {
        const pointer = pointers.get(event.pointerId);
        if (!pointer) return;
        pointers.delete(event.pointerId);
        syncPad();
        if (type !== 'pointerup') queued.delete(pointer);
        if (![...pointers.values()].some(active => active.name === name)) {
          node.removeAttribute('data-held');
        }
      });
    }
    node.addEventListener('click', event => {
      if (getView() === 'play' && event.detail === 0) queued.set(node, name);
    });
  }

  window.addEventListener('blur', clearInput);

  return {
    clearInput,
    syncPad,
    isTouchPadActive: () => showPad,
    consumeFrameInput,
  };
}
