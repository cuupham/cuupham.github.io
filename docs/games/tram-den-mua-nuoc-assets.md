# Tài nguyên Trạm Đèn Mùa Nước

Bảng sản xuất đi cùng [kế hoạch triển khai](tram-den-mua-nuoc.md). Các mô tả dưới đây là brief dùng để sinh ảnh, vẽ, làm hoạt ảnh và sản xuất âm thanh. Mỗi hàng ứng với một gói giao, có thể chứa nhiều tệp. ID gói phải có trong manifest trước khi khóa phase. Phiên bản 1.0 có một nhân vật chơi được, ba địch thường, ba trùm, ba khu, một tuyến truyện hoàn chỉnh và đầy đủ giao diện từ vào game tới chơi lại.

## Chỉ đạo hình ảnh

Khung ngang phiêu lưu 2D theo phương ngang. Mùa mưa vùng sông nước được gợi bằng bến phao, vách trạm thủy công, cầu gỗ, nước dâng, ống dẫn và ánh đèn hổ phách. Dùng các mảng phẳng, viền mảnh vừa đủ đọc và chất cọ giấy có chừng mực. Vật thể có thể đi, né, nhảy và bám móc phải nổi hơn lớp trang trí. Nền chủ đạo xanh mực `#152B42`, tím mưa `#324568`, xanh xám `#6C8193`. Đèn hổ phách `#FFBA61`. Phân biệt điểm neo bằng vòng khuyên khuyết, hướng đòn bằng hình nêm hoặc đường vạch, vật hồi phục bằng hình bình và lõi riêng.

Ba bảng màu cảnh đi từ xanh tím chiều mưa ở Bến phao, sang xanh ngọc và rỉ đồng ở Cống hai tầng, sang chàm đậm và hổ phách ở Trạm đèn cuối. Nền có độ bão hòa thấp để người chơi tách được màu áo và đèn. Khung hình dội nước, animation và UI đều tự sản xuất. Hình sinh chỉ dùng bản nguồn đã duyệt quyền sử dụng. Giữ ID prompt, mẫu tham chiếu nội bộ, đời bản sinh và nguồn sửa trong hồ sơ asset.

## Nhân vật, địch và trùm

| ID gói | Brief sinh ảnh và làm model sheet | Bộ khung phải bàn giao |
| --- | --- | --- |
| AN | An dáng gọn, áo mưa ngắn vàng hổ phách, khăn xanh mực, ủng cao, dây cuộn nằm ngang hông, gậy cách điện có vòng đồng. Tạo trước một sheet đứng trung tính cùng tỉ lệ cho 4 góc nhìn, bảng mặt/đạo cụ và hình dáng đen thu nhỏ. | 15 clip trong kế hoạch, cộng pose đứng trên menu. Key pose móc gồm tay thả, dây căng và chân chuẩn bị đáp. Vệt đòn riêng. Portrait HUD và ảnh nguyên thân cho cover. |
| EN-PHAO | Phao Kẹp thấp, thân bầu ngang, hai ngàm lớn lộ trước thân, đèn tam giác nhỏ, chân ngắn tạo dáng lao ngang. | Đứng, đi, báo ngàm mở, lao, hồi, đau và tắt nguồn. Hình báo chỉ hướng bằng mở ngàm, chớp không cần cho nhắc chính. |
| EN-VIT | Vịt Đồng có cổ cao, cánh bản rộng bằng đồng xỉn, thân tam giác, chân lò xo. Khi chuẩn bị phóng, hai tấm cánh xòe đối xứng. | Đứng, di chuyển, mở cánh báo đòn, phóng, gập cánh hồi, đau và tắt nguồn. Tia nước thấp có atlas riêng. |
| EN-XE | Xe Gạt có bánh vuông lớn, càng ngang có khớp trái/phải, vỏ ngoài hai tấm. Hình tổng thể cao hơn Phao Kẹp và vuông hơn Vịt Đồng. | Đứng, bò, ghì càng, quét, hồi, đau và tắt nguồn. Thêm hai mức vỏ nứt/tách dưới dạng layer. |
| B-TỜI | Tời Kênh dạng máy cẩu chân phao, gầu bất đối xứng và cuộn xích nhìn rõ. Lõi tròn nằm bên sườn. Phác 3 bố cục silhouette, chốt một trước key pose. | Đứng, đi, báo/vung gầu, kéo bục, báo chuyển pha, lộ lõi, trúng vỏ, gục, pose chân dung HUD. Xuất xích, gầu và bục theo layer. |
| B-CỐNG | Cửa Cống Nổi hình cửa đôi có khoang sáng dọc ở giữa, thân nặng sát nước và chân đứng tạo hai tầng hình. Mảng dấu cống theo cấu trúc riêng của dự án. | Đứng kín, báo nước, dâng dòng, đổi cao, đóng cửa, lộ lõi, đau, gục, portrait. Nước báo và nước gây sát thương có outline riêng. |
| B-ĐÈN | Đèn Lệch Dòng thân cao như đèn trạm, đầu chóa ba mặt, cánh xoay và đế trượt. Lõi giữ hình lục giác, dấu pha thay bằng số cánh chóa mở. | Đứng, xoay dự báo, quét hướng thấp/cao, đổi pha, mở lõi, chuyển neo, đau, gục, portrait. Nêm báo đòn không dính trong ảnh trùm. |
| STORY | Đoàn ghe nhìn thấy từ xa, người gác dưới mái hiên và An trong khung kết. Nét gọn, không có chữ trong ảnh để UI đặt chữ Việt. | Một khung mở, ba khung chuyển vùng có thể ghép lớp nền và 3–5 khung kết. Ít nhất ba khung kết thể hiện đèn bật, đường nước được dẫn và ghe đi qua. |

