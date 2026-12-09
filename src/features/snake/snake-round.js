export const POINTS_PER_FOOD = 1;

// Kết quả một bước đi — hợp đồng chuỗi dùng chung với SnakeGame,
// tránh mỗi module tự ghi lại 'won'/'lost'/'playing'.
export const ROUND_RESULT = {
  WON: 'won',
  LOST: 'lost',
  PLAYING: 'playing',
};

const INITIAL_DIRECTION = 'right';

const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function sameCell(first, second) {
  return first.x === second.x && first.y === second.y;
}

function vectorFor(name) {
  return Object.hasOwn(DIRECTIONS, name) ? DIRECTIONS[name] : null;
}

function alignment(first, second) {
  return first.x * second.x + first.y * second.y;
}

export class SnakeRound {
  #openingDirection;

  static size = 20;

  // Tốc độ tăng dần theo điểm: bắt đầu 135ms/ô, nhanh dần tới 70ms/ô.
  static START_TICK_MS = 135;
  static MIN_TICK_MS = 70;
  static TICK_MS_PER_POINT = 4;
  static INITIAL_LENGTH = 3;

  get tickMs() {
    return Math.max(
      SnakeRound.MIN_TICK_MS,
      SnakeRound.START_TICK_MS - this.points * SnakeRound.TICK_MS_PER_POINT,
    );
  }

  constructor({ countdown = false } = {}) {
    const center = Math.floor(SnakeRound.size / 2);
    this.snake = Array.from({ length: SnakeRound.INITIAL_LENGTH }, (_, index) => ({ x: center - index, y: center }));
    this.direction = DIRECTIONS[INITIAL_DIRECTION];
    this.#openingDirection = countdown ? INITIAL_DIRECTION : null;
    this.nextDirection = null;
    this.points = 0;
    this.food = this.#placeFood();
  }

  get openingDirection() {
    return this.#openingDirection;
  }

  planOpening(name) {
    const next = vectorFor(name);
    // The snake stays still during the countdown. Judge every replacement
    // against the original heading, never against a tentative choice.
    if (this.#openingDirection === null || !next || alignment(this.direction, next) < 0) return;
    this.#openingDirection = name;
  }

  finishCountdown() {
    if (this.#openingDirection === null) return;
    const planned = this.#openingDirection;
    this.#openingDirection = null;
    this.turn(planned);
  }

  turn(name) {
    if (this.#openingDirection !== null || this.nextDirection) return;
    const next = vectorFor(name);
    if (next && alignment(this.direction, next) === 0) this.nextDirection = next;
  }

  step() {
    this.finishCountdown();
    this.direction = this.nextDirection ?? this.direction;
    this.nextDirection = null;
    const [currentHead] = this.snake;
    const head = { x: currentHead.x + this.direction.x, y: currentHead.y + this.direction.y };
    const eating = sameCell(head, this.food);
    // The tail vacates its cell on moves that do not grow the snake.
    const body = eating ? this.snake : this.snake.slice(0, -1);
    const size = SnakeRound.size;
    const hitWall = head.x < 0 || head.x >= size || head.y < 0 || head.y >= size;
    if (hitWall || body.some(cell => sameCell(head, cell))) return ROUND_RESULT.LOST;

    this.snake.unshift(head);
    if (eating) {
      this.points += POINTS_PER_FOOD;
      this.food = this.#placeFood();
    } else {
      this.snake.pop();
    }
    return this.food ? ROUND_RESULT.PLAYING : ROUND_RESULT.WON;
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
