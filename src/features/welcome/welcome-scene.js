import { artSize, figureBounds, giftBox } from './gift/layout.js';
import { GiftScene } from './gift/gift-scene.js';

export class WelcomeScene {
  #visitController = null;
  #live = null;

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
    this.#live = new GiftScene(this.visual, this.#visitController.signal);
  }

  async prepare() {
    return !this.motion.matches && Boolean(this.#live?.available);
  }

  open(reveal) { return this.#live?.open(reveal); }

  stop() {
    this.#visitController?.abort();
    this.#visitController = null;
    this.#live = null;
  }
}