Làm model sheet trước khi sinh dáng bổ sung. Dùng phong cách và ảnh nhân vật đã duyệt xuyên suốt. Họa sĩ chỉnh tỉ lệ, chi tiết và viền thủ công, dựng pose chuyển tiếp, xuất pivot bàn chân theo cùng mốc. Không lấy các ảnh sinh độc lập làm khung liên tiếp nếu tỉ lệ và đường viền bị nhấp nháy. Mỗi clip có ít nhất một pose dễ đọc trước đòn và một pose hồi rõ ràng. Khung va chạm kiểm bằng dữ liệu mô phỏng. Sheet nguồn giữ đầy đủ layer, export atlas ghi clip ID, file, pivot, frame ms và event. Kiểm thử ở kích thước nhân vật 48 px và ở độ phân giải nội bộ 960×540.

## Nền và màn chơi

| Gói | Ba lớp sinh ảnh | Bộ ghép tay và trạng thái |
| --- | --- | --- |
| ENV-BẾN | Xa có dãy mái và ghe mờ dưới chân trời. Trung có bến ngang, cọc và vách kho. Cận có lau, dây treo và tấm bạt ở hai biên, giữ vùng giữa sân thoáng. | Gạch đất ẩm, gỗ cầu, phao, mặt nước, bóng đổ, khoang dầu, mốc entry/mid, biển sân trùm, hai neo và trạm đèn tắt/sáng. |
| ENV-CỐNG | Xa có đê thấp và ống nước. Trung có hai tầng cống với chiều sâu nhìn được và cửa lớn. Cận có mép lan can, ống và lưới thoáng. | Gạch xi măng/rỉ đồng, bệ trên/dưới, luồng bọt đứng, bậc lên, ngách pin, ba mốc, cửa trùm và đèn tắt/sáng. Có bản khô và nước dâng theo từng phân đoạn. |
| ENV-TRẠM | Xa có kênh, bóng núi thấp và đường đèn xa. Trung có trụ nhà máy cũ và bệ quanh cột đèn. Cận có khung cửa và dây đung đưa ở hai biên. | Gạch đá tối, sàn thép, điểm neo nổi dễ đọc, hai ngách dầu/pin, ba mốc, cửa trùm, nền phản chiếu khi đèn bật. |

