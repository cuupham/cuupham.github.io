const { test, expect } = require('@playwright/test');

function seeded(seed) {
  let value = seed;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function direction(path, size) {
  return [
    Math.floor(path[1] / size) - Math.floor(path[0] / size),
    (path[1] % size) - (path[0] % size),
  ];
}

function validatePuzzle(puzzle, theme, size, count, wordKey) {
  expect(puzzle.theme).toBe(theme);
  expect(puzzle.letters).toHaveLength(size * size);
  expect(puzzle.words).toHaveLength(count);
  expect(new Set(puzzle.words.map(word => word.key)).size).toBe(count);
  const occupied = new Set();
  for (const { label, key, path } of puzzle.words) {
    expect(key).toBe(wordKey(label));
    expect(label).toBe(label.normalize('NFC'));
    expect(path.map(index => puzzle.letters[index]).join('')).toBe(key);
    expect(path).toHaveLength(Array.from(key).length);
    const [dy, dx] = direction(path, size);
    expect(dy || dx).not.toBe(0);
    expect(Math.max(Math.abs(dy), Math.abs(dx))).toBe(1);
    path.forEach((index, offset) => {
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(size * size);
      expect(occupied.has(index)).toBe(false);
      expect(Math.floor(index / size)).toBe(Math.floor(path[0] / size) + dy * offset);
      expect(index % size).toBe((path[0] % size) + dx * offset);
      occupied.add(index);
    });
  }
  expect(puzzle.letters.every(letter => letter && letter === letter.normalize('NFC'))).toBe(true);
}

test('Tìm chữ stages grow in vocabulary length and direction without losing any seeded answer', async () => {
  const { SIZE, STAGES, makePuzzle } = await import('../src/features/tim-chu/puzzle.js');
  const { THEMES, wordKey } = await import('../src/features/tim-chu/word-bank.js');
  expect(STAGES.map(({ wordCount, seconds }) => [wordCount, seconds])).toEqual([[3, 75], [4, 95], [5, 110]]);
  for (const theme of THEMES) {
    const offerings = new Set();
    for (const seed of [1, 5, 109, 173, 263]) {
      for (let stage = 0; stage < STAGES.length; stage += 1) {
        const puzzle = makePuzzle(stage, theme, seeded(seed));
        validatePuzzle(puzzle, theme, SIZE, STAGES[stage].wordCount, wordKey);
        const axes = puzzle.words.map(word => direction(word.path, SIZE));
        const diagonals = axes.filter(([dy, dx]) => dy !== 0 && dx !== 0);
        const reversals = axes.filter(([dy, dx]) => dy < 0 || (dy === 0 && dx < 0));
        if (stage === 0) {
          expect(diagonals).toHaveLength(0);
          expect(puzzle.words.every(word => word.key.length <= 6)).toBe(true);
          offerings.add(puzzle.words.map(word => word.key).sort().join('/'));
        } else {
          expect(diagonals).toHaveLength(1);
        }
        expect(reversals).toHaveLength(stage === 2 ? 1 : 0);
        if (stage === 2) expect(puzzle.words.filter(word => word.key.length >= 6).length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(offerings.size).toBeGreaterThan(1);
  }
});

test('Tìm chữ guarantees disjoint paths even for extreme RNG and a vocabulary of only full-length words', async () => {
  const { SIZE, STAGES, makePuzzle } = await import('../src/features/tim-chu/puzzle.js');
  const { wordKey } = await import('../src/features/tim-chu/word-bank.js');
  // A full-length diagonal makes a full-length straight word disjoint
  // impossible: this must safely take the bounded-placement fallback.
  const theme = { name: 'Dự phòng', words: ['Ábcdefgh', 'Bbcdefgh', 'Cbcdefgh', 'Dbcdefgh', 'Đbcdefgh'] };
  for (const constant of [0, 1, NaN]) {
    const puzzle = makePuzzle(2, theme, () => constant);
    validatePuzzle(puzzle, theme, SIZE, STAGES[2].wordCount, wordKey);
    expect(puzzle.words.some(word => word.key.startsWith('Đ'))).toBe(true);
    expect(puzzle.words.some(word => direction(word.path, SIZE)[1] < 0)).toBe(true);
  }
});

test('Tìm chữ coalesces equivalent NFC keys and filters malformed entries', async () => {
  const { makePuzzle } = await import('../src/features/tim-chu/puzzle.js');
  const theme = { name: 'Tiếng Việt', words: [
    'Đồi cao', 'Đồi cao'.normalize('NFD'), 'Núi đá', 'Bình minh', 'x!', 'ЯЯЯ', 'AB12', null,
  ] };
  const puzzle = makePuzzle(0, theme, seeded(7));
  expect(puzzle.words.map(word => word.key).sort()).toEqual(['BÌNHMINH', 'NÚIĐÁ', 'ĐỒICAO'].sort());
  expect(() => makePuzzle(3, theme)).toThrow(RangeError);
  expect(() => makePuzzle(2, theme)).toThrow(RangeError);
  expect(() => makePuzzle(0, {})).toThrow(TypeError);
});
