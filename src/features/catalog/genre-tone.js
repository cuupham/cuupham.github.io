// Màu chip thể loại: mỗi thể loại một tông (0..5), tính quyết định từ tên
// thể loại nên truyện mới — kể cả thể loại mới — tự có màu mà không cần
// sửa tay. Tông map sang --genre-hue trong assets/styles/stories.css.
const GENRE_TONE_COUNT = 6;

export function genreTone(theLoai) {
  if (typeof theLoai !== 'string' || theLoai.length === 0) return 0;
  let hash = 0;
  for (const ch of theLoai) hash = (hash * 31 + ch.codePointAt(0)) % 997;
  return hash % GENRE_TONE_COUNT;
}

export function genreToneClass(theLoai) {
  return `genre-chip--tone-${genreTone(theLoai)}`;
}
