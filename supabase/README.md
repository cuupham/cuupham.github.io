# Lưu đám mây cho Trạm Đèn Mùa Nước

Trò chơi có thể chạy khách và lưu tại thiết bị ngay trên GitHub Pages. Để mở đồng bộ, dùng một project Supabase dành riêng cho trò chơi, bắt đầu với staging.

1. Liên kết Supabase CLI với project staging và chạy `supabase db push` để áp các migration. Hai migration khởi tạo bảng, chín checkpoint của bản nội dung 1 và các hàm lưu có kiểm tra revision.
2. Bật đăng nhập email OTP. Mẫu email **Magic Link** cần chứa `{{ .Token }}` để người chơi nhập mã trong game. Cấu hình nhà gửi thư phù hợp, giới hạn gửi lại và giới hạn xác thực do Supabase quản lý. Giữ thiết lập giữa staging và production tách biệt.
3. Thiết lập secret `TD_ALLOWED_ORIGINS` gồm các origin HTTPS đầy đủ, cách nhau bằng dấu phẩy. Sau đó chạy `supabase functions deploy tram-den-mua-nuoc --no-verify-jwt`. Hàm tự xác thực mỗi bearer qua Supabase Auth, ngăn truy cập dữ liệu từ origin không có trong danh sách và thực hiện truy cập Postgres bằng quyền máy chủ. Supabase cung cấp `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` cho Edge Function.
4. Điền URL HTTPS của project và khóa **publishable** vào [cloud-config.js](../src/features/games/tram-den-mua-nuoc/cloud-config.js). Khóa bí mật thuộc môi trường máy chủ. Kiểm tra khách chơi/lưu được khi để trống config và cả khi API trả lỗi.
5. Đặt job Postgres/Supabase Cron chạy định kỳ câu lệnh `select public.td_prune_receipts();`. Mỗi lần xử lý tối đa 500 receipt quá 14 ngày. Với lưu lượng ban đầu có thể chạy mỗi giờ; kiểm tra tồn đọng trước khi tăng lưu lượng. Sửa lịch để phù hợp chính sách backup và xóa dữ liệu của project.
6. Kiểm tra việc gửi OTP thật, xung đột giữa hai thiết bị, đổi tài khoản, xóa tài khoản qua mã vừa xác thực và khôi phục từ backup trên staging. Mỗi bản nội dung mới thêm một version bất biến và bộ checkpoint tương ứng. Giữ schema và bản nội dung cũ đọc được trong cửa sổ hỗ trợ. Giữ nguyên hash và ordinal của version đã phát hành.

Một slot được định danh bởi tài khoản và chế độ, revision bắt đầu từ 1. PUT cùng request ID và cùng nội dung trả receipt gốc. Replay sẽ không tự ghi tiếp sau lần ghi mới của thiết bị khác. Xóa tài khoản xóa các hàng save, cửa sổ rate limit và receipt thông qua khóa ngoại. Khi cần rút dịch vụ, để trống cấu hình public trước, rồi giữ API hoạt động đủ lâu để hoàn tất các yêu cầu đang gửi.
