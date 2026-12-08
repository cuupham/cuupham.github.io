# Audit game vòng 4: Phi ngựa trên điện thoại (08/12/2026)

Trước đây, trên cùng một vùng chơi, chạm để tăng tốc và vuốt lên để nhảy. Hai hành động đều cần canh thời điểm nhưng không có nút riêng, và vạch nhịp nằm sau thanh công cụ lẫn hướng dẫn. Ở màn hình hẹp người chơi phải nhìn xa khỏi rào để theo dõi nhịp.

- Đặt hai nút đều nhau ngay cạnh đường đua và đưa vạch nhịp về gần nút. Mỗi nút rộng, cao ít nhất 48 CSS px, cách nhau ít nhất 8 CSS px. Mốc này lấy cảm hứng từ [khuyến nghị 48 dp của Android](https://support.google.com/accessibility/android/answer/7101858), không quy đổi dp sang CSS px; [WCAG 2.2 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum) là ngưỡng tối thiểu, không phải mục tiêu cho hai thao tác cần bấm nhanh.
- Giữ chạm/vuốt và Space/↑/W làm lựa chọn song song. Nút dùng chung hàm xử lý hiện có nên không tính lại nhịp, vật lý, điểm hay cách lưu kỷ lục.
- Kiểm thử Chromium với màn hình chạm 320 × 680: bấm đúng nhịp thật, nhảy qua rào thật và không mất mạng. Kiểm thử thêm bàn phím và thao tác chạm đường đua.
