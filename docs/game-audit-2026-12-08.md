# Audit game Tobirift — đợt 1

Mốc nguồn: fb64b6714cdc7559a8d1f39422a089345530eb65. Bốn hướng kiểm độc lập: benchmark ngoài, UI/UX, gameplay, kiến trúc. Audit tĩnh phủ 70 mục/70 ID/70 URL riêng, có trang HTML tương ứng; 70 trang có toolbar, overlay và game liên quan. 64 trang khớp selector .game-hint (sáu trang còn lại cần rà cấu trúc tương đương, không suy rằng thiếu hướng dẫn). Thử thao tác đại diện theo trò; không tuyên bố đã chơi hết 70 trò hoặc kiểm thử trên thiết bị vật lý.

## Từ ngoài vào trong

Đã đối chiếu lại với main sau PR #18. Giữ lớp kho game mới (ưu tiên tên/slug, tìm mô tả khi không trúng tên), hướng dẫn sinh từ registry, lựa chọn Luyện tập Tetris, nút cảm ứng 2048 và bộ điều khiển chung cho quiz. Các sửa bổ sung dưới đây không thay thế những tính năng đó.

| Màn hình / component | Quan sát, nguyên nhân | Sửa trong đợt này | Nghiệm thu |
|---|---|---|---|
| Kho game → tìm, lọc, sắp xếp | Back không xóa q/sort cũ nếu URL không có tham số; tìm kiếm bỏ qua mô tả đang hiển thị. | URL làm nguồn trạng thái; đọc cả mô tả game và trích đoạn bài viết. | Query trúng mô tả; Back/Forward khôi phục đúng trạng thái, không đổi hành vi tìm bài viết. |
| Thẻ game → đơn vị kỷ lục | Có game đếm nước, lượt xoay, trận thắng và mét nhưng bị coi là điểm. Sort vá riêng một phần ở trang game, gây lệch với bộ sắp xếp dùng chung. | Một bảng mô tả loại kỷ lục ở lớp đọc thẻ, giữ khóa lưu hiện có; bỏ ngoại lệ sắp xếp ở trang. | Đơn vị hiện đúng. Kỷ lục không phải điểm không chen vào thứ tự điểm. |
| Trong game → “Về thư viện” | Toolbar trỏ đường dẫn cứng làm mất tìm kiếm/lọc. | Giữ query nếu referrer là chính kho game cùng origin; link mở trực tiếp vẫn về kho mặc định. | Tìm Sudoku → mở trò → về kho vẫn giữ đúng một kết quả. |
| 2048 → bàn, hướng dẫn, màn thắng | Nước đạt 2048 có thể đồng thời hết nước; nút Chơi tiếp dẫn tới bàn kẹt. Phím mũi tên/WASD bị bắt ở cấp tài liệu; nút bắt đầu ẩn mà focus không về bàn. | Tách điều kiện thắng/đi tiếp; đưa focus vào bàn và giới hạn phím vào bàn; mô tả luật gộp và cách thoát bằng Tab. | Bàn dựng xác định đạt 2048 và hết nước vẫn báo thắng, chỉ cho chơi lại. Phím ngoài bàn không bị giữ. |
| Snake → vùng chơi, đếm ngược, nút công cụ | Đổi tab trong lúc đếm hoặc chơi không có trạng thái dừng rõ. Hướng dẫn chưa nói nút cảm ứng và luật va chạm. | Thêm tạm dừng thủ công, tự dừng khi đổi tab, tiếp tục phải chủ động. Dừng đồng hồ logic trong thời gian chờ; phím hướng không tràn sang toolbar. | Giữ số đếm, điểm và hướng; thời gian chờ không làm ván chạy sau lưng. |
| Sudoku → ô, bảng số và chú thích | Có điều hướng phím sẵn; khi trình duyệt không tự focus nút sau click, ô đang chọn và focus của bàn phím có thể lệch. Chỉ dẫn cũ thiếu số, xóa và ghi chú. | Đồng bộ chọn ô/focus; giữ một điểm Tab, bổ sung chỉ dẫn bàn phím và cảm ứng, nói rõ bàn có cuộn ngang ở màn hẹp. | Tab vào/ra, mũi tên, click không focus, ghi chú, bảng số và Delete. |
| Tetris → bàn, màn dừng và phím Space | Chỉ có phím P để tạm dừng. Space khi focus công cụ có thể rơi khối thay vì kích hoạt nút. | Nút Tạm dừng/Tiếp tục dùng chung luồng với P. Phím di chuyển chỉ làm việc trên bàn; khi dừng, đồng hồ rơi và giữ ↓ cùng ngừng. | Bấm nút/ấn P không nhân đôi timer; Space ngoài bàn không rơi khối, có thao tác cảm ứng ở 390 px. |

## Kiến trúc và vòng lặp

- Registry game đã dùng chung cho kho. Không thêm registry song song; kiểu kỷ lục nằm ở bộ đọc chung. Tên nút là văn bản, không nên dùng làm trạng thái. Đợt này 2048 và Snake khai báo trạng thái overlay rõ; game khác vẫn dùng cơ chế tương thích để tránh sửa đồng loạt mà chưa có regression.
- Ba game đoán con vật / món ăn / quốc gia có bộ điều khiển gần trùng (vòng, đồng hồ, điểm, phản hồi và trộn). PR #18 đã ghép bằng cấu hình dữ liệu và bộ điều khiển chung; giữ thiết kế đó, tiếp tục đo số vòng, phím, timer, ghi kỷ lục và nội dung chủ đề khi mở rộng.
- PR #18 suy trò tiếp theo từ registry và giữ fallback HTML; vẫn nên kiểm các thẻ liên quan HTML lúc build trước khi đồng bộ toàn bộ.
- Vòng lặp: cố định SHA + URL → so lần audit trước → tái hiện bằng một thao tác hoặc fixture → lần về mã/nguồn dữ liệu → thêm regression → PR → CI → đối chiếu Pages cùng SHA → thử live. Ghi mặt chưa kiểm rõ ràng; một kết luận cũ không tự trở thành lỗi mới.
- Đợt sau: giữ ván 2048 sau tải lại (hiện chưa cam kết lưu), đánh giá độ khó Sudoku theo kỹ thuật giải, tiếp tục rà 360/390 px và đưa trạng thái vào overlay theo từng cụm game. Đo tay trong trình duyệt không thay thế toàn bộ test chéo thiết bị.

## Đối chiếu bên ngoài

- [2048 gốc](https://gabrielecirulli.github.io/2048/): mục tiêu và cách chơi ngắn, có luồng rõ ràng để tiếp tục sau khi thắng.
- [Sudoku.com tiếng Việt](https://sudoku.com/vi) và [hướng dẫn ghi chú](https://sudoku.com/sudoku-rules/notes-in-sudoku/): phân biệt nhập đáp án, ghi chú và thao tác bắt đầu lại.
- [Snake của CoolGames](https://poki.com/en/g/snake-cool): tách thao tác chạm và nút điều khiển.
- [Xbox XAG: mục tiêu và hướng dẫn](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109) và [nhiều cách nhập](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/107): chỉ dẫn có thể xem lại, ưu tiên thao tác thay thế phù hợp.
- [WCAG 2.2, kích thước mục tiêu](https://www.w3.org/TR/WCAG22/#target-size-minimum) và [WAI-ARIA APG, mẫu lưới](https://www.w3.org/WAI/ARIA/apg/patterns/grid/): tiêu chí nghiệm thu; không phải tuyên bố site đạt chuẩn toàn bộ.
