import { artSize, ease, figureBounds, giftArt, idlePose, openingDuration, openPose, revealAt } from './layout.js';
import { GiftRig } from './rig.js';
import { BodyPhysics } from './body-physics.js';

function loadImage(url) {
  const image = new Image();
  image.src = url.href;
  return image.decode().then(() => image);
}

export class GiftScene {
  #frame = 0;
  #physics = new BodyPhysics();
  #pose = this.#physics.advance(0);
  #finishOpening = null;

  static async mount(root, signal) {
    const textures = await Promise.all(Object.entries(giftArt).map(async ([key, url]) => [key, await loadImage(url)]));
    if (signal.aborted) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'gift-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.left = `${figureBounds.x / artSize.width * 100}%`;
    canvas.style.width = `${figureBounds.width / artSize.width * 100}%`;
    const rig = new GiftRig(canvas, Object.fromEntries(textures));
    const scene = new GiftScene(root, canvas, rig);
    signal.addEventListener('abort', () => scene.close(), { once: true });
    return scene;
  }

  constructor(root, canvas, rig) {
    this.root = root;
    this.canvas = canvas;
    this.rig = rig;
    this.canvas.dataset.boneCount = rig.boneCount;
    this.canvas.addEventListener('webglcontextlost', () => this.close());
    this.root.append(this.canvas);
    this.resize = new ResizeObserver(() => this.#resize());
    this.resize.observe(root);
    this.#resize();
    this.#animate(idlePose, pose => this.rig.draw(pose));
  }

  get available() { return this.canvas.isConnected; }

  open(reveal) {
    const from = this.#pose;
    return new Promise(resolve => {
      this.#finishOpening = resolve;
      this.#animate(time => openPose(from, time), (pose, time) => {
        const position = this.rig.draw(pose);
        if (time >= revealAt) {
          const rect = this.root.getBoundingClientRect();
          reveal(ease(revealAt, openingDuration, time), {
            x: rect.left + rect.width * position.x / artSize.width,
            y: rect.top + rect.height * position.y / artSize.height,
          });
        }
        if (time === openingDuration) this.#complete();
      }, openingDuration);
    });
  }

  close() {
    cancelAnimationFrame(this.#frame);
    this.#complete();
    this.resize.disconnect();
    if (!this.available) return;
    this.canvas.remove();
    this.rig.stage.close();
  }

  #complete() {
    this.#finishOpening?.();
    this.#finishOpening = null;
  }

  #resize() {
    this.rig.stage.resize();
    this.rig.draw(this.#pose);
  }

  #animate(drive, render, duration = Infinity) {
    cancelAnimationFrame(this.#frame);
    this.#physics.begin(drive);
    const start = performance.now();
    const step = timestamp => {
      const time = Math.max(0, Math.min(timestamp - start, duration));
      this.#pose = this.#physics.advance(time);
      render(this.#pose, time);
      if (time < duration) this.#frame = requestAnimationFrame(step);
    };
    this.#frame = requestAnimationFrame(step);
  }
}
