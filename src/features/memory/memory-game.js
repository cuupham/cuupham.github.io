/**
 * Logic thuần của game Lật thẻ nhớ: 8 cặp thẻ, xáo bằng Fisher–Yates.
 * Không phụ thuộc DOM để có thể kiểm tra bằng node.
 */

export const SYMBOLS = ['star', 'flower', 'moon', 'heart', 'sun', 'diamond', 'clover', 'bolt'];
export const PAIR_COUNT = 8;

/** Xáo một mảng tại chỗ (Fisher–Yates), trả về chính mảng đó. */
export function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/** Tạo bộ bài 16 thẻ: mỗi biểu tượng xuất hiện đúng 2 lần, đã xáo. */
export function buildDeck() {
  return shuffle(SYMBOLS.flatMap(symbol => [{ symbol }, { symbol }]));
}
