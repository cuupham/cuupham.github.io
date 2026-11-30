/**
 * Logic thuần của 2048, không phụ thuộc DOM để có thể kiểm tra bằng node.
 * Bàn chơi là mảng 4x4, mỗi ô là null hoặc { id, value }.
 */

export const SIZE = 4;

// Phân phối ô sinh ra: 90% ô 2, 10% ô 4. Ván mới bắt đầu với 2 ô.
const SPAWN_TILE_TWO = 2;
const SPAWN_TILE_FOUR = 4;
const SPAWN_FOUR_PROBABILITY = 0.1;
const INITIAL_TILE_COUNT = 2;

let nextId = 1;

export function createTile(value) {
  return { id: nextId++, value };
}

export function emptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
}

function randomEmptyCell(board) {
  const cells = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!board[r][c]) cells.push([r, c]);
    }
  }
  if (cells.length === 0) return null;
  return cells[Math.floor(Math.random() * cells.length)];
}

/** Đặt một ô 2 (90%) hoặc 4 (10%) vào vị trí trống ngẫu nhiên. Trả về ô đã đặt hoặc null. */
export function spawnTile(board, forcedValue) {
  const cell = randomEmptyCell(board);
  if (!cell) return null;
  const value = forcedValue ?? (Math.random() < SPAWN_FOUR_PROBABILITY ? SPAWN_TILE_FOUR : SPAWN_TILE_TWO);
  const tile = createTile(value);
  board[cell[0]][cell[1]] = tile;
  return { row: cell[0], col: cell[1], tile };
}

export function newGame() {
  const board = emptyBoard();
  for (let i = 0; i < INITIAL_TILE_COUNT; i++) spawnTile(board);
  return board;
}

/**
 * Trượt một hàng theo hướng "trái": dồn các ô về đầu hàng, gộp các cặp
 * giống nhau kề nhau (mỗi ô chỉ gộp một lần trong một nước đi).
 * Trả về { line, gained, merged } với merged là id các ô kết quả sau khi gộp.
 */
export function slideLine(line) {
  const compact = line.filter(Boolean);
  const out = [];
  let gained = 0;
  const merged = [];
  for (let i = 0; i < compact.length; i++) {
    const tile = compact[i];
    if (i + 1 < compact.length && compact[i + 1].value === tile.value) {
      const mergedTile = createTile(tile.value * 2);
      out.push(mergedTile);
      gained += mergedTile.value;
      merged.push(mergedTile.id);
      i++;
    } else {
      out.push(tile);
    }
  }
  while (out.length < SIZE) out.push(null);
  return { line: out, gained, merged };
}

// Bảng hướng: `horizontal` = trượt theo hàng, `reversed` = dồn về cuối hàng/cột.
// slide() chỉ đọc hai cờ này — thêm hướng mới không cần thêm nhánh if.
const DIRECTIONS = {
  left: { dr: 0, dc: -1, horizontal: true, reversed: false },
  right: { dr: 0, dc: 1, horizontal: true, reversed: true },
  up: { dr: -1, dc: 0, horizontal: false, reversed: false },
  down: { dr: 1, dc: 0, horizontal: false, reversed: true },
};

/**
 * Trượt toàn bộ bàn theo hướng. Trả về { board, moved, gained, merged }.
 * Không spawn ô mới ở đây — trang game tự spawn sau khi nước đi hợp lệ.
 */
export function slide(board, direction) {
  const config = DIRECTIONS[direction];
  if (!config) throw new Error(`Hướng không hợp lệ: ${direction}`);
  const next = emptyBoard();
  let moved = false;
  let gained = 0;
  const merged = [];

  for (let i = 0; i < SIZE; i++) {
    let line;
    if (config.horizontal) {
      line = board[i].slice();
    } else {
      line = board.map(row => row[i]);
    }
    if (config.reversed) line.reverse();
    const result = slideLine(line);
    if (config.reversed) result.line.reverse();
    gained += result.gained;
    merged.push(...result.merged);
    for (let j = 0; j < SIZE; j++) {
      const row = config.horizontal ? i : j;
      const col = config.horizontal ? j : i;
      next[row][col] = result.line[j];
      if (board[row][col] !== result.line[j]) moved = true;
    }
  }
  return { board: next, moved, gained, merged };
}

// Tên cũ `hasTileValue` gây hiểu lầm là kiểm tra bằng nhau; thực tế hàm
// kiểm tra "có ô đạt ít nhất giá trị này" (dùng cho mốc thắng 2048).
export function hasTileAtLeast(board, value) {
  return board.some(row => row.some(tile => tile && tile.value >= value));
}

export function canMove(board) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!board[r][c]) return true;
      const tile = board[r][c];
      if (c + 1 < SIZE && board[r][c + 1] && board[r][c + 1].value === tile.value) return true;
      if (r + 1 < SIZE && board[r + 1][c] && board[r + 1][c].value === tile.value) return true;
    }
  }
  return false;
}
