# Giao diện An Phiêu Du

## Vai trò của từng màn hình

- Sân chơi ưu tiên nhân vật, địa hình, mục tiêu kế tiếp và vùng nguy hiểm. Máu, khí và tạm dừng ở rìa. Phần bản đồ chương và chi tiết trang bị nằm trong tạm dừng.
- Hội thoại dùng tranh nền, chân dung và một khung đọc rõ ràng. Đặt SKIP ở góc trên bên phải của khung, nút Tiếp ở cuối. Nếu thanh đầu khung có cả địa danh và độ khó, ghi rõ nhãn độ khó.
- Điều khiển cảm ứng chia theo hai tay. Nút di chuyển nằm bên trái. Các động tác nằm bên phải, với đòn thường có vị trí ổn định và đọc được khác biệt giữa móc, né, nhảy và tuyệt chiêu.
- Dùng chất liệu, màu và họa tiết từ thế giới của An như đồng đèn hiệu, dây thừng, gỗ sơn và ký hiệu của bến nước. Bảng và nút quan trọng cần nhận ra chức năng qua hình dáng, biểu tượng, độ tương phản và trạng thái bấm.

## Nghiên cứu tham khảo

Xem [hồ sơ nghiên cứu giao diện và nhịp chiến đấu](an-phieu-du-nghien-cuu-giao-dien.md) để biết từng khung hình tham chiếu, bài học áp dụng, phản biện và điều kiện nghiệm thu. Ưu tiên làm mẫu ở Bến Lạch trước khi nhân thiết kế sang năm vùng.

## Màn tựa, hội thoại và địa hình

- Màn tựa dùng tranh An và Linh tại Bến Lạch. Khi có tệp lưu, nút tiếp tục hiển thị chế độ, địa danh và số chặng. Bắt đầu lại cùng chế độ phải xác nhận vì sẽ ghi đè tiến độ.
- Hội thoại giữ SKIP ở góc phải của khung đọc. Có thể bấm nút Tiếp hoặc bấm phần văn bản khi không chọn chữ. Bấm vào tranh bên ngoài khung giữ nguyên câu. Nhật ký thoại chỉ hiển thị những câu đã đọc trong cảnh hiện tại.
- Màn tạm dừng hiển thị tranh vùng, mục tiêu và gợi ý hiện tại trước phần trang bị. Đóng bảng điều khiển bằng Escape trở về màn tạm dừng. Bản đồ năm vùng nằm trong mục Hành trình có thể mở khi cần.
- Bề mặt đi được nhận biết qua mép trên của bệ. Bến Lạch dùng gỗ, Chợ Dốc Cam dùng gạch nung, Rừng Trúc dùng đá xanh, Đèo Mây dùng phiến đá phủ tuyết và Mũi Hải Âu dùng đá vôi. Bệ và mặt đất lấy tọa độ từ dữ liệu màn như va chạm. Cảnh báo đòn nằm phía trên lớp địa hình.

### Nguồn và phản biện

- Dùng UI/UX Pro Max để đối chiếu thứ bậc thao tác và khoảng cách nút. Màu đồng, ngọc và tranh bến nước lấy từ bối cảnh của An. [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)
- Rà từ bàn phím với Tab và Escape. Màu viền focus đổi theo nền sáng của hội thoại. Đo bố cục ở chiều rộng 320, 360, 390, 667 và 844 px và thử hai đầu vào cùng lúc. [WCAG Focus Visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) · [WCAG Target Size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- Kiểm tra mở game từ điểm lưu và thử bấm phần tranh nhằm phát hiện việc mất câu thoại do bấm nhầm. Chân dung chỉ hiện sau khi trình duyệt giải mã ảnh.
- Chơi trực tiếp bằng Chromium từ điểm lưu Bến Lạch sang Chợ Dốc Cam. Kịch bản kiểm thử riêng chạy 15 chặng qua trận cuối và đến màn kết. So sánh chất lượng chiến đấu với Yan Long còn cần lượt chơi tay đầy đủ trên bản này.

## Kiểm tra trước khi chốt một thay đổi

- Chơi bằng tay qua các đoạn bị ảnh hưởng. Thử lúc đang đánh, giữa hội thoại, khi tạm dừng và khi trở về từ menu. Xem có mất thông tin cần thiết, nhảy cuộn hoặc che điểm neo hay không.
- Xem bố cục dọc và ngang. Đo vùng bấm và thử giữ di chuyển trong khi bấm nhảy, né hay móc. Ghi rõ đã thử trên máy thật hay chỉ ở kích thước cửa sổ điện thoại.
- Kiểm tra vùng cảnh báo khớp sát thương, phân biệt bằng dấu hình và chữ ngay cả khi màu sắc khó nhận ra. Kiểm tra cùng một cảnh với chế độ giảm chuyển động.
