export const RULESET_VERSION = 'v1';
export const GENERATOR_VERSION = 'certified-v1';
export const ROUND_MS = 576_000;
export const PAIR_POINTS = 10;
export const INITIAL_HINTS = 3;
export const INITIAL_SHUFFLES = 10;
export const TILE_TYPE_COUNT = 36;

function layout(id, cols, rows) {
  return Object.freeze({ id, cols, rows, maxScore: STAGE_COUNT * (cols * rows / 2 * PAIR_POINTS + ROUND_MS / 1000) });
}

export const STAGES = Object.freeze([
  ['fixed', 'Giữ nguyên'],
  ['down', 'Dồn xuống'],
  ['up', 'Dồn lên'],
  ['left', 'Dồn trái'],
  ['right', 'Dồn phải'],
  ['vertical-out', 'Tách về mép trên và dưới'],
  ['vertical-in', 'Dồn vào giữa theo chiều dọc'],
  ['horizontal-out', 'Tách về mép trái và phải'],
  ['horizontal-in', 'Dồn vào giữa theo chiều ngang'],
].map(([gravityId, label], i) => Object.freeze({ index: i + 1, gravityId, label })));

const STAGE_COUNT = STAGES.length;

export const LAYOUTS = Object.freeze({
  'full-16x9': layout('full-16x9', 16, 9),
  'compact-6x8': layout('compact-6x8', 6, 8),
  'compact-8x6': layout('compact-8x6', 8, 6),
});

export function getLayout(layoutId) {
  if (Object.hasOwn(LAYOUTS, layoutId)) return LAYOUTS[layoutId];
  throw new RangeError('Unknown Nối Linh Thú layout');
}

export function getStage(stageIndex) {
  if (Number.isInteger(stageIndex) && stageIndex >= 1 && stageIndex <= STAGES.length) return STAGES[stageIndex - 1];
  throw new RangeError('Unknown Nối Linh Thú stage');
}

export function isTile(value) {
  return Number.isInteger(value) && value >= 0 && value < TILE_TYPE_COUNT;
}

export function isBoard(board, layoutId) {
  const { cols, rows } = getLayout(layoutId);
  return Array.isArray(board) && board.length === cols * rows &&
    Array.from(board).every(value => value === null || isTile(value));
}

export function isBoardIndex(index, board) {
  return Number.isInteger(index) && index >= 0 && index < board.length;
}
