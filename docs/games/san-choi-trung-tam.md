# Bố cục chơi trung tâm cho Tobirift

Rà `4a7a776`: cả 70 trang có vùng `.play-area`. Trong đó 46 game vẽ bằng DOM, 21 canvas khai báo kích thước và 3 canvas lấy kích thước từ JavaScript. Không ép toàn bộ cùng một tỷ lệ: bàn vuông, bàn cao, sân ngang và trò đọc câu hỏi có nhu cầu khác nhau.

Mẫu khung `game-stage.css` dùng opt-in `data-game-shell="center"`. HTML khai báo năm vùng `identity`, `primary`, `secondary`, `play` và `guide`; những ID đầu vào/đầu ra giữ nguyên. Khi màn đủ rộng, hai cột ngoài bằng nhau, nên **sân** ở chính giữa, không chỉ khung chứa. Điểm, giờ, thống kê phụ và hướng dẫn phân bổ vào phần có ích ở hai bên. Hành động chính ở ngay cạnh/dưới sân, không đứng sau toàn bộ hướng dẫn. Điện thoại xếp lại theo thứ tự đọc, không có bản sao HUD hoặc nút.

## Triển khai và kiểm chứng

- Mẫu phản xạ: Chụp ảnh và Câu cá dùng sân 688 px ở 1560 × 918, nút chạm lớn; Đào vàng chuyển hẳn sang lối thả móc, nên áp khung ở bản game thay thế, không nâng cấp màn canh kim.
- Bàn cao/vuông: 2048, Tetris, Sudoku, rồi Snake, Memory và Trượt số. Giới hạn chiều cao của sân vừa khung nhìn, không ép hình méo; ở Sudoku bảo toàn vùng bấm 44 px ngay cả khi cực hẹp cần cuộn bên trong bàn.
- Sân ngang có điều khiển: Ném bóng rổ, Phi ngựa, các game đua/nhảy. Không để công cụ góc/lực hoặc nút bấm ra ngoài vùng nhìn trong lúc đồng hồ đã chạy.
- Trò đọc và điều kiện riêng: Tìm chữ phải thấy cả bảng và danh sách từ; Ô ăn quan phải thấy chọn hướng ngay sau khi chọn ô; Dò mìn/Cờ caro giữ cuộn nội bộ có chủ đích. Ba quiz giữ lưới 2×2 và vùng thao tác trong khung.
- Kiểm thử tối thiểu 1560 × 918 và 390 × 844, sáng/tối; thử 320 px và ngang khi có điều khiển chạm. Đo **cả khi mới mở và sau Bắt đầu**, độ lệch tâm sân desktop, vùng bấm và cả một thao tác tính điểm thật. Cho hướng dẫn dài và game liên quan nằm dưới vùng đầu; không che thông tin cần để thực hiện lượt chơi.

### Cổng nghiệm thu tín hiệu trong ván

Không chốt chỉ từ ảnh màn Bắt đầu. Chạy ít nhất một lượt thật xuyên các trạng thái mở → chơi → chuyển pha → kết quả → chơi lại:

- **Thấy thời gian khi còn hành động được.** Nếu đếm giờ là một phần luật (cả pha ngắn như Đếm sao), đồng hồ nằm cạnh sân, hiện đúng thời gian còn lại và dừng ở đúng thời điểm chuyển pha. Cùng nguồn thời lượng, không lấy chữ hiển thị để tính luật. Test ngay trước/sau mốc ở màn nhỏ và kiểm tra sao/vật thể không bị đồng hồ che. Không gắn đồng hồ vào game không có hạn giờ.
- **Thấy phản ứng với thao tác.** Điểm, trạng thái, mục tiêu hoặc nhân vật phải thay đổi đúng hành động thực, kể cả khi điểm chưa đổi. Nơi chuyển động nói lên lực kéo hay hướng di chuyển, đo trước/giữa/sau lực kéo, không chỉ kiểm tra nút đã bấm hay dây đã dịch. Với giảm chuyển động, giữ thông tin phản hồi mà bỏ nhịp động không cần thiết.
- **Không đánh mất điều khiển khi đổi pha.** Bấm/chạm bằng tọa độ thật và dùng phím qua ít nhất một lượt thành công; đo các mục tiêu và thao tác dưới mép đầu trang dính ở 320, 390, màn ngang 640 và desktop. Kiểm tra tín hiệu và thao tác trên site sau khi merge, không chỉ trong ảnh hoặc bài test tự cuộn đến nút.
