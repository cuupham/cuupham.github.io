/**
 * Keep vertical arrows spatial. Horizontal arrows follow the occupied cells in
 * row order, wrapping when needed so a sparse board remains one focus graph.
 */
export function nextOccupiedTile(board, columns, current, key) {
  if (current < 0 || current >= board.length) return -1;
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const step = key === 'ArrowUp' ? -columns : columns;
    for (let index = current + step; index >= 0 && index < board.length; index += step) {
      if (board[index] != null) return index;
    }
  } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const step = key === 'ArrowLeft' ? -1 : 1;
    for (let distance = 1; distance < board.length; distance += 1) {
      const index = (current + step * distance + board.length) % board.length;
      if (board[index] != null) return index;
    }
  }
  return -1;
}

export function isRepeatedGameActivation({ key, repeat, altKey, ctrlKey, metaKey }) {
  return key === 'Enter' && repeat && !altKey && !ctrlKey && !metaKey;
}
