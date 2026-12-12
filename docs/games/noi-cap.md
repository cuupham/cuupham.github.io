# Nối Linh Thú

Một chiến dịch nối cặp gồm chín bàn. Hình và âm báo do Tobirift tạo cho trò chơi này. Không cần tài khoản. Khung chơi và thành tích cá nhân là hai phần viết riêng cho trò chơi này, không lấy khung chơi hoặc helper kỷ lục dùng chung làm nền.

## Luật người chơi

- Chọn hai quân cùng hình. Đường ngang/dọc đi qua ô trống, rẽ không quá hai lần và có thể vòng qua đúng một vành ngoài.
- Mỗi bàn có 9 phút 36 giây. Ghép một cặp được 10 điểm. Khi qua bàn, cộng số giây nguyên còn lại; sang bàn kế tiếp mới bắt đầu đồng hồ mới. Hết giờ không được thưởng.
- Có ba lượt gợi ý cho cả ván và mười lượt đổi ban đầu. Qua bàn 1–8 được thêm một lượt đổi. Khi không còn cặp, đồng hồ dừng để người chơi quyết định; khi hết cả lượt đổi, ván kết thúc. Đổi không trừ lượt nếu không tạo được bàn đủ điều kiện.
- Thứ tự dồn: đứng yên; xuống; lên; trái; phải; tách ra hai đầu theo cột; dồn vào giữa theo cột; tách ra hai đầu theo hàng; dồn vào giữa theo hàng. Khi tách/dồn về giữa không chuyển quân qua nửa còn lại, trục lẻ giữ riêng hàng/cột giữa.
- Khung mở ngay ở kích thước chơi. Cỡ bàn tự khớp màn hình trước khi bắt đầu: 16×9, 6×8 hoặc 8×6. Xoay màn hình giữa ván không đổi bàn. Thành tích ở trên thiết bị hiện tại, tách theo đúng cỡ đã chơi và phiên bản luật.

## Khung và sổ thành tích độc lập

- Khung là giao diện chuyên biệt: ô hiện tại và bàn là trọng tâm; chỉ đặt số bàn, giờ, điểm, trạng thái và các lệnh chơi ở trong khung. Điều hướng chung của website không quản lý bàn, timer, overlay hay kỷ lục. Nền minh họa, trạng thái cặp và thao tác bàn phím/scroll nằm trong CSS/controller riêng.
- Mục **Phá đảo** giữ điểm cao nhất trong các ván hoàn tất chín bàn. Mục **Ván thua xa nhất** giữ ván thua đi xa nhất (ưu tiên số bàn đã qua, rồi mới đến điểm). Không ghi giữa ván, không tính khi người chơi hủy/tự chọn kết thúc để chơi lại. Không nhập tên hay gửi thành tích. Nếu trình duyệt không cho lưu, vẫn chơi được, không giả báo đã lưu.
- Sơ đồ lưu mới v2 theo layout/ruleset, không đọc hay nhập kỷ lục cũ. Các game khác giữ nguyên dữ liệu.

## Ranh giới thiết kế và kiểm thử

Lưới, điểm, đồng hồ, gợi ý và đổi là trạng thái của engine; HTML/CSS không tự tính chúng. Đồng hồ dùng thời điểm reducer xử lý, không dùng dấu thời gian từ phần tử giao diện. Thao tác đến đúng hạn hoặc sau hạn thua; animation và callback cũ không được cộng điểm hoặc đổi bàn lần hai.

Một cặp ban đầu hợp lệ không đủ chứng minh bàn có thể giải. Các bàn và phương án đổi phải phát lại được đường giải dưới chính luật dồn; với xáo giữa ván, phải giữ nguyên số còn lại của từng loại quân. Không phát hành nếu một bàn có đường giải mà người chơi không thực hiện được qua giao diện, nếu có lỗi giờ/điểm, hoặc không vào tới ô cuối bằng chạm/bàn phím.

Bàn đầu 16×9 dùng hai vùng với trục ghép khác nhau để hạn chế đối xứng cả hàng. Bàn mới Gọn ở chặng 7–9 chỉ tách 1–3 dải theo seed sau khi bảo đảm đường giải. Hai thay đổi này không áp dụng cho thao tác Đổi ô, không đổi luật/đồng hồ và không tách sổ kỷ lục.

Chạy `npm test` cho kiểm tra repo, các test Node riêng cho engine, và kiểm URL preview bằng trình duyệt bên ngoài CI. Không dùng Playwright trong CI. Kiểm chơi đủ chín bàn, hết giờ thật, kẹt/hết lượt, xáo, quay lại, nhập sai, lỗi lưu, bàn phím, toàn màn hình, chữ lớn và các khung nhìn ngắn.
