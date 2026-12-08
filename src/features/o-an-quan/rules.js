// Rules follow the common two-player variant documented by Trường mầm non Chim Én:
// https://mnchimen.hanoi.edu.vn/goc-danh-cho-be/huong-dan-tre-choi-o-an-quan-de-ren-luyen-nhieu-duc-tinh-tot/ctmb/1838/174469
export const PLAYER = 0;
export const COMPUTER = 1;
export const ROWS = [[0, 1, 2, 3, 4], [10, 9, 8, 7, 6]];
export const ROYAL_PITS = [5, 11];
export const PIT_COUNT = ROWS.flat().length + ROYAL_PITS.length;
export const ROYAL_POINTS = 10;
const STONES_PER_PIT = 5;
const REPEAT_LIMIT = 3;
export const MAX_POINTS = ROWS.flat().length * STONES_PER_PIT + ROYAL_PITS.length * ROYAL_POINTS;

const nextPit = (index, direction) => (index + direction + PIT_COUNT) % PIT_COUNT;
export const pitSize = (board, index) => board.civilians[index] + Number(board.royals[index]);
export const capturePoints = holding => holding.civilians + holding.royals * ROYAL_POINTS;
export const scores = state => state.holdings.map((holding, side) => {
  const balance = side === PLAYER ? state.settlement : -state.settlement;
  return capturePoints(holding) - balance;
});

function positionKey(state) {
  return JSON.stringify([state.turn, state.board, state.holdings, state.debt]);
}

export function initialGame() {
  const state = {
    board: {
      civilians: Array.from({ length: PIT_COUNT }, (_, index) => ROYAL_PITS.includes(index) ? 0 : STONES_PER_PIT),
      royals: Array.from({ length: PIT_COUNT }, (_, index) => ROYAL_PITS.includes(index)),
    },
    holdings: ROWS.map(() => ({ civilians: 0, royals: 0 })),
    turn: PLAYER,
    debt: 0, // Positive: player owes computer. Negative: computer owes player.
    settlement: 0,
    ended: null,
    seen: new Map(),
  };
  state.seen.set(positionKey(state), 1);
  return state;
}

export function planMove(state, origin, direction) {
  const { turn, ended } = state;
  if (ended || ![1, -1].includes(direction) || !ROWS[turn].includes(origin) || !pitSize(state.board, origin)) return null;
  const board = { civilians: [...state.board.civilians], royals: [...state.board.royals] };
  const steps = [];
  const seen = new Set();
  const captured = { civilians: 0, royals: 0 };
  const step = (index, kind, taken = null) => steps.push({
    index, kind, civilians: board.civilians[index], royal: board.royals[index], taken,
  });
  let index = origin;

  while (pitSize(board, index) && !ROYAL_PITS.includes(index)) {
    // Only civilians move in a relay. The royal locations cannot change here,
    // so inspecting the civilian board and index suffices to detect an exact loop.
    const key = `${index}:${board.civilians.join(',')}`;
    if (seen.has(key)) break;
    seen.add(key);

    const handful = board.civilians[index];
    board.civilians[index] = 0;
    step(index, 'lift');
    for (let stone = 0; stone < handful; stone += 1) {
      index = nextPit(index, direction);
      board.civilians[index] += 1;
      step(index, 'sow');
    }

    index = nextPit(index, direction);
    if (pitSize(board, index)) continue;

    // An occupied pit can only be taken after crossing exactly one empty pit.
    // Once capturing, don't resume a relay through a neighboring occupied pit.
    let target = nextPit(index, direction);
    while (!pitSize(board, index) && pitSize(board, target)) {
      const taken = { civilians: board.civilians[target], royals: Number(board.royals[target]) };
      captured.civilians += taken.civilians;
      captured.royals += taken.royals;
      board.civilians[target] = 0;
      board.royals[target] = false;
      step(target, 'capture', taken);
      index = nextPit(target, direction);
      target = nextPit(index, direction);
    }
    break;
  }

  return { origin, direction, board, steps, captured };
}

function collect(holding, taken) {
  holding.civilians += taken.civilians;
  holding.royals += taken.royals;
}

function endGame(state, reason) {
  state.ended = reason;
  ROWS.forEach((row, side) => {
    for (const index of row) {
      state.holdings[side].civilians += state.board.civilians[index];
      state.board.civilians[index] = 0;
    }
  });
  // Pay the net loan in points so a debtor can pay from royal value without
  // creating civilian stones or splitting a royal token. No score can go below zero.
  if (state.debt) {
    const debtor = state.debt > 0 ? PLAYER : COMPUTER;
    state.settlement = Math.sign(state.debt) * Math.min(Math.abs(state.debt), capturePoints(state.holdings[debtor]));
  }
}

export function resolveMove(state, move) {
  const next = {
    ...state,
    board: { civilians: [...move.board.civilians], royals: [...move.board.royals] },
    holdings: state.holdings.map(holding => ({ ...holding })),
    seen: new Map(state.seen),
  };
  collect(next.holdings[state.turn], move.captured);
  if (ROYAL_PITS.every(index => !pitSize(next.board, index))) {
    endGame(next, 'royals-empty');
    return { state: next, refill: null };
  }

  next.turn = 1 - state.turn;
  const own = next.holdings[next.turn];
  const rival = next.holdings[state.turn];
  const row = ROWS[next.turn];
  let refill = null;
  if (row.every(index => !pitSize(next.board, index))) {
    // A genuine stalemate: a full refill is mandatory but there aren't five
    // captured civilian stones between the sides. Bank both rows; untouched
    // royal pits remain neutral. Handle repeated whole positions the same way.
    if (own.civilians + rival.civilians < row.length) {
      endGame(next, 'cannot-refill');
      return { state: next, refill };
    }
    const used = Math.min(own.civilians, row.length);
    const borrowed = row.length - used;
    own.civilians -= used;
    rival.civilians -= borrowed;
    next.debt += (next.turn === PLAYER ? 1 : -1) * borrowed;
    for (const index of row) next.board.civilians[index] = 1;
    refill = { side: next.turn, used, borrowed };
  }

  const key = positionKey(next);
  const visits = (next.seen.get(key) ?? 0) + 1;
  next.seen.set(key, visits);
  if (visits >= REPEAT_LIMIT) endGame(next, 'repeated');
  return { state: next, refill };
}