Mỗi khu xuất ít nhất một ảnh ghép cảnh ngang 16:9 và một crop 4:3 cho review vùng nhìn trên thiết bị nhỏ. Lớp xa/trung/cận xuất rời, cho phép lặp ngang. Collision riêng theo tile/shape. Gờ đứng phải có cạnh rõ. Viết brief sinh theo khu gồm ánh sáng, góc camera ngang, độ sâu và mục vật thể cần chừa để đặt sprite. Bố cục procedural ghép tay theo bản đồ gameplay đã khóa, nhất là tọa độ neo, cửa cảnh, lối thoát và khoảng trống của trùm.

**Gói VFX** gồm mưa nhẹ/mưa dày, sóng nước, phản đòn, dây căng, vòng nhắm neo, vệt gậy 3 nhịp, đòn hụt, chớp trúng, vỏ nứt, dầu, pin, quét điện, nước báo trước và nước thật, hình nêm báo trùm, dấu địch phía ngoài camera, sáng trạm và fade. Mỗi effect có phiên bản an toàn khi bật giảm chớp/rung. Khi hai hiệu ứng chồng, vùng báo đòn giữ ưu tiên cao hơn vật thưởng và hit sparkle.

## Màn hình và trạng thái giao diện

Thiết kế mockup 1280×720 và 360×740, thêm một bản mobile ngang. Giao diện dùng HTML/SVG hệ thống cho nút, focus, thông báo và nhãn. Ảnh sinh dùng cho minh họa, nền mở/cảnh kết và artwork cover. Dùng icon vector tự thiết kế ở cỡ nhỏ. Chữ, số, gợi ý và nội dung lỗi thay đổi được bằng dữ liệu.

| Màn hình | Nội dung cần thiết | Trạng thái phải duyệt |
| --- | --- | --- |
| Thẻ danh mục và ảnh chia sẻ | Cover 640×360, An hướng về đèn ở phía đối diện, khoảng thở quanh vùng cắt; crop thẻ nhỏ và ảnh OG theo chủ đề. | Bìa có thể đọc ở 160×90, light/dark, không trùng khung ứng dụng game khác. |
| Mở/tải | Logo chữ, tranh bến, nút chơi, tiến độ tải khu đầu. | Tải bình thường, retry gói lỗi, mất mạng khi chưa nạp đủ. |
| Menu | Tiếp tục, chơi mới, luyện trùm, cài đặt, trợ giúp. Có nút lưu cloud sau lựa chọn chơi. | Khách mới, đã có save, win, luyện chưa mở, chuyển mode, quay lại danh mục. |
| Chọn mode và xác nhận chơi mới | Hai mức, các tác động ngắn, tên khu/điểm lưu đang có. | Slot có/không có save, hủy và xác nhận ghi run mới. |
| Tutorial | Đi/nhảy, né, đánh, móc, quét, nhặt. Ví dụ ở đúng nơi và đổi theo thiết bị. | Keyboard/focus, cảm ứng, đổi phím, trợ năng, xem lại. |
| HUD chiến đấu | HP/khí, combo chỉ hiện khi có ý nghĩa, tín hiệu neo, boss HP/pha, địch còn lại, trạng thái checkpoint. | Màn thường, set piece nhiều địch, địch ngoài khung, trùm đổi pha, giảm chuyển động, cảm ứng nhiều ngón. |
| Tạm dừng và cài đặt | Tiếp tục, điều khiển, riêng volume nhạc/hit, giảm chuyển động/chớp, quay menu. | Dừng do blur, đổi hướng màn, trình phát audio chưa được kích hoạt, focus trở về nút đúng. |
| Chuyển mốc/nâng cấp | Trạm sáng, hai thẻ nâng cấp, hiệu ứng mỗi lựa chọn, nút tiếp tục sau lưu. | Lưu local xong, không có mạng, local hết chỗ, tải khu kế lỗi, reload trong lúc chọn. |
| Thua | Thử lại đúng mốc, tên checkpoint, tùy chọn luyện nếu đã mở hoặc quay menu. | Thua ở đường, thua trùm, retry đang nạp, mất mạng. |
| Luyện trùm | Danh sách trùm đã gặp, tên phòng, mở và quay lại. | Khóa có lý do, vào luyện, đặt lại, thắng và thua khi luyện. |
| Kết thúc/kết quả | 3–5 khung kết, thời gian, số lần ngã, combo, credits, chọn chơi lại/luyện/về thư viện. | Chuẩn/hỗ trợ, xem lại cảnh kết, không cần âm thanh để hiểu. |
| Lưu đám mây | Form email OTP, trạng thái gửi, mã hết hạn, hai slot và thông tin lần đồng bộ. | Signed out, đang gửi, mã sai/quá hạn, local vẫn lưu trong lúc offline. |
| Xung đột và phục hồi | So hai snapshot bằng khu/checkpoint/thời điểm, nút chọn từng bản, thông báo khi giữ bản phụ. | Chọn cloud, chọn thiết bị, retry khi revision vừa đổi, mất quyền giữa chừng. |
| Xóa cloud và riêng tư | Nội dung bị xóa, xác thực lại, chọn riêng lưu trên thiết bị, xác nhận và trạng thái xóa. | Thành công, lỗi 401/503, quay lại menu khách, không hiển thị dữ liệu tài khoản cũ. |

