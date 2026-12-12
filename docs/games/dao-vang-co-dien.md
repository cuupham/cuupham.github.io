# Đào vàng cổ điển trên Tobirift

Bản viết mới thay bản Đào vàng trước tại `/games/dao-vang.html`. Đường dẫn cũ `/dao-vang.html`, mục trong danh sách Game và giao diện chung của Tobirift được giữ nguyên.

## Phạm vi và khác biệt

Tham chiếu hành vi từ [Đào vàng cổ điển trên Game24h](https://game24h.net/1281-dao-vang-co-dien.html). Chơi trực tiếp thấy qua màn 13 và sang màn 14; màn 15 trở đi chưa trực tiếp chơi trên bản tham chiếu. Công thức và vòng lặp sau màn 10 cũng đối chiếu tĩnh riêng. Đây không phải bản sao của Game24h: mã game, bố cục, hình trong mỏ và âm thanh đều tự tạo. Ảnh bìa có sẵn của Tobirift vẫn được dùng trong danh sách game; game không cần iframe, đăng nhập hoặc request đến Game24h.

- Mỗi màn có 60 giây. Móc bắt vật chạm đầu tiên; vật nặng kéo lâu. Tiền chỉ tính khi đã đưa vật lên và ghi vào quỹ. Nếu đến hạn trong lúc đang ghi điểm, lượt hết trước; nút **Chốt màn** cũng chỉ xét tiền đã ghi. Khoảng ghi tiền là 150 ms; bấm thả trong khoảng này sẽ xếp một lần thả ngay sau khi ghi, không bắt người chơi bấm lại.
- Tiền cộng dồn trừ tiền mua đồ. Đủ chỉ tiêu thì mở cửa hàng, thiếu thì có thể chơi lại từ màn 1. Có 10 nhóm × 3 biến thể mỏ mới, không có màn chiến thắng giả ở màn 10. Chỉ tiêu dùng `5 × (27n² + 28n + 75)`; biến thể chọn riêng với tiền túi và hàng cửa tiệm.
- Các món xuất hiện và đổi giá theo màn. Không cho mua quá số dư, không bắt giữ lại một khoản tiền tối thiểu. Thuốc nổ giữ qua màn, các hiệu ứng khác chỉ dùng trong một màn. Túi rút phần thưởng ngay khi dựng mỏ; TNT trên bản đồ phá các vật trong vùng, có thể kích nổ thùng TNT gần đó. Đây là luật của bản Tobirift, không khẳng định mọi biên trùng bản tham chiếu.
- Chạm mỏ/↓/Space để thả móc; nút Thuốc nổ, vuốt lên hoặc ↑ để bỏ vật đang kéo. Có nút tạm dừng, Esc/P và tự dừng khi chuyển tab. Màn hình nhỏ dùng HUD và nút HTML; canvas chỉ vẽ sa bàn.
- Kỷ lục bản mới lưu bằng khóa riêng. Kỷ lục classic cũ vẫn còn và được hiện riêng trên trang nếu có. Giữ tùy chọn âm thanh cũ; không lưu ván đang chơi.

## Kiểm tra

`npm run check:gold-miner` chạy kiểm thử Node: 30 bố cục, các mốc chỉ tiêu, chuyển nhóm, ưu tiên va chạm, nổ và hủy điểm, rút túi, tồn kho/giá cửa hàng, tạm dừng, replay ở 30/60/120 FPS và lượt mô phỏng hợp lệ qua màn 11. Mô phỏng có seed là kiểm engine, không thay cho người chơi thật trên trình duyệt.

Chạy `npm ci && npm test` cho toàn bộ kiểm tra Tobirift. Sau đó mở đúng route bằng `npm run preview`: thử Bắt đầu → Xuống mỏ → kéo/ghi tiền → Tạm dừng/Tiếp tục → Chốt màn → chơi lại hoặc mua đồ/sang màn. Kiểm theme, bàn phím, hiển thị điện thoại và đường dẫn chuyển hướng. Không thêm Playwright.
