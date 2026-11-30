# Data kho truyện — chỉ data thật

Kho truyện Tobirift không có truyện mẫu. Mọi nội dung hiển thị trên
`stories.html`, `story.html`, `read.html`, `characters.html` đều lấy từ
các file data dưới đây. Nếu một thông tin chưa có ở đây thì trang web
hiển thị khung trống / "Chưa xác định" — không bịa thêm.

## 0. Ngoại lệ: truyện mới do AI viết (từ 30/11/2026)

Từ 30/11/2026, chủ site đổi ý: kho truyện được lấp đầy bằng truyện do AI
(Codex) sinh, theo lệnh trực tiếp của chủ site. Quy tắc phân biệt rõ ràng:

- Truyện **"Tại sao thật tệ khi đổi chồng"** (`data/doi-chong`) là truyện
  thật của chủ site, gắn với dự án video GNURT — KHÔNG sinh chương cho nó,
  không đụng vào dữ liệu của nó, giữ nguyên 0 chương.
- Truyện mới do AI viết phải ghi rõ trong `tomTat`:
  "Truyện do AI (Codex) viết." + thể loại, để độc giả không nhầm là truyện
  chủ site tự viết. Mỗi truyện AI có story bible (nhân vật, thế giới,
  timeline, dàn ý arc) rồi mới sinh từng chương theo bible để giữ nhất
  quán tên gọi/logic.
- Quy tắc "không bịa" ở các mục dưới vẫn áp dụng đầy đủ cho truyện
  Đổi chồng và mọi data thật khác.
- **Đổi ý 30/11/2026 (tối):** chủ site ra lệnh "xử lí hết đi" — sinh luôn
  chương cho truyện Đổi chồng bằng Codex. Các chương Tập 1 (5 chương,
  đăng 30/11/2026) do AI viết tiếp từ cảnh mở đầu thật (Hân trong phòng
  trọ ẩm thấp, thấy ảnh cưới Tuấn–Mi); vai trò của Hùng do Codex đặt là
  "Đồng nghiệp cũ của Hân" và giữ nhất quán xuyên suốt. Ý tưởng/cốt
  truyện gốc vẫn là của chủ site — `tomTat` của truyện ghi rõ phân biệt
  này, khác với nhãn "Truyện do AI (Codex) viết." của 5 truyện AI mới.

## 1. Fact thật đã dùng

### Từ repo Tobirift

| Fact | Nguồn |
| --- | --- |
| "Tobirift là kho sáng tác cá nhân dành cho truyện, game, bài viết và những ý tưởng thử nghiệm." | Mô tả repo / `index.html` |
| Có 1 game Rắn săn mồi | `snake.html` |
| Nhân vật Lisa cầm hộp quà | Trang chào mừng |

### Từ dự án drama thật của chủ site

| Fact | Nguồn |
| --- | --- |
| Truyện "Tại sao thật tệ khi đổi chồng", Tập 1 | Dự án drama của chủ site |
| Nhân vật: Hân, Tuấn, Mi, Hùng, Người kể | Dự án drama của chủ site |
| Tuấn là chồng cũ của Hân | Suy trực tiếp từ "chồng cũ" trong cảnh mở đầu |
| Mi là bạn thân của Hân | Dự án drama của chủ site |
| Cảnh mở đầu Tập 1: Hân ngồi trong phòng trọ ẩm thấp, thấy trên điện thoại ảnh cưới của chồng cũ với bạn thân | Dự án drama của chủ site |

### Ngày `capNhat: "2026-11-30"`

Đây là **ngày tạo khung trang truyện**, không phải ngày đăng chương.
Chưa có chương nào được đăng nên chưa có ngày đăng thật.

## 2. Chỗ đang trống (chưa có data thật)

- **Toàn bộ text chương** của Tập 1 (và mọi tập sau): ~~chưa có đoạn văn nào~~ — đã có 5 chương Tập 1 do AI viết tiếp từ 30/11/2026 (xem mục 0). Các tập sau vẫn trống.
- **Tag / thể loại chi tiết, rating, số độc giả, ngày đăng chương**: không bịa.
- **Vai trò của Hùng**: ~~ghi "Chưa xác định — chủ site điền"~~ — từ 30/11/2026 là "Đồng nghiệp cũ của Hân" (Codex đặt theo lệnh chủ site, giữ nhất quán xuyên suốt Tập 1).
- **Tóm tắt dài, tính cách, nghề nghiệp, tuổi, mục tiêu, nỗi sợ** của bất kỳ
  nhân vật nào: không có, không bịa thêm.
- **Truyện thứ hai trở đi**: chưa có truyện thật nào khác, nên danh sách
  chỉ có 1 truyện.

## 3. Chủ site điền chương thật như thế nào

Không sửa HTML. Chỉ thêm file data + 1 dòng:

1. Tạo file `data/doi-chong/tap-1/chuong-N.js` (N là số chương), nội dung:

```js
export const CHUONG = {
  id: 'chuong-1',
  soChuong: 1,
  tieuDe: 'Tên chương thật',
  noiDung: [
    'Đoạn văn thật thứ nhất...',
    'Đoạn văn thật thứ hai...',
  ],
};
```

2. Thêm 1 dòng vào `cacChuong` trong `data/doi-chong/info.js`:

```js
cacChuong: [{ id: 'chuong-1', soChuong: 1, tieuDe: 'Tên chương thật' }],
```

3. Khi đã có ít nhất 1 chương có nội dung, đổi `trangThai` trong
   `data/stories.js` và `data/doi-chong/info.js` từ `"sap-co"` sang
   `"dang-ra"` (hoặc `"hoan-thanh"` khi truyện kết thúc).

Thêm tập mới: thêm object `tapN` tương tự `tap1` trong `info.js` và thêm
id tập vào `cacTap` trong `data/stories.js`.

## 4. Ghi chú kỹ thuật

- `data/stories.js` export `STORIES` (danh sách truyện) và
  `TRANG_THAI_LABEL` (nhãn hiển thị của trạng thái).
- `data/doi-chong/info.js` export `STORY_INFO` (nhân vật, timeline,
  quan hệ, danh sách tập/chương).
- Tiến độ đọc lưu ở localStorage (`tobirift:progress:*`,
  `tobirift:read:*`), cài đặt đọc lưu ở `tobirift:settings` — xem
  `src/features/novel/`.