## Âm nhạc và hiệu ứng

| ID | Nội dung | Mốc đồng bộ |
| --- | --- | --- |
| MUS-MENU | Chủ đề 25–40 giây, gảy dây thưa và nền mưa. | Fade vào sau thao tác đầu tiên. |
| MUS-B1, MUS-B2, MUS-B3 | Ba vòng 45–75 giây và ba ambient sạch. Khu 1 có nhịp gỗ nhẹ, khu 2 thêm tiếng kim loại ngắn, khu 3 thưa hơn để chừa tín hiệu trùm. | Loop theo sample. Mỗi lần thắp trạm thêm hòa âm hổ phách trong đoạn chuyển. |
| MUS-BOSS | Hai lớp cùng tempo, nền nhịp gỗ và lớp căng thẳng. Có stem riêng. | Đổi lớp theo pha tại đầu nhịp gần nhất; cue riêng báo pha phát ngay. |
| MUS-END, MUS-FAIL | Kết 8–12 giây, thua 2–3 giây, hai màu hòa âm khác nhau. | Khi trạng thái kết đã chốt. Khi retry fade ngắn sang nhạc khu. |

Mười tám SFX ghi mỗi sound ID, điểm phát, ưu tiên, độ dài và biến thể. Kênh cảnh báo và tình trạng người chơi đứng trước âm nền, hiệu ứng thưởng và âm trang trí. Bản 1.0 chọn WAV master và nén Opus/AAC từ cùng master. Âm thanh được tạo hoặc thu mới, các cue đánh và trúng có thể có 2–3 take ngắn. Giữ cả các stem nhạc và phiên nguồn để chỉnh.

| Nhóm | Danh sách âm bắt buộc | Mốc và thời lượng gợi ý |
| --- | --- | --- |
| Di chuyển | Nhảy, đáp, né, móc bám, móc hụt | Nhịp nhập hoặc frame đáp, 80–350 ms. Móc bám có tiếng dây căng. Móc hụt có tiếng lướt rỗng. |
| Đòn | Vung gậy, trúng thân, trúng vỏ, nứt vỏ, phát quét, trúng quét | Vung trước hit, trúng theo event simulation. 80–450 ms, nứt vỏ dài hơn và khác cao độ. |
| Tín hiệu | Báo nước, báo đổi pha, An bị thương | Phát ngay khi vào trạng thái báo/nhận đòn, 200–900 ms. Tín hiệu nước nghe được qua mưa nhưng vẫn có vệt bọt. |
| Phần thưởng | Nhặt dầu, nhặt pin, lưu mốc, thắp đèn | Cập nhật vật phẩm trước cue, cue lưu chỉ phát sau commit local, 180–1500 ms. Nhạc không che cue. |

Đo trong bản game với âm lượng tổng, nhạc và SFX ở mức mặc định. Giữ headroom nội bộ, bảo đảm peak output ≤−1 dBTP khi bật nhiều âm. Khi pause/ẩn tab, giảm hoặc ngắt ambient, dừng tạo SFX và không lặp cue cũ khi trở lại. Tối đa tám SFX đồng thời, cue trùm và sát thương được ưu tiên. Tất cả mốc cần xử lý đều có tín hiệu hình độc lập.

