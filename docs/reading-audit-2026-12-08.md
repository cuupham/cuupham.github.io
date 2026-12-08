# Rà trải nghiệm đọc Tobirift — 08/12/2026

Mốc mã nguồn: main `fb64b67` (18 truyện, 4.970 chương, 108 bài viết). Phạm vi: danh mục và mã điều hướng, màn chi tiết, màn đọc và dữ liệu dùng chung. Bản live được kiểm đại diện trên trình duyệt cloud desktop; không phải đọc từng chương/bài hoặc kiểm trên điện thoại thật.

## Kết quả và xử lý

| Bề mặt | Bằng chứng / nguyên nhân | Đợt này |
| --- | --- | --- |
| Kho truyện: lọc và Back | Chọn Hoàn thành: 17/18. Back vẫn giữ 17 và ghi ngược bộ lọc vào URL. Hàm khôi phục chỉ gán trường có tham số. | URL luôn quyết định đủ ba trường; khi không có tham số, trở về mặc định. |
| Chi tiết truyện: điều hướng | Nút Kho truyện mặc định đi về danh sách không lọc. | Giữ từ khóa, bộ lọc và trang từ danh mục cùng trang web; mở thẳng vẫn dùng link gốc. |
| Chi tiết truyện: trạng thái đã đọc | Làng Không mở 14 tập và 420 link chương; cách cũ lặp đọc/parse cùng key cho từng chương. Kiểm với 420 dấu Đã đọc: 420 lần xuống một, giữ nguyên trạng thái. | Đọc một lần rồi tra Set. Không đổi thứ tự tập hoặc ẩn chương ở đợt này. |
| Bài viết: tìm và quay lại | Tìm không dấu qua tiêu đề/mô tả hoạt động; link ← Bài viết đặt cứng, làm mất từ khóa và thứ tự. Back trong danh mục còn phụ thuộc bản sửa engine điều khiển ở PR game. | Nút quay lại giữ URL của danh mục; hàm dùng chung với Truyện. |
| Màn đọc bài: mục lục | Mở trực tiếp hoặc tải lại fragment ở mục Ghi chú bài Sudoku không cuộn tới mục; tiêu đề tạo sau khi nạp module. | Cuộn tới đích sau khi nội dung hiện; nguyên liên kết và tiêu đề. |
| Màn đọc bài: hình minh họa | 108/108 bài có `.image-slot` chỉ chứa chú thích, chưa có hình trong nguồn. Khung trống hiện công khai trên bài Sudoku. | Không render khung chưa có hình; giữ nội dung biên tập trong nguồn. |

## Đợt tiếp theo

