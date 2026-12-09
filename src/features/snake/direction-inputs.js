import { SWIPE_MIN_PX } from '../shared/game-common.js';

export class KeyboardDirections {
  static keys = new Map([
    ['arrowup', 'up'], ['w', 'up'], ['arrowdown', 'down'], ['s', 'down'],
    ['arrowleft', 'left'], ['a', 'left'], ['arrowright', 'right'], ['d', 'right'],
  ]);

  constructor(root) {
    this.root = root;
  }

  connect(sendDirection) {
    this.root.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      // Chỉ giữ phím hướng khi bàn chơi hoặc nút hướng có focus.
      if (event.target !== this.root && !event.target.matches?.('[data-direction]')) return;
      const direction = KeyboardDirections.keys.get(event.key.toLowerCase());
      if (direction && sendDirection(direction, event.repeat)) event.preventDefault();
    });
  }
}

export class ButtonDirections {
  constructor(buttons) {
    this.buttons = buttons;
  }

  connect(sendDirection) {
    this.buttons.forEach(button => {
      button.addEventListener('click', () => sendDirection(button.dataset.direction));
    });
  }
}

// Vuốt trên bàn chơi: kéo đủ xa theo trục nào thì đổi hướng đó.
export class SwipeDirections {
  static #minDistance = SWIPE_MIN_PX;

  constructor(element) {
    this.element = element;
  }

  connect(sendDirection) {
    let startX = 0;
    let startY = 0;
    let active = false;

    this.element.addEventListener('touchstart', event => {
      const touch = event.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      active = true;
    }, { passive: true });

    this.element.addEventListener('touchmove', event => {
      if (!active) return;
      const touch = event.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SwipeDirections.#minDistance) return;
      active = false;
      const direction = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'down' : 'up');
      sendDirection(direction);
      // Chặn cuộn trang trong lúc vuốt đổi hướng.
      event.preventDefault();
    }, { passive: false });

    this.element.addEventListener('touchend', () => { active = false; });
    this.element.addEventListener('touchcancel', () => { active = false; });
  }
}
