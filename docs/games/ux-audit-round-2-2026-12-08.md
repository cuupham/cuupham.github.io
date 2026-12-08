# Tobirift Games · Audit vòng 2

Đối chiếu với bản PR #18 đang chạy, phản hồi trên màn hình desktop tối rộng khoảng 1560px, các trang chơi thật và mã của từng game. Vòng này ưu tiên lỗi người chơi gặp trực tiếp; không đụng đến truyện, bài viết hoặc kỷ lục đang lưu.

| Bề mặt | Bằng chứng trước sửa | Tiêu chí sau sửa |
| --- | --- | --- |
| Đường dẫn thể loại | “Trí tuệ” trong breadcrumb và badge của Đoán quốc gia là chữ tĩnh; bấm không lọc. | Cả breadcrumb và badge là link thật, mở đúng danh mục đã chọn và đưa người chơi tới bộ lọc/kết quả. Hoạt động với Enter, cuộn hẹp và nút Quay lại. |
| Đoán món ăn / Quốc gia / Con vật | Khung giữa 640px tại màn hình 1560px. Nút đáp án co theo tên, lệch cột và thừa khoảng trống; nhãn giờ xuống dòng làm số liệu không thẳng hàng. | Khung rộng theo màn hình desktop; cột cân nhau: bốn cột trên desktop rộng, hai cột trên màn hẹp; các đáp án có cùng kích thước trong mỗi câu, thống nhất tiêu đề, HUD và trục giá trị. Giữ cỡ chạm và không tràn ở 320–390px. Đoán món ăn minh họa đúng từng món ở tất cả đáp án theo một phong cách; không dùng hình làm điều kiện để hiểu đáp án. |
| Kéo co | Nút không nhỏ nhưng cần khoảng bốn lần bấm mỗi giây để theo kịp máy, giữ phím không có tác dụng. | Có cách kéo theo nhịp: mỗi lần bấm khởi động một đợt kéo. Chỉ dẫn lúc kéo/hồi sức bằng chữ, không thay đổi thành tích cổ điển. |
| Gõ trống | Phím/làn sử dụng được nhưng thiếu đếm vào và luyện chậm, điểm chưa cho biết người chơi gõ sớm hay muộn. | Chủ động chọn tốc độ luyện, đếm ba nhịp vào bài và phản hồi đúng/sớm/muộn/sai làn/bỏ lỡ. Tạm dừng khi đổi tab và tiếp tục khi người chơi sẵn sàng. Giữ nhịp và điểm bản thử thách; chế độ luyện không ghi kỷ lục. |
| Đua xe | Canvas 640×747 tại 1363×936, cách đáy nhìn 226px ở màn mở đầu. Chỉ phím hoặc vuốt, không có nút đổi làn dễ thấy. | Có nút trái/phải cạnh sân, ngoài phím và vuốt. Bố cục tính cả chiều cao, hiển thị làn hiện tại, tạm dừng rõ và không âm thầm tính tiến độ khi chuyển tab. |
| Đua thuyền | Có chạm vào làn rồi vuốt, nhưng không có nút trái/phải/tạm dừng rõ. Bản thử dễ lẫn với thành tích lưu khi rời trang nếu dùng chung vòng lặp. | Giữ chạm chọn làn, thêm nút tương đương và quản lý tạm dừng; giữ nguyên kỷ lục mét theo chế độ cổ điển. |

## Kiến trúc và đối chiếu

- Tham số thể loại `cat` lấy từ cùng một hợp đồng URL. Trang game lấy danh mục từ registry; không lệ thuộc chữ tiếng Việt bị chép lại trong breadcrumb.
- Phần phím/nút/vuốt và tạm dừng của hai game đua dùng chung adapter ở `src/features/shared/lane-controls.js`. Vị trí, tốc độ, hình học va chạm, độ khó và schema kỷ lục vẫn do từng game quản lý.
- Quiz tiếp tục cùng engine theo từng bộ câu hỏi. Hình đáp án là biểu diễn của cùng một phương án được xáo ngẫu nhiên, không phải điểm quyết định đúng/sai. Kiểm tra toàn bộ từ danh sách món tới ảnh tương ứng, kể cả tên dài.
- [PlayStation: Tap, Hold và Toggle trong The Last of Us Part II](https://www.playstation.com/en-gb/games/the-last-of-us-part-ii/accessibility/) là ví dụ về việc cung cấp cách tương đương thay bấm liên tục; Tobirift dùng thao tác theo đợt thay ép giữ.
- [Bandai Namco: Taiko Improvement Support](https://www.bandainamcoent.com/news/taiko-no-tatsujin-rhythm-festival-free-dondon-update) tách luyện kỹ năng khỏi chơi chính. [Fortnite Festival: Tune-up](https://www.epicgames.com/help/c-44153013/a16638164) và [osu!: Accuracy](https://osu.ppy.sh/wiki/en/Gameplay/Accuracy) cho thấy vai trò của tín hiệu thời điểm; thay đổi này không tự nhận là hiệu chuẩn âm thanh/video.
- [Mario Kart World: tùy chọn điều khiển](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68611/p/1095/c/950) và [Forza Motorsport: hỗ trợ người chơi](https://support.forza.net/hc/en-us/articles/46524064744851-Forza-Motorsport-Accessibility-Support) là mốc để đánh giá đầu vào và hỗ trợ tùy chọn, không sao chép luật. [Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) giúp dừng có chủ đích thay vì phụ thuộc việc trình duyệt làm chậm tab nền.

## Cổng kiểm tra

Kiểm tra ảnh chụp tối 1560×918 và điện thoại 320–390px; click/Enter mở đúng danh mục, bốn đáp án đều và có ảnh; thử một thao tác bằng chạm và bằng phím; kiểm tra hết ván, quay lại, tạm dừng/tiếp tục và cách ly localStorage giữa hai chế độ. Review diff cùng CI trước khi merge. Tiếp theo ưu tiên chạm rõ ràng cho các game phản xạ thiếu điều khiển rời, chất lượng hình ở những quiz chưa có bộ minh họa riêng và kiểm tra thật trên thiết bị nếu có.
