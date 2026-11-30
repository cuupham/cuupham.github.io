/**
 * Logic thuần của Tetris, không phụ thuộc DOM để có thể kiểm tra bằng node.
 * Bàn chơi 10 cột × 20 hàng, mỗi ô là null hoặc ký tự loại khối
 * ('I', 'O', 'T', 'S', 'Z', 'J', 'L').
 */
import { shuffle } from '../shared/shuffle.js';

export const COLS = 10;
export const ROWS = 20;

/** Ma trận 0/1 của từng tetromino, khối I dùng khung 4×4, còn lại 3×3 hoặc 2×2. */
export const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

export const TYPES = Object.keys(SHAPES);

/**
 * Thang điểm (nhân với cấp độ hiện tại):
 * 1 hàng = 100, 2 hàng = 300, 3 hàng = 500, 4 hàng (Tetris) = 800.
 * Rơi nhanh +1 điểm mỗi ô, rơi ngay +2 điểm mỗi ô.
 */
export const LINE_POINTS = [0, 100, 300, 500, 800];
export const SOFT_DROP_POINTS = 1;
export const HARD_DROP_POINTS = 2;

// Tốc độ rơi: cấp 1 là 800ms/ô, mỗi cấp nhanh thêm 70ms, tối thiểu 100ms.
const BASE_DROP_MS = 800;
const MIN_DROP_MS = 100;
const DROP_STEP_MS = 70;
// Cấp độ tăng sau mỗi 10 hàng đã xóa.
const LINES_PER_LEVEL = 10;

export function pointsForLines(count, level = 1) {
  if (count < 1 || count > LINE_POINTS.length - 1) return 0;
  return LINE_POINTS[count] * level;
}

/** Tốc độ rơi (ms mỗi ô) theo cấp: cấp 1 là 800ms, nhanh dần, tối thiểu 100ms. */
export function dropInterval(level = 1) {
  return Math.max(MIN_DROP_MS, BASE_DROP_MS - (level - 1) * DROP_STEP_MS);
}

/** Cấp độ tăng sau mỗi 10 hàng đã xóa. */
export function levelForLines(lines) {
  return Math.floor(lines / LINES_PER_LEVEL) + 1;
}

export function emptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

/** Xoay ma trận 90° theo chiều kim đồng hồ. */
export function rotateMatrix(shape) {
  const n = shape.length;
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => shape[n - 1 - c][r]),
  );
}

/** Khối có đặt được ở (x, y) trên bàn không (kể cả một phần trên nóc, y < 0). */
export function canPlace(board, shape, x, y) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const bx = x + c;
      const by = y + r;
      if (bx < 0 || bx >= COLS || by >= ROWS) return false;
      if (by >= 0 && board[by][bx]) return false;
    }
  }
  return true;
}

/** Số ô khối hiện tại còn rơi được trước khi chạm đáy hoặc khối khác. */
export function dropDistance(state) {
  const { current } = state;
  if (!current) return 0;
  let distance = 0;
  while (canPlace(state.board, current.shape, current.x, current.y + distance + 1)) {
    distance++;
  }
  return distance;
}

/** Rút khối tiếp theo từ túi 7 khối (xáo trộn, đủ 7 loại rồi mới xáo túi mới). */
function drawFromBag(state) {
  if (state.bag.length === 0) {
    state.bag = shuffle(TYPES.slice(), state.random);
  }
  return state.bag.pop();
}

/**
 * Tạo ván mới. `random` là hàm ngẫu nhiên (mặc định Math.random) để test
 * có thể truyền hàm cố định.
 */
export function createGame(random = Math.random) {
  const state = {
    board: emptyBoard(),
    current: null,
    next: null,
    bag: [],
    score: 0,
    lines: 0,
    level: 1,
    over: false,
    random,
  };
  state.next = drawFromBag(state);
  spawnPiece(state);
  return state;
}

/**
 * Đưa khối tiếp theo vào bàn ở giữa hàng trên cùng.
 * Trả về false khi khối mới không đặt được (chạm nóc) thì ván kết thúc.
 */
