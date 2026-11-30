/**
 * Logic thuần của game Lật thẻ nhớ: xáo bằng Fisher–Yates.
 * Không phụ thuộc DOM để có thể kiểm tra bằng node.
 */
import { shuffle } from '../shared/shuffle.js';

/**
 * Registry biểu tượng: mỗi biểu tượng gom SVG + nhãn hiển thị ở một chỗ.
 * Trang game suy danh sách biểu tượng từ registry này, không khai báo
 * riêng một danh sách khác rồi đồng bộ bằng tay.
 */
export const SYMBOL_META = {
  star: {
    label: 'Ngôi sao',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>',
  },
  flower: {
    label: 'Bông hoa',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="7" r="3.2"/><circle cx="17" cy="12" r="3.2"/><circle cx="12" cy="17" r="3.2"/><circle cx="7" cy="12" r="3.2"/></g><circle cx="12" cy="12" r="2.2" fill="#fff" fill-opacity=".45"/></svg>',
  },
  moon: {
    label: 'Mặt trăng',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 13.5A8.5 8.5 0 0 1 10.5 4 8.5 8.5 0 1 0 20 13.5z"/></svg>',
  },
  heart: {
    label: 'Trái tim',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
  },
  sun: {
    label: 'Mặt trời',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="4.9" y1="4.9" x2="7" y2="7"/><line x1="17" y1="17" x2="19.1" y2="19.1"/><line x1="19.1" y1="4.9" x2="17" y2="7"/><line x1="7" y1="17" x2="4.9" y2="19.1"/></g></svg>',
  },
  diamond: {
    label: 'Viên kim cương',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon fill="currentColor" points="12,3 20,12 12,21 4,12"/></svg>',
  },
  clover: {
    label: 'Cỏ ba lá',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="7" r="3.4"/><circle cx="17" cy="12" r="3.4"/><circle cx="12" cy="17" r="3.4"/><circle cx="7" cy="12" r="3.4"/></g><line x1="12" y1="15" x2="12" y2="22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  },
  bolt: {
    label: 'Tia sét',
    svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon fill="currentColor" points="13,2 5,13 11,13 10,22 19,10 13,10"/></svg>',
  },
};

export const SYMBOLS = Object.keys(SYMBOL_META);
// Số cặp = số biểu tượng trong registry (không khai báo riêng một số khác).
export const PAIR_COUNT = SYMBOLS.length;

/** Tạo bộ bài: mỗi biểu tượng xuất hiện đúng 2 lần, đã xáo. */
export function buildDeck() {
  return shuffle(SYMBOLS.flatMap(symbol => [{ symbol }, { symbol }]));
}
