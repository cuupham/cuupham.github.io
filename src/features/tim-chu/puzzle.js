import { wordKey } from './word-bank.js';

export const SIZE = 8;
export const STAGES = Object.freeze([
  Object.freeze({ wordCount: 3, seconds: 75, diagonal: false, reverse: false }),
  Object.freeze({ wordCount: 4, seconds: 95, diagonal: true, reverse: false }),
  Object.freeze({ wordCount: 5, seconds: 110, diagonal: true, reverse: true }),
]);

const FORWARD = [[0, 1], [1, 0]];
const DIAGONAL = [[1, 1], [1, -1]];
const BACKWARD = [[0, -1], [-1, 0]];
const ALPHABET = Array.from('AĂÂBCDĐEÊGHIKLMNOÔƠPQRSTUƯVXY');
const SEARCH_LIMIT = 12;
const INSIDE = n => n >= 0 && n < SIZE;
const IS_LATIN_LETTER = /^(?=\p{Letter}+$)\p{Script=Latin}+$/u;

function randomIndex(rng, count) {
  const sample = rng();
  if (!(sample > 0)) return 0;
  return Math.min(count - 1, Math.floor(sample * count));
}

function shuffle(values, rng) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = randomIndex(rng, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function usableWords(theme) {
  if (!theme || typeof theme.name !== 'string' || !Array.isArray(theme.words)) {
    throw new TypeError('Tìm chữ cần chủ đề có tên và danh sách từ.');
  }
  const seen = new Set();
  const words = [];
  for (const label of theme.words) {
    if (typeof label !== 'string') continue;
    const key = wordKey(label);
    const characters = Array.from(key);
    if (characters.length < 3 || characters.length > SIZE) continue;
    if (!IS_LATIN_LETTER.test(key) || seen.has(key)) continue;
    seen.add(key);
    words.push({ label: label.normalize('NFC').trim(), key, characters });
  }
  return words;
}

function chooseWords(stage, theme, rng) {
  const pool = shuffle(usableWords(theme), rng);
  if (pool.length < stage.wordCount) throw new RangeError('Chủ đề không đủ từ hợp lệ.');

  const chosen = [];
  const available = predicate => pool.filter(word => !chosen.includes(word) && predicate(word));
  const take = (predicate, count = 1) => chosen.push(...available(predicate).slice(0, count));
  if (!stage.diagonal) {
    take(word => word.characters.length <= 6, stage.wordCount);
  } else {
    // A short diagonal leaves enough whole rows to keep the emergency layout
    // playable even when repeated random choices defeat the normal search.
    take(word => word.characters.length <= SIZE - stage.wordCount + 1);
    if (!chosen.length) {
      chosen.push(pool.reduce((shortest, word) =>
        word.characters.length < shortest.characters.length ? word : shortest));
    }
    if (stage.reverse) take(word => word.characters.length >= 6, 2);
  }
  take(() => true, stage.wordCount - chosen.length);

  const diagonal = stage.diagonal ? chosen[0] : null;
  const reverse = stage.reverse
    ? chosen.filter(word => word !== diagonal).reduce((longest, word) =>
      word.characters.length > longest.characters.length ? word : longest)
    : null;
  return shuffle(chosen, rng).map(word => ({
    ...word, diagonal: word === diagonal, reverse: word === reverse,
  }));
}

function makePath(row, col, dy, dx, size) {
  return Array.from({ length: size }, (_, index) => (
    (row + index * dy) * SIZE + col + index * dx
  ));
}

function candidatePaths(size, directions) {
  const paths = [];
  for (const [dy, dx] of directions) {
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        if (!INSIDE(row + (size - 1) * dy) || !INSIDE(col + (size - 1) * dx)) continue;
        paths.push(makePath(row, col, dy, dx, size));
      }
    }
  }
  return paths;
}

function placeWords(chosen, rng) {
  // Place the most constrained clues first, then the longest remaining clues.
  const candidates = chosen.map((word, index) => ({
    index,
    weight: word.diagonal ? 2 : word.reverse ? 1 : 0,
    size: word.characters.length,
    paths: candidatePaths(word.characters.length,
      word.diagonal ? DIAGONAL : word.reverse ? BACKWARD : FORWARD),
  })).sort((a, b) => b.weight - a.weight || b.size - a.size);

  for (let attempt = 0; attempt < SEARCH_LIMIT; attempt += 1) {
    const occupied = new Set();
    const paths = [];
    for (const candidate of candidates) {
      const available = candidate.paths.filter(path => path.every(index => !occupied.has(index)));
      if (!available.length) break;
      const path = available[randomIndex(rng, available.length)];
      paths[candidate.index] = path;
      path.forEach(index => occupied.add(index));
    }
    if (occupied.size === chosen.reduce((sum, word) => sum + word.characters.length, 0)) return paths;
  }
  return fallbackPaths(chosen, rng);
}

function fallbackPaths(chosen, rng) {
  // Full separate rows guarantee no lost word, regardless of the RNG.
  // Keep the intended diagonal unless the supplied vocabulary makes it
  // longer than the space left by the other rows.
  const paths = [];
  const diagonalIndex = chosen.findIndex(word => word.diagonal);
  const diagonalLength = chosen[diagonalIndex]?.characters.length ?? 0;
  const canKeepDiagonal = diagonalLength > 0 && SIZE - diagonalLength >= chosen.length - 1;
  const startRow = canKeepDiagonal ? randomIndex(rng, SIZE - diagonalLength + 1) : 0;
  const reserved = new Set();
  if (canKeepDiagonal) {
    const col = randomIndex(rng, SIZE - diagonalLength + 1);
    paths[diagonalIndex] = makePath(startRow, col, 1, 1, diagonalLength);
    for (let row = startRow; row < startRow + diagonalLength; row += 1) reserved.add(row);
  }
  const rows = shuffle(Array.from({ length: SIZE }, (_, row) => row)
    .filter(row => !reserved.has(row)), rng);
  chosen.forEach((word, index) => {
    if (paths[index]) return;
    const len = word.characters.length;
    const row = rows.pop();
    const col = randomIndex(rng, SIZE - len + 1);
    paths[index] = word.reverse ? makePath(row, col + len - 1, 0, -1, len)
      : makePath(row, col, 0, 1, len);
  });
  return paths;
}

export function makePuzzle(stageIndex, theme, rng = Math.random) {
  const stage = Number.isInteger(stageIndex) ? STAGES[stageIndex] : null;
  if (!stage) throw new RangeError('Màn Tìm chữ không hợp lệ.');
  const chosen = chooseWords(stage, theme, rng);
  const paths = placeWords(chosen, rng);
  const letters = Array(SIZE * SIZE).fill('');
  const filler = [...ALPHABET];
  const words = chosen.map(({ characters, label, key }, index) => {
    const path = paths[index];
    path.forEach((cell, offset) => { letters[cell] = characters[offset]; });
    filler.push(...characters);
    return { label, key, path };
  });
  return { letters: letters.map(letter => letter || filler[randomIndex(rng, filler.length)]), words, theme };
}