export function spawnPiece(state) {
  const type = state.next;
  state.next = drawFromBag(state);
  const shape = SHAPES[type];
  const piece = {
    type,
    shape,
    x: Math.floor((COLS - shape[0].length) / 2),
    y: 0,
  };
  if (!canPlace(state.board, piece.shape, piece.x, piece.y)) {
    state.current = null;
    state.over = true;
    return false;
  }
  state.current = piece;
  return true;
}

/** Di chuyển khối hiện tại sang trái (dx = -1) hoặc phải (dx = 1). */
export function move(state, dx) {
  const { current } = state;
  if (state.over || !current) return false;
  if (!canPlace(state.board, current.shape, current.x + dx, current.y)) return false;
  current.x += dx;
  return true;
}

/**
 * Xoay khối hiện tại 90° theo chiều kim đồng hồ, kèm wall-kick cơ bản:
 * thử giữ nguyên vị trí, rồi dịch sang 1 ô trái/phải, 2 ô trái/phải,
 * cuối cùng đẩy lên 1 ô khi xoay bị kẹt.
 */
const WALL_KICK_OFFSETS = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [-2, 0],
  [2, 0],
  [0, -1],
];

export function rotate(state) {
  const { current } = state;
  if (state.over || !current) return false;
  const rotated = rotateMatrix(current.shape);
  for (const [dx, dy] of WALL_KICK_OFFSETS) {
    if (canPlace(state.board, rotated, current.x + dx, current.y + dy)) {
      current.shape = rotated;
      current.x += dx;
      current.y += dy;
      return true;
    }
  }
  return false;
}

/** Xóa các hàng đầy trên bàn. Trả về { board, cleared }. */
export function clearLines(board) {
  const kept = board.filter(row => row.some(cell => !cell));
  const cleared = ROWS - kept.length;
  while (kept.length < ROWS) kept.unshift(Array(COLS).fill(null));
  return { board: kept, cleared };
}

/**
 * Cố định khối hiện tại vào bàn, xóa hàng đầy, cộng điểm, rồi sinh khối mới.
 * Trả về số hàng đã xóa trong nước này.
 */
export function lockPiece(state) {
  const { current } = state;
  if (!current) return 0;
  for (let r = 0; r < current.shape.length; r++) {
    for (let c = 0; c < current.shape[r].length; c++) {
      if (!current.shape[r][c]) continue;
      const by = current.y + r;
      const bx = current.x + c;
      if (by >= 0) state.board[by][bx] = current.type;
    }
  }
  state.current = null;
  const { board, cleared } = clearLines(state.board);
  state.board = board;
  if (cleared > 0) {
    state.lines += cleared;
    state.level = levelForLines(state.lines);
    state.score += pointsForLines(cleared, state.level);
  }
  if (!state.over) spawnPiece(state);
  return cleared;
}

/** Rơi một ô theo trọng lực; `pointsPerCell` là điểm cộng mỗi ô rơi được. */
function stepDown(state, pointsPerCell = 0) {
  const { current } = state;
  if (state.over || !current) return state.over ? 'over' : 'idle';
  if (canPlace(state.board, current.shape, current.x, current.y + 1)) {
    current.y += 1;
    state.score += pointsPerCell;
    return 'moved';
  }
  lockPiece(state);
  return state.over ? 'over' : 'locked';
}

/**
 * Rơi một ô theo trọng lực (một nhịp). Trả về 'moved' khi khối còn rơi,
 * 'locked' khi khối vừa chạm đáy và đã cố định, 'over' khi ván kết thúc.
 */
export function tick(state) {
  return stepDown(state);
}

/** Rơi nhanh một ô, +1 điểm mỗi ô rơi được. Kết quả như tick(). */
export function softDrop(state) {
  return stepDown(state, SOFT_DROP_POINTS);
}

/**
 * Rơi ngay xuống đáy, +2 điểm mỗi ô, rồi cố định khối.
 * Trả về số ô đã rơi (0 khi ván đã kết thúc hoặc không còn khối).
 */
export function hardDrop(state) {
  const { current } = state;
  if (state.over || !current) return 0;
  const distance = dropDistance(state);
  current.y += distance;
  state.score += distance * HARD_DROP_POINTS;
  lockPiece(state);
  return distance;
}
