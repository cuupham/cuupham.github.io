import { artSize, figureBounds, giftBox } from './gift/layout.js';

const loadGracePeriod = 1200;

export class WelcomeScene {
  #visitController = null;
  #live = null;
  #loading = null;

  constructor(root) {
    this.visual = root.querySelector('.welcome-visual');
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    root.style.setProperty('--scene-aspect', artSize.width / artSize.height);
    this.visual.style.setProperty('--figure-left', `${figureBounds.x / artSize.width * 100}%`);
    this.visual.style.setProperty('--figure-width', `${figureBounds.width / artSize.width * 100}%`);
    const target = root.querySelector('.gift-target');
    Object.entries({
      left: giftBox.x / artSize.width,
      top: giftBox.y / artSize.height,
      width: giftBox.width / artSize.width,
      height: giftBox.height / artSize.height,
    }).forEach(([property, portion]) => { target.style[property] = `${portion * 100}%`; });
    this.motion.addEventListener('change', event => {
      if (event.matches) this.stop();
    });
  }

  play() {
    this.stop();
    if (this.motion.matches) return;
    this.#visitController = new AbortController();
    this.#loading = this.#mount(this.#visitController.signal);
  }

  async #mount(signal) {
    try {
      const { GiftScene } = await import('./gift/gift-scene.js');
      if (signal.aborted) return;
      const live = await GiftScene.mount(this.visual, signal);
      if (!signal.aborted) this.#live = live;
    } catch {
      // The poster remains interactive before the rig loads and if rendering is unavailable.
    }
  }

  async prepare() {
    if (this.#loading && !this.#live && !this.motion.matches) {
      let timer;
      await Promise.race([
        this.#loading,
        new Promise(resolve => { timer = setTimeout(resolve, loadGracePeriod); }),
      ]);
      clearTimeout(timer);
    }
    return !this.motion.matches && this.#live?.available;
  }

  open(reveal) { return this.#live?.open(reveal); }

  stop() {
    this.#visitController?.abort();
    this.#visitController = null;
    this.#live = null;
    this.#loading = null;
  }
}
