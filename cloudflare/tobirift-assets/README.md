# Tobirift Assets Worker

Worker trung gian phát ảnh Tobirift từ bucket R2 riêng tư `tobirift-images`
(workspace Cloudflare "Anh Hàng Xóm Studio", vùng APAC). Bucket không bật
Public Development URL (`r2.dev` tắt) và không gắn domain riêng; người đọc
chỉ thấy địa chỉ Worker:

```
https://tobirift-assets.m-y-m-t.workers.dev/assets/images/<đường dẫn cũ>
```

Key trong bucket giữ nguyên cấu trúc `assets/images/...` như khi ảnh còn
trong repo.

## Hành vi

- Chỉ `GET`/`HEAD` dưới tiền tố `assets/images/`; đường dẫn khác trả 404.
- Chặn hotlink: request có `Referer` ngoài `cuupham.github.io` bị 403.
  Request không có `Referer` (mở trực tiếp, trình thu thập dữ liệu mạng xã
  hội) vẫn được phục vụ.
- Cache 30 ngày (`stale-while-revalidate` 1 ngày) ở cả trình duyệt và
  bộ nhớ đệm biên của Cloudflare.

## Triển khai

```sh
cd cloudflare/tobirift-assets
npx wrangler deploy
```

Đăng nhập bằng `npx wrangler login` (hoặc mã thiết bị
`npx wrangler login --device` khi chạy trên máy không mở được trình duyệt).
Kiểm thử logic không cần mạng:

```sh
node test/worker.test.mjs
```

## Thêm ảnh mới

Upload file lên bucket với key `assets/images/...` tương ứng, ví dụ bằng
Wrangler:

```sh
npx wrangler r2 object put tobirift-images/assets/images/covers/x.webp \
  --file x.webp --content-type image/webp --remote
```

Sau đó tham chiếu trong site bằng URL Worker đầy đủ như trên. Không commit
file ảnh vào repo nữa.