1. **Truyện dài:** chia mục lục theo tập hiện tại, tìm số chương và mở từng tập khi cần; giữ khả năng tới chương 1 và Đọc tiếp. Đo trên 390px, desktop và truyện 420 chương. Giảm số node theo [hướng dẫn Web Vitals](https://web.dev/articles/dom-size-and-interactivity), không suy ra tốc độ thực chỉ từ số node.
2. **Màn đọc:** trạng thái lỗi mạng ở chi tiết khác hẳn truyện chưa có chương; hiện tại `loadStoryInfo` trả null và màn chi tiết coi là chưa có nội dung. Đo tiến độ theo nội dung chương, không theo footer; kiểm chương ngắn và khi bấm Chương kế. Rà tab, thanh dính, cỡ chữ và reflow 320px theo [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
3. **Bài viết:** gộp hai nhãn “Hướng dẫn dùng web” và “Bài hướng dẫn dùng web”, phân loại lại hướng dẫn chơi (Sudoku hiện bị xếp vào hướng dẫn dùng web), thêm “Xóa bộ lọc” khi không có kết quả. Rà ngôn ngữ và đích đến của mỗi bài hướng dẫn trước khi đổi taxonomy; duy trì URL chuyên mục đang được chia sẻ. Ở desktop, cột đọc (~576px, 18px, line-height 30,6px) của mẫu Sudoku dễ đọc, giữ làm mốc.
4. **SSOT và mở rộng:** kiểm tra hiện có xác thực tổng chương / metadata danh mục / tên mục / sitemap. Bảng nạp nội dung bài theo ngày vẫn khai báo trùng ở lớp dữ liệu và màn đọc; sinh ánh xạ ID → module từ registry khi build. Metadata reader legacy còn để sẵn mô tả Đổi Chồng; sửa chia sẻ và fallback theo [Google Search Central](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), không giả định mọi crawler tự chạy JS. Tách dữ liệu nhân vật/lore khỏi index chương nếu phép đo transfer/parse cho thấy đáng làm.
5. **Biên tập:** chọn ảnh minh họa thật cho bài hướng dẫn được đọc nhiều; đừng coi việc ẩn placeholder là đã bổ sung hình. Chưa đánh giá từng bài hoặc kiểm chứng mọi tình tiết của 4.970 chương.

## Bổ sung: khôi phục khi luồng đọc bị gián đoạn

- Danh sách bài viết có hướng dẫn và nút đặt lại khi không khớp; thao tác đặt lại đưa focus về ô tìm và lịch sử Back vẫn giữ truy vấn. Dùng lại cơ chế danh mục của game, không có engine thứ hai.
- Nếu tải chỉ mục truyện thất bại, hiện “Thử lại” thay vì báo chưa có chương. Giữ tóm tắt và đường về kho, phân biệt với dữ liệu trống hợp lệ.
- Thanh tiến độ và dấu “Đã đọc” dùng điểm cuối nội dung, không dùng chiều dài footer. Màn hẹp tính cả phần bị thanh chuyển chương che. Vị trí Đọc tiếp vẫn dùng mốc cuộn đã lưu.
- Năm ca hồi quy gồm lỗi tải/thử lại, khôi phục bộ lọc và ranh giới cuối chương ở 390px/1440px.

## Bổ sung: giao diện và điều hướng

- Mỗi header chỉ còn một điểm về trang chủ có thể bấm/tab: chữ hoặc biểu tượng Tobirift. Liên kết HTML dự phòng chỉ hiện khi không có CSS. Không đụng menu chân trang.
- Bộ lọc Truyện/Bài viết dùng chung tông nền nhấn nhẹ và viền điều khiển đủ rõ trong cả hai chế độ. Gradient chỉ trên panel lọc và banner đọc tiếp, không đặt dưới văn xuôi. Giữ thẻ nền phẳng, bóng mềm, bo vừa; bỏ hiệu ứng nhấc thẻ.
- Thêm dấu mở/đóng vào `details/summary`, giữ cấu trúc HTML gốc và dấu focus. Ô lọc hẹp tự xuống hàng, các điều khiển giữ tối thiểu 44px.
- Aa và mục lục dùng cùng tông với nền đọc đang chọn. Liên kết trong bài có gạch chân rõ. Cột “Bài viết liên quan” có hai ô ở tablet, ba ô ở desktop; cột văn xuôi không rộng thêm.
- Kiểm hồi quy ở 320/390/1440px với giao diện sáng/tối; các kiểm tra tương phản hiện có tiếp tục chạy trong CI. Không sửa tựa đề, nội dung hoặc URL.

## Bổ sung: menu bộ lọc và dòng chữ lẻ

- Hai dropdown Kho truyện và menu sắp xếp Bài viết dùng cùng cách trình bày khi mở: nền theo chế độ sáng/tối, góc bo, khoảng cách đủ bấm và dấu chọn rõ. Dùng [select có thể tùy kiểu](https://developer.chrome.com/blog/a-customizable-select), không thay bằng menu JavaScript. Trình duyệt chưa hỗ trợ giữ menu hệ thống và đầy đủ chức năng.
- Cân dòng ở phần giới thiệu ngắn của Trang chủ, Kho truyện và Bài viết, để cụm “thử nghiệm” không rớt một từ riêng. Không dàn lại nội dung chương hoặc phần mô tả Game.
