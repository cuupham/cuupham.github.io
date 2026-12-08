# Tiêu chuẩn ảnh bìa game Tobirift

Bìa tốt giúp nhận ra trò chơi trước khi đọc tên. Bìa không phải ảnh chụp HUD, trang hướng dẫn hoặc chỗ để ghi lại tên trò.

## Cách thiết kế

1. **Chọn một khoảnh khắc đúng luật.** Viết trước: “Người chơi đang ___, vật họ nhìn nhất là ___.” Hứng mưa là giọt nước đập vào xô, không phải một đám mây. Chụp ảnh là lúc chú thỏ lọt khung ngắm, không phải một chiếc máy ảnh.
2. **Vẽ ngang 16:9 từ đầu.** SVG mặc định 640×360 và phủ kín khung. Giữ chủ thể chính khoảng x=100–540, y=48–308 trên khung đó; chi tiết trang trí có thể tràn. Đừng lấy ảnh vuông rồi cắt: để lấp đầy khung 16:9, ảnh vuông mất khoảng 44% chiều cao. Chừa góc trái trên cho huy hiệu “Nổi bật hôm nay”.
3. **Một tiêu điểm, ba lớp.** Tách hậu cảnh, cảnh chơi và vật chính bằng sáng–tối. Dùng bóng đổ và chuyển sắc nhẹ để tạo chiều sâu. Đừng để một biểu tượng bé giữa nền trống, dùng chung nền xanh cho cả lưới, hoặc để tia sáng và hạt cạnh tranh với chủ thể.
4. **Đúng thông tin, ít chữ.** Không thêm tựa, logo, watermark hoặc HUD không tồn tại. Số và ký tự chỉ hiện khi là vật trong trò, như ô 2048. Quiz chỉ minh họa chủ đề, không tiết lộ đáp án hiện tại. Mỗi trò cần một dấu hiệu riêng, tránh bìa na ná khi nhìn cả hàng.
5. **Tài nguyên tự chứa.** Ưu tiên SVG tự vẽ, không cần URL ngoài, phông web hay mã chạy. Có thể dùng ảnh tĩnh nếu minh họa cần vậy; tối ưu kích thước và ghi nguồn/quyền nếu không tự vẽ.

## Mẫu đối chiếu

| Mẫu | Chi tiết đáng học | Tránh |
| --- | --- | --- |
| [Đoán món ăn](../../assets/images/games/covers/doan-mon-an.svg) | Tô phở đủ lớn để thấy mì, rau và hơi nóng trên mặt bàn | Một nét hình tô, hoặc món ăn không nhận ra |
| [Đoán quốc gia](../../assets/images/games/covers/doan-quoc-gia.svg) | Địa cầu có lục địa, điểm ghim nổi và vòng quỹ đạo dẫn mắt | Quả cầu lưới trống hoặc ký hiệu quá nhỏ |
| [Hứng mưa](../../assets/images/games/covers/hung-mua.svg) | Xô, vệt nước và tia bắn cho thấy hành động đang xảy ra | Chỉ vạch lưới với vài chấm rơi |
| [Chụp ảnh](../../assets/images/games/covers/chup-anh.svg) | Thỏ đang nhảy là chủ thể; khung ngắm chỉ bổ trợ | Tâm ngắm trống hoặc trang trí che thỏ |
| [Đào vàng](../../assets/images/games/covers/dao-vang.svg) | Dây móc nối người thợ với khối vàng; các lớp đất làm rõ hướng kéo | Nhồi đồng hồ, shop vào ảnh hoặc cắt đầu nhân vật |

## Kiểm tra trước khi merge

- [ ] Thu ảnh còn khoảng 180 px ngang: nhận được chủ thể mà chưa cần đọc tên.
- [ ] Mở /games/ ở desktop khoảng 1560 px và điện thoại 390 px; xem cả nền sáng và tối. Kiểm tra thẻ nổi bật, một thẻ liên quan trong trang game và thẻ ở trang phân trang cuối. Không cắt mặt, vật chính hoặc để huy hiệu che chúng.
- [ ] Mỗi trò có bìa đúng ID, ảnh tải được, phủ đủ khung và không đổi URL, mô tả, dữ liệu hoặc luật game.
- [ ] Chụp lưới thư viện thật để đối chiếu. Kiểm thử tải và kích thước không thay thế review bằng mắt.
- [ ] Chạy npm run build:covers, npm run check:covers và kiểm thử bìa. Không sửa tệp có nhãn GENERATED bằng tay.

## Nơi sửa

- Các cảnh dựng từ mã nằm tại scripts/game-cover-designs/. Mỗi trò là một mục SVG và bảng màu. Bộ dựng scripts/build-cover-art.mjs tạo ảnh và CSS có phiên bản theo nội dung.
- Bảy bìa gốc (Đếm tiền, Đoán món ăn, Đoán quốc gia, Hứng mưa, Kéo co, Đoán con vật, Chụp ảnh) là SVG vẽ trực tiếp trong assets/images/games/covers/. CSS từng game tham chiếu chúng và được tổng hợp tự động. Không ghi đè bằng bộ dựng.
- Khi thêm game, thêm thiết kế để kiểm thử không báo thiếu bìa. Sửa bố cục ở nguồn ảnh thay vì kéo giãn hay bù bằng CSS riêng từng card.
