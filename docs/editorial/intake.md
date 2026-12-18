# Nhận nguồn tin và đưa vào hàng chờ duyệt

Công cụ P6 chạy cục bộ. Nhận ứng viên do biên tập viên thu thập từ nguồn sơ cấp, kiểm hồ sơ, gộp trùng và xuất báo cáo JSON để đọc/duyệt. Không gọi mạng, đăng bài, sửa catalogue, tạo lịch hay xác nhận thay biên tập viên.

```sh
node scripts/editorial-intake.mjs /tmp/tobirift-candidates.json --as-of 2026-12-18 > /tmp/tobirift-review.json
node --test tests/editorial-intake.test.mjs
```

## Hồ sơ đầu vào

Ví dụ **giả lập** dưới đây chỉ minh họa cấu trúc, không phải nguồn tin thật:

```json
{
  "seen": [],
  "candidates": [{
    "eventKey": "lab-sample-20261216",
    "publisher": "mit",
    "sourceEventId": "lab-sample-20261216",
    "sourceUrl": "https://news.mit.edu/2026/sample-result",
    "eventDate": "2026-12-16",
    "publishedDate": "2026-12-17",
    "updatedDate": "2026-12-18",
    "headline": "Kết quả thử nghiệm mẫu",
    "lede": "Một nhóm nghiên cứu báo kết quả trong phạm vi thử nghiệm.",
    "evidence": [{
      "claim": "Kết quả ở một thử nghiệm cụ thể",
      "scope": "Mẫu thử, đơn vị, điều kiện và mốc đối chiếu ghi tại đây",
      "certainty": "Số liệu do tác giả công bố, chưa có kiểm chứng độc lập",
      "publisher": "mit",
      "sourceDate": "2026-12-17",
      "url": "https://news.mit.edu/2026/sample-result"
    }],
    "image": null
  }]
}
```

- **Phân loại và gộp tin:** Chọn `eventKey` mô tả cùng một sự kiện ngay cả khi nhiều hãng đưa tin; `sourceEventId` là ID riêng trong phạm vi đơn vị công bố. Dùng chữ thường ASCII, số, dấu `.`, `_`, `:` hoặc `-`. Dán danh sách các sự kiện từng duyệt/đăng vào `seen` với bốn trường định danh đầu tiên. Gộp nếu trùng một trong ba khóa: sự kiện, ID ở đơn vị phát hành, hay URL đã chuẩn hoá; nối cả chuỗi bí danh. Khi có nhiều ứng viên hợp lệ chưa nằm trong `seen`, bản đầu tiên trong hồ sơ đi vào hàng chờ; đặt bản gốc đầy đủ nhất trước. URL bỏ fragment/tham số đo lượt truy cập phổ biến và giữ truy vấn có nghĩa. Không tự suy hai tiêu đề khác nhau nói cùng sự kiện.
- **Ngày:** Nhập ngày xảy ra sự kiện, ngày nguồn đăng và ngày cập nhật (nếu có) riêng, theo ngày lịch đã xác minh; `--as-of` là mốc báo cáo do người chạy chọn. Ví dụ về lịch ra mắt trong tương lai: dùng ngày *công bố* làm `eventDate`, ghi ngày ra mắt dự kiến trong phạm vi bằng chứng. Tin cũ hơn 7 ngày không vào hàng chờ, dù vừa được cập nhật hay đăng lại. Sửa sai cho bài đã công bố đi theo quy trình đính chính, không ngụy trang thành tin mới.
- **Nguồn và bằng chứng:** Kiểm hostname HTTPS khớp đúng danh sách trong script, không nhận tên miền na ná, thông tin đăng nhập trong URL, địa chỉ có cổng riêng hoặc trang chủ chung. Điền một mục bằng chứng cho từng tuyên bố quan trọng; `certainty` cần cho biết đây là xác nhận, tuyên bố của hãng hay nhận định có giới hạn. Số liệu phải có đơn vị và điều kiện đo trong `scope`.
- **Ảnh không bắt buộc:** Chưa có quyền thì nộp `image: null`, không chọn ảnh AI thay thế. Nếu đề xuất ảnh, khai `sourcePage`, `rightsUrl`, `rightsStatus: "documented"`, `credit`, `license`, `allowedUse`, `alt` và `checkedDate`. Trang nguồn phải thuộc đơn vị phát hành; đường dẫn điều khoản phải thuộc đơn vị đó hoặc kho giấy phép chính thức trong danh sách. Biên tập viên vẫn cần mở ảnh cụ thể, kiểm điều khoản và xác minh giấy phép áp dụng đúng ảnh và đúng cách dùng.

## Vận hành và kiểm duyệt

1. **Phát hiện và lấy dữ kiện:** Lấy từ trang công bố hoặc RSS/API chính thức có tài liệu; lịch theo dõi chỉ bật sau khi được cấp quyền. Tại bước này không chạy lịch, không đọc đường dẫn nội bộ và không lấy nguyên văn.
2. **Chạy kiểm tra:** Xem lý do `blocked`, không đổi ngày hoặc bịa bằng chứng để lách điều kiện. Xử lý lệnh thoát lỗi đối với tệp JSON hỏng hoặc sổ chống trùng không hợp lệ; một ứng viên bị chặn vẫn là đầu ra hợp lệ.
3. **Duyệt độc lập:** Mọi ứng viên hợp lệ mang trạng thái `needs-editor-review` kể cả khi đầu vào chứa nhãn tự nhận “đã duyệt”. Host hợp lệ không bảo đảm URL còn mở, số liệu đúng, trang không đổi hay thật sự cấp quyền ảnh. Mở từng nguồn quan trọng, xác minh ngữ cảnh và quyền. Soát tiêu đề, đoạn dẫn, nội dung trùng, số liệu, mốc ngày/giờ, nguồn mới bị thay đổi và các liên kết. Chỉ dùng đoạn nháp như văn bản, không render HTML từ dữ liệu đầu vào.
4. **Xuất bản và theo dõi:** Sau phê duyệt, biên tập viên đưa bài vào nguồn dữ liệu có kiểm chứng, chạy `npm run build:catalog` và bộ kiểm thử, theo dõi URL/metadata sau deploy. Cập nhật `seen` từ sổ bài đã duyệt/đăng, không lấy toàn bộ ứng viên từ lần chạy trước. Sau thay đổi nguồn, ghi lại phiên bản bằng chứng và thực hiện đính chính có ngày nếu cần; script không tự kiểm nguồn sống, theo dõi lỗi production hay xuất bản.
