# Thành phần giao diện dùng chung

## Dropdown một lựa chọn

Dùng `<select class="site-select">` cho dropdown mới hoặc khi thay dropdown cũ. Phần điều khiển và menu mở dùng chung CSS trong `assets/styles/base.css`: kích thước chạm, viền, góc, màu, dấu chọn và focus sáng/tối. Trình duyệt chưa hỗ trợ picker tùy kiểu vẫn dùng được menu hệ thống.

```html
<label for="sort-by">Sắp xếp</label>
<select class="site-select" id="sort-by">
  <option value="newest">Mới nhất</option>
  <option value="oldest">Cũ nhất</option>
</select>
```

Trang chỉ cung cấp nhãn, dữ liệu, giá trị/URL và cách đặt điều khiển trong bố cục. Không lặp CSS dropdown theo ID hoặc viết lại menu bằng JavaScript. Nếu cần đổi giao diện, sửa thành phần dùng chung và kiểm tra các trang đang dùng. Không dùng lớp này cho danh sách nhiều lựa chọn. Các dropdown hiện có ở Kho truyện, Bài viết, Kho game và các màn chơi đã dùng thành phần này.
