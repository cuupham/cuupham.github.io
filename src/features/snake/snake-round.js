const directions = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function sameCell(first, second) {
  return first.x === second.x && first.y === second.y;
}

export class SnakeRound {
  static size = 20;

  // Tốc độ tăng dần theo điểm: bắt đầu 135ms/ô, nhanh dần tới 70ms/ô.
  get tickMs() {
    return Math.max(70, 135 - this.points * 4);
  }

  constructor() {
    const center = Math.floor(SnakeRound.size / 2);
    this.snake = Array.from({ length: 3 }, (_, index) => ({ x: center - index, y: center }));
    this.direction = directions.right;
    this.nextDirection = null;
    this.points = 0;
    this.food = this.#placeFood();
  }

  turn(name) {
    if (this.nextDirection) return;
    const next = directions[name];
    if (this.direction.x * next.x + this.direction.y * next.y === 0) this.nextDirection = next;
  }

  step() {
    this.direction = this.nextDirection ?? this.direction;
    this.nextDirection = null;
    const [currentHead] = this.snake;
    const head = { x: currentHead.x + this.direction.x, y: currentHead.y + this.direction.y };
    const eating = sameCell(head, this.food);
    // The tail vacates its cell on moves that do not grow the snake.
    const body = eating ? this.snake : this.snake.slice(0, -1);
    const size = SnakeRound.size;
    const hitWall = head.x < 0 || head.x >= size || head.y < 0 || head.y >= size;
    if (hitWall || body.some(cell => sameCell(head, cell))) return 'lost';

    this.snake.unshift(head);
    if (eating) {
      this.points += 1;
      this.food = this.#placeFood();
    } else {
      this.snake.pop();
    }
    return this.food ? 'playing' : 'won';
  }

  #placeFood() {
    const empty = [];
    for (let y = 0; y < SnakeRound.size; y += 1) {
      for (let x = 0; x < SnakeRound.size; x += 1) {
        const cell = { x, y };
        if (!this.snake.some(segment => sameCell(segment, cell))) empty.push(cell);
      }
    }
    return empty[Math.floor(Math.random() * empty.length)];
  }
}
