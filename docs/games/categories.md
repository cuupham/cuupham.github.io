# Thể loại thư viện game

Tobirift dùng thứ tự và tên của [menu tiếng Việt trên Y8](https://vi.y8.com/categories/sports). [Thông báo của Y8 tháng 2/2026](https://ro.y8.com/newsroom/y8_updates_game_categories) giải thích cách phân nhóm. Đây là danh mục cho game Tobirift, không phải bản sao thư viện Y8.

- Sửa tên, thứ tự hoặc thêm danh mục ở data/game-categories.js. Mỗi game khai báo đúng một mã thể loại trong data/games.js. Xếp theo hoạt động chính, không theo độ tuổi suy ra từ đồ họa.
- Danh mục chưa có game vẫn có cùng trạng thái và đường dẫn như danh mục có game. Không kéo game từ nhóm khác vào cho đủ số lượng.
- Giữ legacyCategory của game hiện có để URL cũ vẫn hiện đúng nhóm lịch sử. Không gán trường này cho game mới chỉ để tăng kết quả của đường dẫn cũ.
- Sau khi đổi phân loại, chạy node scripts/build-game-category-pages.mjs rồi npm test để các nhãn và liên kết HTML không lệch dữ liệu.
