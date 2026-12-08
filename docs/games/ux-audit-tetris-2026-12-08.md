# Audit Tetris: thấy bàn và thao tác chính ngay khi mở

Trên bản gốc `4a7a776`, Chromium ở 1560 × 918 đo bàn tại y=633–1202, còn nút Bắt đầu ở y=954–1014. Ở 390 × 844, bàn ở y=758–1282 và nút ở y=1061–1113. Bấm nút qua cuộn có thể đưa chính các điều khiển hoặc thống kê ra khỏi vùng nhìn. Màn hẹp 320 × 700 chưa thấy phần nào của bàn ngay lúc mở.

- Màn rộng dùng cột bên cho điểm, chế độ và nút thay vì xếp tất cả trên bàn. Bàn 10 × 20 vẫn đúng tỉ lệ; chiều cao theo viewport để thấy cả đỉnh và đáy.
- Điện thoại ưu tiên bàn, Bắt đầu, điểm và cụm nút trong khung nhìn. Dùng [44 × 44 CSS px của WCAG Target Size (Enhanced)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) làm mục tiêu vùng bấm điều khiển; tránh co chữ hoặc đặt chế độ/luật chi tiết trước bàn.
- Giữ phép dịch, xoay và rơi nhanh riêng như [cách điều khiển Tetris chính thức](https://play.tetris.com/games/). Không đổi luật, tốc độ, hình bóng, lưu kỷ lục, cách tạm dừng hoặc chế độ Luyện tập riêng của Tetris.
