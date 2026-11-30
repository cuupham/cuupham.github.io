import { artSize, ease, giftOpening } from './layout.js';
import { mountLisa } from './lisa-player.js';

const missingProgressTimeout = 8000;
const ADVANCE_EVENT = 'advance';

export class GiftScene {
  static async mount(root, signal) {
    const canvas = document.createElement('canvas');
    canvas.className = 'gift-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    root.append(canvas);
    const removeCanvas = () => canvas.remove();
    signal.addEventListener('abort', removeCanvas, { once: true });
    try {
      const player = await mountLisa(canvas, signal);
      return new GiftScene(root, canvas, player, signal);
    } catch (error) {
      signal.removeEventListener('abort', removeCanvas);
      removeCanvas();
      throw error;
    }
  }

  constructor(root, canvas, player, signal) {
    this.root = root;
    this.canvas = canvas;
    this.player = player;
    this.signal = signal;
  }

  get available() { return this.canvas.isConnected; }

  open(reveal) {
    if (this.signal.aborted) return;
    const { animation, active, revealProgress } = this.player;
    return new Promise(resolve => {
      const finish = () => {
        clearTimeout(timeout);
        this.signal.removeEventListener('abort', finish);
        if (!this.signal.aborted) animation.off(ADVANCE_EVENT, update);
        resolve();
      };
      const update = () => {
        const progress = revealProgress.value;
        if (progress > 0) {
          const rect = this.root.getBoundingClientRect();
          reveal(ease(0, 1, progress), {
            x: rect.left + rect.width * giftOpening.x / artSize.width,
            y: rect.top + rect.height * giftOpening.y / artSize.height,
          });
        }
        if (progress >= 1) finish();
      };
      const timeout = setTimeout(finish, missingProgressTimeout);
      this.signal.addEventListener('abort', finish, { once: true });
      animation.on(ADVANCE_EVENT, update);
      active.value = true;
    });
  }
}
