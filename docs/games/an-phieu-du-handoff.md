# Bàn giao An Phiêu Du

Bản chốt chạy ở `/games/an-phieu-du.html`. Danh mục giữ `pendingRelease: true`. Game lưu tiến độ Chuẩn và Hỗ trợ theo trình duyệt bằng `localStorage`.

## Nghiệm thu

- Đã chơi tay từ chuyến mới ở độ khó Chuẩn qua đủ 15 chặng và năm trùm, tới cầu hôn, cảnh cưới và màn hoàn thành. Tải lại vẫn có nút **Xem lại đoạn kết**.
- Sau khi tách lớp nền, đã chơi tay lại Tời Kênh, đoạn giao thuốc ở Rừng Trúc, Tời Sừng Băng và ba chặng Mũi Hải Âu tới màn cưới. Hồi quy Chromium qua 15 chặng và 15 câu đoạn kết, kiểm tra trạng thái hoàn thành đã lưu.
- Kiểm cảm ứng Chromium mô phỏng ở 320 × 568, 360 × 800, 390 × 844, 667 × 375 và 844 × 390. Đã kiểm hai điểm chạm, hủy thao tác, tạm dừng và đọc dấu báo.
- Cổng chốt `npm test` đạt, gồm 29 kiểm thử An Phiêu Du. Chạy thử game độc lập bằng `npm run test:an-phieu-du`. [Biên bản chơi thử và nghiên cứu](an-phieu-du-nghien-cuu-giao-dien.md)

## Hiệu năng ở bản chốt

So cùng ba cảnh Tời Kênh, giao thuốc ở Rừng Trúc và Đèn Lệch Dòng, mỗi cảnh 12 giây ở độ khó Chuẩn trên Chromium 156 trong máy ảo.

| Chỉ số | Trước khi tách nền | Sau khi tách nền | Vòng trace sau cùng |
| --- | ---: | ---: | ---: |
| Khoảng khung đo được | 2.127 | 2.149 | 2.143 |
| FPS trung bình | 59,0 | 59,6 | 59,4 |
| Trung vị khoảng khung | 16,7 ms | 16,7 ms | 16,7 ms |
| P95 khoảng khung | 16,8 ms | 16,7 ms | 16,7 ms |
| Khoảng từ 50 ms | 8 | 2 | 4 |
| Khoảng dài nhất | 100,0 ms | 150,1 ms | 150,0 ms |

| Độ trễ trung vị từ sự kiện phím tới vẽ xong | Trước | Sau |
| --- | ---: | ---: |
| Đánh khi đã sẵn sàng | 5,9 ms | 8,1 ms |
| Đánh bấm sớm, đã trừ chờ hồi | 8,2 ms | 10,2 ms |
| Né | 7,2 ms | 11,1 ms |
| Móc dây | 7,4 ms | 10,1 ms |

Mỗi ô có 8 mẫu và hai lượt dùng cùng cách đo. Khi tái hiện cú đánh bấm sớm rồi giữ phím, trung vị chờ hồi là 249,9 ms, trên tổng 256,8 ms ở bản sau sửa. Hai mẫu cũ 250–264 ms chỉ lưu tổng. Các trung vị sau sửa cao hơn, chủ yếu ở khoảng từ sự kiện phím tới bước mô phỏng đầu tiên. Luật hồi chiêu giữ nguyên.

## Dấu vết khung dài còn lại

Mẫu 150,1 ms ban đầu chưa có trace. Vòng trace giới hạn 36 giây tái hiện các khoảng **150,0 ms và 116,7 ms** ở Tời Kênh. `LayerTreeHost::DoUpdateLayers` kéo dài lần lượt **148,1 ms và 109,7 ms**. Callback game kế tiếp mất **0,5 ms và 10,2 ms**. Đồng hồ Python có bước dài nhất **13,8 ms và 13,0 ms** trong hai khoảng tương ứng. Mẫu 150,0 ms còn ghi tám nhịp compositor bị bỏ với lý do `kWaitingOnMain`.

Dấu vết xác định thời gian nằm ở bước cập nhật lớp của Chromium trên máy ảo. Nguyên nhân khiến lần cập nhật lớp đó kéo dài chưa xác định. Số đo chưa kiểm chứng trên thiết bị thật và dừng trước lúc điểm ảnh xuất hiện trên màn hình. [Tóm tắt trace đã lưu trong repo](an-phieu-du-trace-summary.json) · [Chromium về mã FrameSkippedReason](https://github.com/chromium/chromium/blob/main/cc/scheduler/scheduler.h)

Trace gốc và dữ liệu của vòng cuối ở `/workspace/scratch/an-phieu-du-trace-36-giay.tar.gz` trong phiên Cloud. SHA-256 của bản lưu là `fd305635d73ff8e7ce2140de24b5818a27fc5cc0fdd3b73eceebf5f2dbea65d4`.
