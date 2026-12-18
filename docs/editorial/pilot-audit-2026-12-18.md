# Editorial pilot — P0 baseline

Baseline commit: `95e75201f266a4bbd73811a451c4606dcf644d1a`.

## Verified source inventory

- Registry: `data/articles.js` imports `data/articles/articles-dec-02.js`.
- Generated projection: `data/article-meta.js`; regenerate via `npm run build:catalog`.
- Listing: `bai-viet/index.html`; detail: `bai-viet/bai-viet.html`; renderer: `src/pages/article.js`.
- Preserve query IDs and legacy links; do not add category filters or Playwright (AGENTS.md).

| Pilot ID | Existing claim boundary | Primary source to verify |
|---|---|---|
| tin-cong-nghe | Cloud tasks, not local tasks | https://help.openai.com/en/articles/20001545-using-codex-cloud |
| tin-cong-nghe-cuoi-thang-12 | Indexed media retrieval, not automatic local search | https://mistral.ai/news/mistral-multimodal-embed/ |
| tin-cong-nghe-giua-thang-12 | 92% only in reported block task | https://news.mit.edu/2026/new-form-memory-helps-robots-learn-complex-skills-1201 |

These boundaries already appear in the source. External claims, secondary roundup items and image rights remain unverified.

## Release gates (unchecked until evidence exists)

- [ ] P0: capture listing and three details at 390/1440 px; inventory legacy links, images and metadata; run npm ci and npm test.
- [ ] P1: verify every claim against original sources, record event date/timezone, scope, units, reviewer and image rights.
- [ ] P2: edit three pilot records, independent editorial review.
- [ ] P3: regenerate catalog; preserve IDs; check 320/390/768/1440 px and JS-off; no reading-time or TOC box.
- [ ] P4: test missing image, changed source, legacy URL, duplicate event, metadata and navigation; green CI and reviewer signoff.
- [ ] P5: merge only after gates; verify deployed SHA and live pages. Revert pilot changes if critical regression; do not reset unrelated main commits.
- [ ] P6: automate discovery/deduplication/drafts only; no unattended publication.

No runtime tests or browser screenshots were performed during this source-only audit. No production files changed.

## Kết quả triển khai trên PR #738

- **P0 — baseline đã chạy.** Chromium trên production ở 390/1440 px: danh sách và ba bài, 8 lượt đạt kiểm tra tải trang và không tràn ngang. JS-off: danh sách hiện, nhưng trang query cũ chỉ báo bật JavaScript. HTML HTTP gốc còn metadata chung, không có nội dung bài trước khi chạy JS. `npm ci` và `npm test` ở đầu PR chạy thành công. So sánh ảnh bản thật và preview ở 390/1440 px.
- **P1 — kiểm nguồn.** [Hồ sơ bằng chứng và quyền ảnh](source-evidence-2026-12-18.md) ghi nguồn sơ cấp, phạm vi và giới hạn. Đính chính số liệu MIT trong bài: 91,5% là trung bình của bốn nhiệm vụ, không phải một bài gắp khối. Không thêm ảnh chưa có quyền.
- **P2 — chỉnh bài.** Ba sapo đi thẳng vào trọng tâm, không lặp; giữ nguyên ngày, ID, URL và 14 liên kết đề mục. [Chuẩn biên tập](article-standard.md) quy định kiểm độc lập và ghi đính chính. Chưa có người chịu trách nhiệm duyệt phát hành cuối.
- **P3 — template và build.** Sapo nằm dưới tiêu đề, thẻ không cắt tiêu đề dài, không thêm mục lục, thời gian đọc hoặc lọc chuyên mục. Bundle body pilot có khóa cache theo nội dung. Ba bản đọc tĩnh sinh từ nguồn gốc dưới `/bai-viet/doc/`; URL cũ không đổi và vẫn là canonical. JS-off của URL query dùng danh sách link: GitHub Pages trả cùng HTML khi chỉ đổi query nên không thể nhúng nội dung/OG riêng ngay trên URL cũ mà không đổi kiến trúc. Bản đọc tĩnh chỉ áp dụng ba bài pilot không ảnh; nếu pilot được cấp ảnh sau này, mở rộng generator và kiểm quyền trước khi đưa ảnh vào. Không thêm bản đọc tĩnh vào sitemap để tránh trùng URL chính.
- **P4 — kiểm thử preview.** 16 lượt danh sách/chi tiết tại 320/390/768/1440 px; kiểm thêm URL cũ, ba fragment, ID không có, phím Enter mở bài, 5 lượt JS-off, link bài đọc tĩnh, và smoke routes trang chủ / truyện / game. Chạy `npm test` gồm 17 test biên tập mới, trong đó có trùng sự kiện, đăng lại tin cũ, nguồn giả, thiếu quyền ảnh, tiêu đề được escape, liên kết bản tĩnh và metadata sinh đồng bộ. Red-team độc lập phát hiện link chéo đi vào trang đệm khi tắt JS và slug sai với entity: đã sửa, thêm fixture. CI phải xác nhận lại **đúng SHA đầu PR**, không dùng kết quả màu xanh của bản chỉ có tài liệu.
- **P5 — chưa phát hành.** Sau duyệt biên tập và CI ở đúng head, xem toàn bộ diff, kiểm main không trôi, squash merge PR theo quy trình hiện hành. Kiểm workflow Pages thành công và commit deploy khớp commit merge, rồi mở danh sách, ba URL detail, ba bản tĩnh, URL cũ, 320/1440 và JS-off theo đúng bản live; so SHA và metadata với preview. Nếu lỗi nghiêm trọng, revert merge commit qua PR và kiểm lại bản rollback; không reset main hay ghi đè các commit khác.
- **P6 — phần nhập/kiểm nháp đã có.** [Hướng dẫn và CLI](intake.md) kiểm hồ sơ đầu vào, lọc trùng/tin cũ và xuất hàng chờ, không gọi mạng hay ghi catalogue. Thu thập nguồn trực tiếp, phát hiện thay đổi nguồn thật và lịch bảo trì sau phát hành chưa chạy. Không tự động xuất bản.
