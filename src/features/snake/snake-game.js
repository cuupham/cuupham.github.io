import { SnakeRound } from './snake-round.js';

export class SnakeGame {
  static #cellPixels = 24;
  static #tickMs = 135;
  #timer = null;
  #round = new SnakeRound();

  constructor(root, inputs) {
    this.root = root;
    this.board = root.querySelector('#board');
    this.context = this.board.getContext('2d');
    this.overlay = root.querySelector('#game-overlay');
    this.status = root.querySelector('#game-status');
    this.startButton = root.querySelector('#start');
    this.score = root.querySelector('#score');
    this.directionPad = root.querySelector('.direction-pad');
    const theme = getComputedStyle(this.board);
    this.colors = {
      grid: theme.getPropertyValue('--arcade-grid').trim(),
      snake: theme.getPropertyValue('--arcade-snake').trim(),
      head: theme.getPropertyValue('--arcade-head').trim(),
      food: theme.getPropertyValue('--arcade-food').trim(),
    };

    this.board.width = this.board.height = SnakeRound.size * SnakeGame.#cellPixels;
    this.startButton.addEventListener('click', () => this.#start());
    inputs.forEach(input => input.connect(direction => this.#turn(direction)));
    this.#render();
  }

  #start() {
    if (this.#timer !== null) return;
    this.#round = new SnakeRound();
    this.status.textContent = '';
    this.overlay.hidden = true;
    this.directionPad.disabled = false;
    this.root.focus();
    this.#render();
    this.#timer = setInterval(() => this.#tick(), SnakeGame.#tickMs);
  }

  #turn(direction) {
    if (this.#timer === null) return false;
    this.#round.turn(direction);
    return true;
  }

  #tick() {
    const result = this.#round.step();
    this.#render();
    if (result === 'won') this.#finish('Bạn thắng!');
    if (result === 'lost') this.#finish('Hết lượt');
  }

  #finish(message) {
    clearInterval(this.#timer);
    this.#timer = null;
    this.directionPad.disabled = true;
    this.overlay.hidden = false;
    this.status.textContent = message;
    this.startButton.textContent = 'Chơi lại';
    this.startButton.focus();
  }

  #render() {
    const { width, height } = this.board;
    const context = this.context;
    const size = SnakeGame.#cellPixels;
    this.score.value = this.#round.points;
    context.clearRect(0, 0, width, height);
    context.fillStyle = this.colors.grid;
    for (let line = size; line < width; line += size) {
      context.fillRect(line, 0, 1, height);
      context.fillRect(0, line, width, 1);
    }
    if (this.#round.food) this.#drawCell(this.#round.food, this.colors.food);
    this.#round.snake.forEach((cell, index) => this.#drawCell(cell, index === 0 ? this.colors.head : this.colors.snake));
  }

  #drawCell(cell, color) {
    const size = SnakeGame.#cellPixels;
    this.context.fillStyle = color;
    this.context.fillRect(cell.x * size + 1, cell.y * size + 1, size - 2, size - 2);
  }
}
