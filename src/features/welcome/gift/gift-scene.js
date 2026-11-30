import { artSize, ease, giftOpening, openingDuration } from './layout.js';

// The exported Lisa rig renders incomplete artwork. Keep lisa-idle.webp visible
// and drive the gate's circular reveal independently of Rive and WebGL.
export class GiftScene {
  constructor(root, signal) {
    this.root = root;
    this.signal = signal;
    this.frame = 0;
    this.resolveOpen = null;
    this.onAbort = () => this.stop();
    signal.addEventListener('abort', this.onAbort, { once: true });
  }

  get available() { return !this.signal.aborted && this.root.isConnected; }

  open(reveal) {
    if (!this.available) return Promise.resolve();
    this.stop();
    return new Promise(resolve => {
      this.resolveOpen = resolve;
      const start = performance.now();
      const update = progress => {
        const rect = this.root.getBoundingClientRect();
        reveal(ease(0, 1, progress), {
          x: rect.left + rect.width * giftOpening.x / artSize.width,
          y: rect.top + rect.height * giftOpening.y / artSize.height,
        });
      };
      const tick = now => {
        this.frame = 0;
        const progress = Math.min((now - start) / openingDuration, 1);
        update(progress);
        if (progress >= 1) {
          this.stop();
          return;
        }
        this.frame = requestAnimationFrame(tick);
      };
      // Clip before the first paint so the library cannot flash over the poster.
      update(0);
      this.frame = requestAnimationFrame(tick);
    });
  }

  stop() {
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    const resolve = this.resolveOpen;
    this.resolveOpen = null;
    resolve?.();
  }
}
