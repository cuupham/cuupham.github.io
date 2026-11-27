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
      const direction = KeyboardDirections.keys.get(event.key.toLowerCase());
      if (direction && sendDirection(direction)) event.preventDefault();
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
