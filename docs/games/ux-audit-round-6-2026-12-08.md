# Audit game vòng 6: khung chơi và minh họa (08/12/2026)

## Phát hiện

- Rà 70 trang game trên Chromium ở 390 × 700: không phát hiện ảnh DOM hoặc yêu cầu ảnh bị lỗi ở bản gốc. Đó không đồng nghĩa mọi game đã có hình phù hợp: vật thể ở Chụp ảnh, Nhớ hình và Đếm nhanh phụ thuộc emoji của thiết bị; ba loại cá ít khác nhau nếu chỉ nhìn hình dáng; vùng vàng và đá khác nhau chủ yếu bằng màu.
- Mẫu desktop 1560 × 918 và điện thoại 390 × 844: thư viện đã có bìa minh họa, nhưng quiz đang chơi còn giống biểu mẫu vì thống kê và gợi ý đẩy hàng đáp án cuối khỏi màn hình. Phi ngựa đặt cảnh đẹp trong khung 640 px, quá hẹp trên desktop rộng.
- Không thay hình ảnh chỉ vì dùng CSS/canvas. Trò đếm chữ/số, ghi nhớ ký hiệu hoặc màu có thể giữ biểu diễn chủ đích. Hình mới nên cho người chơi nhận biết, học từ đáp án hoặc bấm đúng hơn.

## Đợt xử lý

- Ba quiz: gộp điểm, vòng, thời gian và kỷ lục vào một dải trên khung chơi; đưa cả bộ câu hỏi và bốn đáp án vào tầm nhìn trước khi bắt đầu đếm giờ. Giữ lưới 2×2, thao tác bàn phím và màn kết quả duy nhất. Giữ mặt bấm ít nhất 48 px trong các mẫu kiểm thử.
- Bộ SVG mở màn cho ba chủ đề, 20 hình lựa chọn con vật cùng khung 240 × 144. Một mã hình gắn với mỗi câu trong dữ liệu; ảnh luôn thay cùng nhãn, không dùng emoji máy để đoán hình.
- Đoán quốc gia chỉ hiện cờ sau khi xác nhận hoặc hết giờ: một số gợi ý đã nhắc đến quốc kỳ. Lấy ý tưởng phản hồi bằng hình từ [Globle](https://globle-game.com/?external=true), không sao chép cơ chế đoán khoảng cách. Cờ được phục vụ cùng site, có nguồn và giấy phép trong thư mục tài sản.
- Phi ngựa: mở đường đua lên khoảng 992 px ở 1560 × 918, giữ tỷ lệ canvas và căn chung các mép. Kiểm tra cả dọc, ngang và toàn màn hình; không đổi điểm và vật lý.
- Chụp ảnh: thay thỏ emoji bằng SVG trong cùng vùng ngắm. Nhớ hình/Đếm nhanh dùng chung bộ hình vật thể; số lượng, tên đọc và điểm không đổi.
- Câu cá và Đào vàng: thêm dấu phân biệt bằng hình dáng, không chỉ màu; giữ các vùng và luật ghi điểm hiện có.
