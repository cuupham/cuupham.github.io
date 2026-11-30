// Hằng dùng chung giữa các game — mỗi giá trị chỉ định nghĩa ở đây.

// Ngưỡng vuốt tối thiểu (px) để nhận một lần vuốt đổi hướng/trượt ô.
// Cả ba game chạm (rắn, Tetris, 2048) dùng cùng độ nhạy.
export const SWIPE_MIN_PX = 24;

// Key localStorage lưu kỷ lục của một game: 'tobirift-<game>-best'.
export const bestKey = (gameId) => `tobirift-${gameId}-best`;
