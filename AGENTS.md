# Tobirift

## Kiểm tra trước khi merge

- Chạy `npm ci` rồi `npm test`. CI kiểm tra danh mục, ảnh bìa, cấu trúc site và HTML.
- Playwright đã được gỡ ở PR #308. Không cài lại, không thêm bộ test Playwright và không đưa bước chạy trình duyệt trở lại CI nếu chưa có yêu cầu mới.
- Khi cần kiểm tra giao diện hoặc luồng thao tác, mở site bằng `npm run preview` và kiểm tra trực tiếp trong trình duyệt. Xem [README](README.md#checks-and-local-preview) để biết cách chạy.

## Giao diện game An Phiêu Du

Dùng [định hướng giao diện An Phiêu Du](docs/games/an-phieu-du-giao-dien.md) khi thay đổi sân chơi, HUD, menu, hội thoại hoặc điều khiển cảm ứng.
