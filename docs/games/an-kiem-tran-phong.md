# Ấn Kiếm: Trấn Phong

Game hành động 2D cuộn cảnh, chiến dịch một người có mở đầu, lựa chọn giữa hồi và đoạn kết. Khán giả chơi để đọc thế đánh, kiểm soát khoảng cách, dùng linh lực đúng lúc và mở đường qua từng cuộc chạm trán. Không dùng tên, mã, tạo hình, âm nhạc hay màn chơi của trò tham chiếu.

## Lấy gì từ trò tham chiếu

[Creetor trên Steam](https://store.steampowered.com/app/2615380/) mô tả game cuộn cảnh, combo, tăng kỹ năng theo tiến độ và lưu tự động. [Victboy trên Newgrounds](https://www.newgrounds.com/portal/view/490503) xác nhận bản 2 mở rộng điều khiển, combo, chiêu, địch và màn chơi. Bản Tobi mượn cấu trúc chiến dịch và cảm giác điều khiển, không nhắm sao chép số màn hay chế độ hai người của tuyển tập.

## Chiến dịch

| Hồi | Diễn biến | Thử thách |
| --- | --- | --- |
| Làng Sương | Kiếm sĩ Linh trở về khi ấn trên núi tắt; phát hiện bóng gió chặn đường cứu người. | Bốn đợt giao tranh, dạy di chuyển, đánh và đọc dấu báo đòn ngay trong cuộc chơi. |
| Cầu Nguyệt | Linh biết kết giới từng bảo vệ thung lũng nay giữ cả luồng gió bên trong. | Bốn đợt phối hợp địch áp sát với địch tầm xa, buộc người chơi đổi vị trí. |
| Đỉnh Trấn Phong | Người gác ấn nhầm Linh là mối đe dọa. Vượt được lời thử sức, Linh mở lại luồng gió và đưa dân làng về. | Lính tinh nhuệ và trùm hai pha với dấu báo khác nhau; màn kết, tổng kết, chơi lại. |

Tại cột mốc, chọn một ấn: **Bền sức** tăng HP và hồi phục, **Tụ khí** hồi linh lực nhanh hơn hoặc **Lướt gió** giảm hồi chiêu lướt. Hiển thị đánh đổi trước khi chọn; độ khó không khóa bất kỳ lựa chọn nào.

## Điều khiển và phản hồi

- Di chuyển ngang và theo chiều sâu, nhảy, lướt, đỡ theo hướng, chuỗi đòn thường và kỹ năng dùng linh lực. Bố trí nút cụ thể phải khớp bảng điều khiển trong game.
- Bàn phím và cảm ứng đa điểm cho phép giữ hướng đồng thời thao tác. Nút chạm ít nhất 44 px. Hủy input đang giữ khi mất tiêu điểm, tạm dừng hoặc bị hủy chạm.
- HUD HP, linh lực và tiến độ nằm trong khung; sân không bị che bởi HUD hoặc cột công cụ. Cốt truyện và bảng nâng cấp thay sân khi chưa giao tranh. Ngoài khung chỉ có giới thiệu và liên kết game khác nếu hữu ích.
- Hộ vệ áp sát, bóng gió tầm xa và địch có khiên phải có hình dáng/dấu báo phân biệt. Giảm chuyển động tắt rung và hiệu ứng thừa, không xóa tín hiệu báo đòn. Âm thanh có nút tắt.

## Kiến trúc và nghiệm thu

Dữ liệu chương, địch và lựa chọn nâng cấp tách khỏi bước mô phỏng cố định. Bộ vẽ chỉ đọc trạng thái, giữ một vòng vẽ khi chơi. Lưu cục bộ có phiên bản và kiểm tra dữ liệu; thử lại khôi phục checkpoint, không giữ trạng thái đòn dở. Ẩn tab thì tạm dừng, trở lại phải chủ động tiếp tục.

Chỉ phát hành khi đi được cả ba hồi đến đoạn kết, đánh bại đủ hai pha trùm, chết rồi thử lại đúng mốc, tải lại vẫn tiếp tục đúng tiến độ, và nút đi/đánh/lướt phối hợp được bằng cảm ứng. Kiểm khung 320×700, 568×320, 640×360 và desktop, kiểm Pause/Resume và reduced motion. Không thêm Playwright vào CI. Chế độ co-op không thuộc bản đầu.
