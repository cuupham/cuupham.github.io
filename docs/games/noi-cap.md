# Nối Linh Thú

Một chiến dịch nối cặp gồm chín bàn. Hình và âm báo do Tobirift tạo cho trò chơi này. Không cần tài khoản; chỉ kỷ lục cá nhân được lưu trên thiết bị đang dùng.

## Luật người chơi

- Chọn hai quân cùng hình. Đường ngang/dọc đi qua ô trống, rẽ không quá hai lần và có thể vòng qua đúng một vành ngoài.
- Mỗi bàn có 9 phút 36 giây. Ghép một cặp được 10 điểm. Khi qua bàn, cộng số giây nguyên còn lại; sang bàn kế tiếp mới bắt đầu đồng hồ mới. Hết giờ không được thưởng.
- Có ba lượt gợi ý cho cả ván và mười lượt đổi ban đầu. Qua bàn 1–8 được thêm một lượt đổi. Khi không còn cặp, đồng hồ dừng để người chơi quyết định; khi hết cả lượt đổi, ván kết thúc. Đổi không trừ lượt nếu không tạo được bàn đủ điều kiện.
- Thứ tự dồn: đứng yên; xuống; lên; trái; phải; tách ra hai đầu theo cột; dồn vào giữa theo cột; tách ra hai đầu theo hàng; dồn vào giữa theo hàng. Khi tách/dồn về giữa không chuyển quân qua nửa còn lại, trục lẻ giữ riêng hàng/cột giữa.
- Chọn cỡ trước khi chơi: 16×9, 6×8 hoặc 8×6. Xoay màn hình không đổi bàn. Cỡ bàn và phiên bản luật có kỷ lục riêng.

## Ranh giới thiết kế và kiểm thử

Lưới, điểm, đồng hồ, gợi ý và đổi là trạng thái của engine; HTML/CSS không tự tính chúng. Đồng hồ dùng thời điểm reducer xử lý, không dùng dấu thời gian từ phần tử giao diện. Thao tác đến đúng hạn hoặc sau hạn thua; animation và callback cũ không được cộng điểm hoặc đổi bàn lần hai.

Một cặp ban đầu hợp lệ không đủ chứng minh bàn có thể giải. Các bàn và phương án đổi phải phát lại được đường giải dưới chính luật dồn; với xáo giữa ván, phải giữ nguyên số còn lại của từng loại quân. Không phát hành nếu một bàn có đường giải mà người chơi không thực hiện được qua giao diện, nếu có lỗi giờ/điểm, hoặc không vào tới ô cuối bằng chạm/bàn phím.

Chạy `npm test` cho kiểm tra repo, các test Node riêng cho engine, và kiểm URL preview bằng trình duyệt bên ngoài CI. Không dùng Playwright trong CI. Kiểm chơi đủ chín bàn, hết giờ thật, kẹt/hết lượt, xáo, quay lại, nhập sai, lỗi lưu, bàn phím, toàn màn hình, chữ lớn và các khung nhìn ngắn.