## Quy trình và nghiệm thu

1. **P1 chốt toàn bộ brief.** Dựng style sheet, naming, sheet An, mẫu nền một lớp và nhạc/cue mẫu. Mỗi prompt sinh ảnh xác định chủ thể, tỷ lệ, tư thế, ánh sáng, camera, layout trống và kích cỡ xuất. Lưu prompt, phiên tạo và quyền dùng với ảnh được chọn.
2. **P2 duyệt một sân thực chiến.** Duyệt An, một địch, một trùm, Bến phao, UI cơ bản với thua/thắng và cả nhóm âm cần để chơi thử. Soát hitbox, đọc tắt tiếng, 360 px và cảm ứng. Khóa asset contract sau vòng chơi thử.
3. **P3 sản xuất hàng loạt.** Sinh hoặc vẽ các sheet/nền theo những gói đã duyệt, dựng hoạt ảnh, đặt âm mới theo event, giao đầy đủ ba khu. Tách nhánh art thô, revise và asset đã duyệt. Chỉ bundle asset đã duyệt.
4. **P4 hoàn thiện màn cloud.** Duyệt các màn lỗi, conflict, import và xóa trên staging với account thử. Không dùng ảnh trang trí tại hộp thoại xác nhận nếu làm nhãn hoặc số mốc khó đọc.
5. **P5 kiểm tra đủ và trường hợp xấu.** Tool build phải so manifest với ID gói/phần tử dùng thật, báo file thiếu, âm không có fallback, frame lệch pivot hoặc version, file quá ngân sách, bản reduced-motion thiếu và ảnh thiếu nguồn. QA đối chiếu mỗi hàng trong bốn bảng nội dung với ảnh/clip chứng minh trên thiết bị. Chơi trận đông địch, tắt tiếng và lặp một vòng nhạc để soát loop.
6. **P6 bàn giao.** Lưu master, bản nén, atlas metadata, bảng asset quyền sử dụng, prompt, UI screenshot, bảng event–SFX, xác nhận âm lượng, manifest hash và credits. Bộ tài nguyên runtime theo nội dung phát hành tách khỏi bản nguồn. Kiểm kê toàn bộ ID một lần trước khi publish.

Bảng này đặc tả phần sinh và sản xuất tài nguyên. Chỉ đánh dấu hoàn tất từng gói khi có tệp nguồn, bản xuất, bản xem trong game và xác nhận quyền sử dụng.

## Bộ ảnh đã sản xuất

Bộ ảnh bản đầu có 26 tệp WebP, tổng 1.356.996 byte. Ba nền khu gồm `ben-phao`, `cong-hai-tang` và `tram-den-cuoi`. Bìa dùng `cover` và bản cắt 16:9 `cover-wide`. Bốn khung truyện dùng `story-intro`, `story-sluice`, `story-tower` và `story-ending`. Hình được sinh mới theo brief về vùng sông nước, áo mưa vàng, máy dẫn đường bằng đồng và ánh đèn hổ phách.

Bộ sprite nền trong gồm An, tám tư thế hoạt ảnh của An, ba địch, ba trùm, dầu và pin. Các tư thế chạy, nhảy, đánh, né, móc, trúng đòn và ăn mừng giữ tỉ lệ vật lý theo chiều cao nguồn. Vị trí đặt ảnh dựa trên đáy tư thế, với nhân vật hướng phải. Hai vật phẩm được tách theo thành phần ảnh độc lập để không lẫn chi tiết của nhau. Các tệp đã qua kiểm tra giải mã, alpha và màu nền chroma còn sót.

Bốn bảng PNG gốc được giữ ở `/workspace/generated_images/`. Sau khi cắt các ô theo bố cục 2×2 hoặc 4×2, các khung được tách nền, cắt theo alpha và xuất WebP. Nền xa và tranh truyện dùng ảnh ghép. Sàn, bệ, mép nước, dây móc và các tín hiệu tương tác được dựng riêng bằng bộ render để nhất quán với tọa độ mô phỏng.
