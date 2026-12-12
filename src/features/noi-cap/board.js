import { getLayout, getStage, isBoard, isBoardIndex } from './rules.js';

const point = (x, y) => ({ x, y });
const same = (a, b) => a.x === b.x && a.y === b.y;

function direction(a, b) {
  // Up, right, down, left. String comparison preserves per-step tie order.
  if (a.x === b.x) return b.y < a.y ? '0' : '2';
  return b.x > a.x ? '1' : '3';
}

function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// With at most two turns, every candidate is straight, one elbow, or uses
// one bridge row or column. Enumerating them includes the one-cell outer ring.
export function findLink(board, layoutId, from, to) {
  const { cols, rows } = getLayout(layoutId);
  if (!isBoardIndex(from, board) || !isBoardIndex(to, board) || from === to ||
      board[from] == null || board[from] !== board[to]) return null;

  const first = point(from % cols, Math.floor(from / cols));
  const last = point(to % cols, Math.floor(to / cols));
  const open = (x, y) => x < 0 || x === cols || y < 0 || y === rows || board[y * cols + x] === null;

  function clear(a, b, lastSegment) {
    if (same(a, b) || (a.x !== b.x && a.y !== b.y)) return false;
    const dx = Math.sign(b.x - a.x);
    const dy = Math.sign(b.y - a.y);
    let x = a.x + dx;
    let y = a.y + dy;
    while (x !== b.x || y !== b.y) {
      if (!open(x, y)) return false;
      x += dx;
      y += dy;
    }
    return lastSegment || open(b.x, b.y);
  }

  if (clear(first, last, true)) return [first, last];

  let best = null;
  function tryPath(...corners) {
    const path = [first, ...corners, last];
    let steps = '';
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      if (!clear(a, b, i === path.length - 1)) return;
      steps += direction(a, b).repeat(distance(a, b));
    }
    if (!best || steps.length < best.steps.length ||
        (steps.length === best.steps.length && steps < best.steps)) best = { path, steps };
  }

  if (first.x !== last.x && first.y !== last.y) {
    tryPath(point(first.x, last.y));
    tryPath(point(last.x, first.y));
    if (best) return best.path;
  }

  if (first.x !== last.x) {
    for (let y = -1; y <= rows; y++) {
      if (y !== first.y && y !== last.y) tryPath(point(first.x, y), point(last.x, y));
    }
  }
  if (first.y !== last.y) {
    for (let x = -1; x <= cols; x++) {
      if (x !== first.x && x !== last.x) tryPath(point(x, first.y), point(x, last.y));
    }
  }
  return best?.path ?? null;
}

export function findPair(board, layoutId) {
  const buckets = new Map();
  for (let a = 0; a < board.length; a++) {
    const tile = board[a];
    if (tile === null) continue;
    if (!buckets.has(tile)) buckets.set(tile, []);
    buckets.get(tile).push(a);
  }
  let first = null;
  for (const group of buckets.values()) {
    for (let i = 0; i < group.length; i++) {
      if (first && group[i] >= first[0]) break;
      for (let j = i + 1; j < group.length; j++) {
        if (findLink(board, layoutId, group[i], group[j])) {
          first = [group[i], group[j]];
          break;
        }
      }
    }
  }
  return first;
}

export function gravityPlan(layoutId, gravityId) {
  const { cols, rows } = getLayout(layoutId);
  switch (gravityId) {
    case 'fixed': return { vertical: true, segments: [{ start: 0, end: rows, towardEnd: null }] };
    case 'down': return { vertical: true, segments: [{ start: 0, end: rows, towardEnd: true }] };
    case 'up': return { vertical: true, segments: [{ start: 0, end: rows, towardEnd: false }] };
    case 'left': return { vertical: false, segments: [{ start: 0, end: cols, towardEnd: false }] };
    case 'right': return { vertical: false, segments: [{ start: 0, end: cols, towardEnd: true }] };
    case 'vertical-out':
    case 'vertical-in':
    case 'horizontal-out':
    case 'horizontal-in': {
      const vertical = gravityId.startsWith('vertical');
      const inward = gravityId.endsWith('-in');
      const span = vertical ? rows : cols;
      const half = Math.floor(span / 2);
      const second = span - half;
      return { vertical, segments: [
        { start: 0, end: half, towardEnd: inward },
        ...(half === second ? [] : [{ start: half, end: second, towardEnd: null }]),
        { start: second, end: span, towardEnd: !inward },
      ] };
    }
    default: throw new RangeError('Unknown Nối Linh Thú gravity');
  }
}

export function applyGravity(board, layoutId, gravityId) {
  const { cols, rows } = getLayout(layoutId);
  const { vertical, segments } = gravityPlan(layoutId, gravityId);
  const next = board.slice();
  for (let line = 0; line < (vertical ? cols : rows); line++) {
    const index = pos => vertical ? pos * cols + line : line * cols + pos;
    for (const { start, end, towardEnd } of segments) {
      if (towardEnd === null) continue;
      let dest = towardEnd ? end - 1 : start;
      const step = towardEnd ? -1 : 1;
      for (let pos = dest; pos >= start && pos < end; pos += step) {
        const value = board[index(pos)];
        if (value === null) continue;
        next[index(dest)] = value;
        dest += step;
      }
      while (dest >= start && dest < end) {
        next[index(dest)] = null;
        dest += step;
      }
    }
  }
  return next;
}

export function removePair(board, layoutId, stageIndex, [a, b]) {
  const next = board.slice();
  next[a] = null;
  next[b] = null;
  return applyGravity(next, layoutId, getStage(stageIndex).gravityId);
}

export function verifyWitness(layoutId, stageIndex, startBoard, witness) {
  if (!isBoard(startBoard, layoutId) || !Array.isArray(witness) ||
      startBoard.reduce((n, tile) => n + Number(tile !== null), 0) !== witness.length * 2) return false;
  let board = startBoard;
  for (const pair of witness) {
    if (!Array.isArray(pair) || pair.length !== 2 || !findLink(board, layoutId, pair[0], pair[1])) return false;
    board = removePair(board, layoutId, stageIndex, pair);
  }
  return board.every(tile => tile === null);
}
