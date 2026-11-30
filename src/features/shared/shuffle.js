// Xáo mảng tại chỗ (Fisher–Yates), trả về chính mảng đó.
// `random` chèn được từ ngoài để test có thể truyền hàm cố định.
export function shuffle(array, random = Math.random) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
