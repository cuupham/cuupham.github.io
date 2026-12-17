# Trạm Đèn Mùa Nước

Kế hoạch triển khai 1.0 cho Tobirift. Tên tạm. Một người chơi, hành động cuộn ngang trên trình duyệt, hỗ trợ bàn phím và cảm ứng. Mục tiêu cho lượt đầu là 18–25 phút, gồm ba khu, ba trận trùm và một kết thúc. Người chơi vào game ngay và có thể bật lưu đám mây khi cần chơi qua thiết bị khác.

## 1. Ý tưởng và dữ liệu nghiên cứu

Mưa đầu mùa làm tắt ba trạm dẫn đường trong một vùng kênh rạch giả tưởng. Người chơi là An, thợ bảo trì dùng gậy cách điện và dây móc để tiếp cận các trạm, đổi cao độ và tránh những cỗ máy bị dòng nước làm chập mạch. Thắp đèn cuối sẽ dẫn đoàn ghe qua vùng ngập. Mỗi trạm sáng làm thay đổi nền cảnh và thêm một lớp âm nhạc.

**Cơ chế chính là dây móc.** Trong một nhịp, người chơi quyết định kéo mình lên gờ để né, giữ khí để phản công, hoặc đổi chỗ để chạm vào bộ phận của trùm đang lộ ra. Dùng cùng một cơ chế cho di chuyển và giao tranh giúp người chơi luyện được kỹ năng khi đi đường, rồi dùng lại với áp lực cao hơn.

| Quan sát khi chơi Yanloong | Quyết định thiết kế mới | Cách kiểm tra |
| --- | --- | --- |
| Lính giáo, lính kiếm và phi tiêu tạo áp lực khác nhau, đặc biệt khi cùng xuất hiện. | Ba vai trò địch với dáng, nhịp báo và tầm đánh riêng. Mỗi lúc giới hạn số đòn có thể chạm người chơi. | Người mới phân biệt đúng ít nhất hai vai sau khu 1. |
| Rơi khỏi gờ có thể gặp địch khuất khung nhìn. Lăn đổi phía giúp thoát kẹp. | Bố trí điểm móc, lối đáp và vật phẩm trong tầm nhìn. Camera xem trước đủ để đọc điểm đáp. Có đường thoát khỏi góc. | Chơi ở bề ngang nhỏ nhất, thử mỗi đường móc với camera ở hai biên. |
| Khí mất khi đánh hụt. Đòn nối, cú trúng và bộc phát có tín hiệu riêng. | Dây móc tiêu khí khi thực sự bám; cú quét hụt vẫn tốn khí. Âm gió, âm trúng và âm phá vỏ có âm sắc khác nhau. | Chơi tắt tiếng và chơi che HUD từng lượt để kiểm tra tín hiệu dư thừa. |
| Quả đào, nhân sâm và bình khí khiến người chơi cân nhắc có đổi vị trí giữa trận hay không. | Một ngách có đồ hồi phục tại mỗi khu. Phần thưởng đặt trước khi kích hoạt chốt hoặc trong khoảng trống đọc được. | Quan sát người chơi có tự chọn ngách khi máu thấp. |
| Continue về đầu cảnh mất nhiều phút trước lần thử trùm tiếp theo. Một số sân khóa cả hai biên. | Lưu trước trùm và thử lại ngay. Lối ra hiển thị điều kiện mở, địch sót phải quay lại tầm nhìn. | Thua liên tiếp ở mọi trùm, bắt đầu lại trong hai giây sau thao tác. |
| Có màn kết Easy và các đoạn Hard vẫn chưa quan sát tới. Nhật ký có đo cấu trúc âm thanh và hoạt ảnh của tệp tham chiếu. | Thiết kế một kết thúc hoàn chỉnh cho cả hai chế độ. Dùng các quan sát về phản hồi để đặt giả thuyết. Tất cả hình, âm, nhân vật, lời và màn chơi được sản xuất mới. | Duyệt nguồn tài nguyên, chạy hết hai chế độ và xem cảnh kết. |

Nguồn đối chiếu ở cuối kế hoạch. Con số cân bằng bên dưới là cấu hình khởi điểm. Điều kiện qua mỗi phase dùng kết quả đo và chơi thử.

## 2. Luồng chơi và luật

### Vòng lặp

Mở trang → chọn chuẩn hoặc hỗ trợ → học di chuyển, đánh, né và móc trong khoảng 90 giây → xem địa hình → đọc tín hiệu địch và đánh → chọn hồi phục hoặc tiến thẳng → lưu ở mốc giữa khu → lưu trước trùm → thắp trạm → chọn một cải tiến → sang khu tiếp theo. Khu 3 kết thúc bằng cảnh đèn phản chiếu trên kênh, bảng kết quả và nút chơi lại trùm từ menu luyện tập.

- **Đi và nhảy.** A/D hoặc trái/phải, Space để nhảy. Vận tốc ngang tối đa 210 px/s ở hệ tọa độ 960×540. Coyote time và input buffer 100 ms. Bệ một chiều có lối xuống bằng phím xuống và nhảy. Cú rơi hụt điểm móc ở khe mất 15 máu, đặt lại bờ gần nhất. Hết máu đưa về mốc.
- **Đánh.** J, ba nhịp 10/12/18 sát thương. Khung chuẩn bị/tác dụng/hồi lần lượt 90/80/160, 95/90/170, 140/110/250 ms. Hitstop 35–55 ms chỉ tại đối tượng liên quan, không kéo dài thời gian bất tử. Một lần vung tính tối đa một nhịp dù chạm nhiều mục tiêu. Trúng đòn hoặc 900 ms không có cú trúng sẽ ngắt chuỗi. Bộ đếm tăng khi tiếp xúc thành công.
- **Né.** K, có hướng theo phím di chuyển hoặc hướng mặt. 240 ms, miễn sát thương 40–170 ms, hồi 650 ms tính từ lúc bắt đầu. Hủy đòn bằng né trong 100 ms cuối hồi chiêu. Trúng đòn cho 500 ms miễn sát thương tiếp theo. Đòn hất ngã giữ người chơi tối đa 400 ms.
- **Móc.** L. Quét điểm neo hợp lệ trong 250 px, phía đang nhìn; ưu tiên hướng nhập, khoảng cách, rồi ID ổn định khi đồng hạng. Hiện vòng ngắm trước lúc bấm. Bám thành công tốn 20 khí, kéo tối đa 280 ms theo quỹ đạo giới hạn, hủy nếu điểm đáp bị chắn và trả lượng khí đã trừ nếu chưa bắt đầu kéo. Có thể nhảy rời ở 80 ms cuối. Móc không miễn sát thương. Móc vượt tuyến chính có phương án đi bệ cơ bản hoặc trạm cấp khí tối thiểu khi đứng yên ngoài chiến đấu, để hết khí không khóa đường.
- **Quét điện.** U. Tốn 35 khí khi phát, kể cả hụt. Chuẩn bị 180 ms, vệt ngang 150 px, sát thương 24 hoặc hai điểm vỏ theo loại địch. Địch đang có giáp hấp thụ đòn thường theo dữ liệu, cú đánh trúng vẫn có tín hiệu riêng. Khí 0–100, hồi 7 cho mỗi đòn thường trúng tối đa một lần mỗi cú; sau 4 giây ngoài giao tranh có thể hồi tới 35 khí, 8 mỗi giây.
- **Tạm dừng và trợ năng.** Escape mở menu HTML. Cảm ứng có trái, phải, nhảy, đánh, né, móc, quét và nút tạm dừng. Game hướng ngang có bố cục chơi được ở màn hình dọc với khung sân phía trên cụm nút. Chuẩn và hỗ trợ có slot riêng. Hỗ trợ tăng thời gian báo đòn của địch ×1,3, giảm sát thương nhận ×0,75, chọn neo trong 285 px. Có đổi phím, giảm rung ảnh, giảm chớp, chỉnh nhạc và hiệu ứng riêng. Không phụ thuộc màu, tiếng hoặc tổ hợp phím để qua bài hướng dẫn.

### Vai trò và nhịp trận

| Đơn vị | Dấu hiệu trước đòn | Cách xử lý dự kiến |
| --- | --- | --- |
| **Phao Kẹp**, 30 HP | Hai ngàm mở, hạ thân 350 ms rồi lao thẳng. | Né qua, đón ở giai đoạn hồi 550 ms. |
| **Vịt Đồng**, 42 HP | Cánh mở hình quạt 550 ms, hai tia thấp tách nhau. | Đứng sau điểm chắn, lên bệ hoặc rút gần để cắt đòn. |
| **Xe Gạt**, 70 HP, hai điểm vỏ | Càng kéo chân trụ 480 ms rồi quét thấp. | Móc qua đầu hoặc dùng quét điện phá vỏ. |
| **Tời Kênh**, 180 HP | Quét gầu, khoảng hồi; từ 55% thêm cú kéo cả bục, hai điểm neo sáng tuần tự. | Đọc neo an toàn, tiếp cận một bên sườn. |
| **Cửa Cống Nổi**, 230 HP | Dòng nước báo bằng mép bọt 600 ms; từ 60% đổi tầng và thêm một nhịp cửa đóng. | Đổi cao độ, đánh lõi lúc cửa mở trong 1,2 giây. |
| **Đèn Lệch Dòng**, 320 HP | Quét chùm sáng có hình nêm; mốc 70% và 35% đổi hướng quét và thứ tự neo. | Di chuyển tới phía chân đèn, chọn né hoặc móc, đánh lõi trong 1,4 giây. Lính phụ xuất hiện một lần giữa hai pha. |

Mỗi địch có trạng thái tiếp cận, báo đòn, tác dụng, hồi, choáng và ngã. Tối đa sáu địch thường hiện cùng lúc, tối đa hai đòn nguy hiểm có vùng chạm người chơi trong cùng cửa 250 ms. Trùm giữ một suất trong cửa này. Hoãn đòn đã lên lịch khi vùng đáp bắt buộc đang bị chiếm. Sau khi hết nhóm, dừng tạo địch trong vùng lưu. Kẻ địch còn sót ngoài khung quay về điểm tập hợp, và HUD hiện số địch còn lại. Đòn xuyên bệ hoặc trúng ngoài màn hình là lỗi chặn phát hành.

Mỗi sân trùm có đường ngang thoát về hai phía. Tời Kênh kích hoạt hai neo tĩnh sau cú quét. Cửa Cống Nổi dùng cặp bệ có báo điểm đáp từ sàn. Đèn Lệch Dòng cho ít nhất một vị trí an toàn trên sàn để người chơi có thể đợi hồi khí. Mỗi lần đổi pha có pose riêng, một tín hiệu âm thanh và tối thiểu 600 ms trước đòn mới. Trong nhịp này có thể quan sát tín hiệu và đi, còn lõi tạm đóng. Sát thương dư kích hoạt một mốc đổi pha tại một thời điểm. Nhịp trùm chỉ tiếp tục khi cửa sổ đọc pha kết thúc.

### Bản đồ, nội dung và kết thúc

| Khu | Các chặng và checkpoint | Lý do quay lại |
| --- | --- | --- |
| **Bến phao** | Đầu khu có bài hướng dẫn và một Phao Kẹp → đấu hai Phao Kẹp → mốc giữa trước bè → Vịt Đồng và Phao Kẹp → sân Tời Kênh. Có khoang trên sàn thấp với dầu hồi 30 HP. | Thử qua bè chỉ dùng một móc, học né nhịp quét của trùm. |
| **Cống hai tầng** | Lối cao và đường chân cống gặp lại trước mốc giữa → Xe Gạt và Vịt Đồng, có vạch cảnh báo nước → sân Cửa Cống Nổi. Ngách hạ tầng có pin 35 khí. | Thử chọn tuyến cao, tập kết hợp móc và né để vào cửa mở. |
| **Trạm đèn cuối** | Đoạn cạn dạy tín hiệu hình nêm → trận ba vai trò với đường thoát nhìn thấy được → mốc giữa → sàn lên trạm → sân Đèn Lệch Dòng. Có dầu hoặc pin theo nhu cầu định sẵn, hai vật phẩm ở hai lối. | Thử chuyển pha sạch và hoàn thành với ít lần ngã hơn. |

Máu tối đa 100, đầy khi bắt đầu hoặc thử lại checkpoint. Khí khởi tạo 50, mọi điểm neo bắt buộc đầu phân đoạn nằm trong ngân sách đó. Cải tiến thứ nhất chọn sau khu 1 giữa **Cuộn dây nhẹ** (chi phí móc 15) và **Tay gậy nặng** (+4 sát thương đòn ba). Cải tiến thứ hai chọn sau khu 2 giữa **Pin bền** (+10 khí khi khởi tạo) và **Đế chắn** (+80 ms miễn sát thương sau khi trúng). Lựa chọn hiện tác động cụ thể. Chứng minh cả bốn tổ hợp đều qua được hai chế độ. Thành tích lượt gồm thời gian chơi chủ động, số lần ngã và chuỗi trúng cao nhất. Kết quả luyện trùm tách khỏi lượt chiến dịch. Ghi nhận thời gian và số ngã tới mốc thành công gần nhất; thử lại tính phần tích lũy trong phiên, đóng trang giữa trận khôi phục đúng số đã chốt ở mốc. UI gọi đây là thành tích cá nhân.

Chỉ có ba mốc mỗi khu gồm **entry**, **mid**, **boss**, cộng trạng thái hoàn thành tại mốc boss khu 3. Chốt lưu ở thời điểm vào vùng yên và một lần khi thắng toàn game. Từ cảnh chọn nâng cấp dùng một giao dịch cho lựa chọn và mốc đầu khu tiếp theo. Thua quay về mốc đang có. Trùm tái tạo nguyên trận. Quyền luyện trùm chỉ mở khi đã tới mốc boss, được suy từ mốc xa nhất của lượt. Bản thử bao gồm màn kết đầy đủ sau một trùm ngắn để kiểm chứng luồng ngay từ đầu.

## 3. Tài nguyên, chuyển động và âm thanh

Xem [bảng sản xuất tài nguyên](tram-den-mua-nuoc-assets.md) để lấy brief sinh ảnh, bộ pose, lớp nền, các trạng thái giao diện, danh mục nhạc và SFX. Nhóm hình/âm dùng bảng đó để kiểm kê bản gốc, bản xuất và ảnh xem trong game ở P2–P6.

| Gói | Danh mục bản 1.0 | Chuẩn bàn giao |
| --- | --- | --- |
| Nhân vật | Một An, ba địch, ba trùm, một chân dung An, ba hình trùm cho HUD. | Sheet silhouette chính diện/ngang, nguồn phân lớp. An có dáng áo mưa ngắn, móc ở hông; mỗi vai địch khác khối và cách di chuyển khi nhìn ở độ cao 48 px. Chân đáp và điểm cầm gậy ghi vào dữ liệu. |
| Hoạt ảnh | An có 15 clip gồm đứng, chạy, bật, rơi, đáp, ba đòn, né, kéo, quét, đau, ngã, thắp đèn và thắng. Mỗi địch 7 clip, mỗi trùm khoảng 9 clip gồm ít nhất hai đòn và đổi pha. | Ảnh nguồn ở kích thước gấp đôi runtime, xuất WebP alpha đóng atlas. Mỗi clip ghi start/end, pivot, hướng, sfx event và frame tương ứng. Mô phỏng sở hữu vùng đánh. Debug overlay cho họa sĩ xem sai lệch với khung hình. |
| Cảnh | Ba bộ nền, mỗi bộ có ba lớp xa/trung/cận, gạch nền, bệ, cọc neo, luồng nước. Một bộ hiệu ứng mưa và ba biến thể đèn tắt/sáng. | Nền lặp không lộ mép, lớp trước không che vùng báo đòn và điểm đáp. Vật cản, điểm neo, camera và vùng địch là dữ liệu độc lập với hình. |
| Hiệu ứng/UI | Tia móc, dây, vệt gậy, dầu, pin, vỏ nứt, bọt nước, quét đèn, dấu hướng địch, icon trạng thái và cover 640×360 theo pipeline bìa Tobi. | HUD có số và hình. Khu tương tác cảm ứng ít nhất 44×44 CSS px. Kiểm tra tương phản và chế độ giảm hiệu ứng, thêm OG và bộ ảnh xem trước theo trang game. |
| Âm thanh | Một chủ đề menu 25–40 giây, ba vòng khu 45–75 giây, một vòng trùm hai lớp, hai đoạn thắng/thua, 18–22 hiệu ứng. | Master WAV 48 kHz, phân nhạc/ambient/SFX, xuất Opus và AAC fallback. Điểm lặp nghe liền. Lúc ra đòn, trúng, trượt, phá vỏ, báo nguy hiểm và lưu mốc phân biệt được khi cùng có nhạc. |
| Lời và văn bản | Hướng dẫn theo thiết bị, tên khu/địch, ba câu chuyển trạm, cảnh kết 3–5 khung, lỗi lưu cục bộ và xung đột cloud. | Chuỗi tiếng Việt có dấu lưu trong dữ liệu. Thử wrap ở 360 px. Góc nhìn hướng dẫn có thể xem lại từ menu. |

Chia hợp đồng dữ liệu và tài nguyên trước khi sản xuất hàng loạt. Mỗi asset có ID, vai trò, nguồn và quyền dùng, bản nguồn, file xuất, dung lượng và người duyệt. Chốt một bản moodboard, một atlas của An và một bộ âm hit đầu tiên ở Phase 2. Chốt tương quan clip và hitbox qua ít nhất một cảnh thực chiến trước khi nhân rộng. Mỗi bản phát hành sinh manifest có hash, kích thước nén, dạng MIME và bảng ánh xạ phiên bản. Nạp ưu tiên chữ, atlas An, map/địch khu 1 và âm tối thiểu; sau đó tải trước phòng trùm khi đến mốc giữa. Mục tiêu tải sẵn chơi ≤2,5 MiB và cả chiến dịch ≤16 MiB tải theo khu; atlas ≤2048 px mỗi chiều. Mục tiêu frame p95 ≤22 ms trên desktop và ≤33 ms trên Android tầm trung khi có đủ địch và hiệu ứng. Hiệu ứng mưa và parallax giảm mật độ khi cần.

Mười tám hiệu ứng bắt buộc gồm bật nhảy, đáp, né, móc bám, móc hụt, vung gậy, trúng thân, trúng vỏ, nứt vỏ, phát quét, trúng quét, báo nước, báo đổi pha, An bị thương, nhặt dầu, nhặt pin, lưu mốc và thắp đèn. Dùng nền nhạc thấp hơn cue nguy hiểm khi hai âm trùng nhau. Cùng một hành động luôn phát cùng họ âm. Các biến thể chỉ đổi nhẹ âm sắc hoặc cao độ. Trận trùm duy trì nhịp nền khi đổi lớp nhạc. Có thể phát chủ đề từ đầu nhịp sau khi Resume, đồng thời tránh phát lại âm đòn cũ.

## 4. Frontend và dữ liệu game

- Trang dự kiến `games/tram-den-mua-nuoc.html`, stub ở root và entry `src/pages/tram-den-mua-nuoc.js`. Tách core ở `src/features/games/tram-den-mua-nuoc/` thành mô phỏng, control, trình dựng cảnh/âm, checkpoint/sync. Dữ liệu phát hành ở `data/games/tram-den-mua-nuoc/<version>/`. Dùng Canvas 2D cho thế giới, HTML dựng menu, HUD, trợ năng và trạng thái lưu. Dùng lại vỏ game Tobi theo README.
- Tick cố định 60 Hz, render bằng requestAnimationFrame có nội suy. Tối đa năm bước bù mỗi khung, giảm hiệu ứng và tạm dừng khi ẩn tab. Input giữ và input cạnh được xử lý riêng. Khi blur, pointercancel, xoay màn hoặc mất visibility, xóa phím đang giữ và dừng âm. Không để thời gian ẩn tab tính vào lượt. Chuyển âm theo trạng thái game và xử lý giới hạn autoplay sau nút bắt đầu.
- Máy trạng thái **menu → hướng dẫn/đấu → chuyển mốc → đấu → thua/thắng** có trạng thái tạm dừng và tải tài nguyên riêng. Tách **luyện tập** khỏi campaign bằng trạng thái phiên. Nếu một gói tải lỗi, hiện nút tải lại. Giữ bản cũ có hash đủ để người dùng mở save cũ trong cửa sổ hỗ trợ.
- **Dữ liệu bất biến theo release.** `manifest` có version, rulesVersion, saveSchemaVersion, hash, nhóm stage. `stage` có id, bounds, spawn, platforms, anchors, hazards, encounters, exits và checkpoint IDs. `encounter` có vùng kích hoạt, giới hạn địch, danh sách spawn theo điều kiện, camera, và trạng thái thoát. `enemy/attack` có hành vi, HP, segment báo/tác dụng/hồi, các hộp theo tick, sát thương, animation và audio event. Công cụ kiểm tra mọi khóa, ID trùng, file thiếu, điểm đáp bị chắn, tuyến tiến và điểm hồi.
- **IndexedDB ngay từ Phase 2.** Database `tobi-tram-den`, v1 gồm stores `campaigns` (khóa [profile, mode], snapshot, cloudRevision, updatedAt), `pending` (key id UUID, index [profile, mode, createdAt], op, baseRevision, payload, retryAfter, accountBinding) và `preferences` (profile, phím, âm lượng, chuyển động). Giao dịch một lần để ghi campaign và pending. Trên guest chỉ ghi campaign. Nếu IndexedDB lỗi hoặc hết chỗ dùng phiên trong RAM và báo chưa lưu. Thử private browsing, reload, ẩn tab và mất mạng.
- **Đồng bộ nhiều tab.** IndexedDB transaction là ranh giới ghi. Dùng BroadcastChannel báo slot thay đổi, đọc lại revision trước khi ghi; nếu tab kia đổi run, giữ bản đang chơi trong RAM và hiện lựa chọn sau checkpoint. Hàng đợi có tối đa một yêu cầu chưa gửi mới cho mỗi slot, gộp các mốc mới nhất theo cùng run. Request đã gửi giữ nguyên UUID và payload đến khi có kết quả hoặc hết thời hạn. Nếu cần ghi lần sau khi request chưa chốt, giữ một snapshot đợi và tạo request mới sau khi biết revision. Giữ guest và các UID ở namespace riêng. Đăng xuất không gửi hàng đợi của tài khoản cũ dưới UID mới.
- **Bản checkpoint v1** gồm `runId` UUID, `schemaVersion` 1, `contentVersion` nguyên, `stageNo` 1–3, `gate` entry/mid/boss, `cleared` boolean, hai trường nâng cấp dạng enum hoặc null, `activeMs` 0–604800000, `deaths` 0–10000, `bestCombo` 0–10000. Mode thuộc khóa slot. HP, khí, trạng thái địch, tọa độ và quyền luyện được dựng lại theo checkpoint. Yêu cầu cập nhật chứa `expectedRevision`; response lưu revision mới. Nếu import khách vào cloud là cùng chế độ và đã có cloud, hiển thị cả hai trước khi chọn.

## 5. Backend, giao thức và vận hành

GitHub Pages tiếp tục phục vụ frontend. Đề xuất một dự án Supabase riêng cho game, với Auth email OTP, Edge Function và Postgres. Khu vực dịch vụ chốt ở Phase 1 theo latency và ngân sách. Lưu local là mặc định. Backend dùng cho lưu nhiều thiết bị. Phiên bản đầu có chiến dịch một người và thành tích cá nhân. Live multiplayer, bảng xếp hạng công khai, cửa hàng và phân tích hành vi từ xa nằm ngoài bản 1.0.

| Hợp đồng | Dữ liệu và hành vi |
| --- | --- |
| `GET /v1/campaigns` | Bearer session hợp lệ. Trả hai slot tối đa, revision và snapshot. Cache-Control no-store. Slot chưa tồn tại không có trong response. |
| `PUT /v1/campaigns/{mode}` | Body `{requestId, expectedRevision, op, snapshot}`, tối đa 4 KiB. `op` là save, restart hoặc replace. Khởi tạo dùng revision 0; cập nhật dùng CAS với revision đang biết. Save chỉ đi tới mốc ngang hoặc cao hơn trong cùng run và nội dung tương thích. Restart luôn bắt đầu ở entry khu 1, runId mới, số liệu về 0. Replace chỉ dùng sau khi người chơi chọn rõ bản từ thiết bị khác hoặc guest. |
| `DELETE /v1/account` | Yêu cầu phiên đã xác thực lại trong 10 phút và xác nhận xóa. Dùng Auth Admin xóa UID. FK cascade xóa slot/remnant idempotency; thu hồi session theo Auth. Client phân biệt xóa cloud và xóa cục bộ qua lựa chọn rõ. |
| Lỗi | 400 schema/id sai, 401 phiên hết hạn, 403 origin/quyền, 409 revision hoặc requestId tái sử dụng sai payload, 413 body quá cỡ, 422 phiên bản không hỗ trợ hoặc chuyển mốc sai, 429 quá tải, 503 tạm thời. Response body có `code`, `requestId` nếu hợp lệ và chi tiết theo lỗi; 409 revision trả snapshot cloud của chính UID. |

**Luồng ghi.** API xác thực token qua Auth, lấy UID phía server và bỏ trường ngoài schema. Hash SHA-256 của payload theo canonical JSON gồm mode, op, expectedRevision và snapshot. Backend gọi stored procedure duy nhất để ghi. Trong một transaction, lock theo UID rồi slot để tuần tự hóa hai thiết bị, tra requestId, trả kết quả cũ nếu hash trùng, so revision, kiểm tra mốc và chế độ, ghi snapshot và receipt rồi commit. Chi tiết ở file schema. Mốc offline có thể nhảy tiến nhiều đoạn trong cùng run nếu các ràng buộc cấu trúc và lựa chọn hợp lệ. Đây là đồng bộ thành tích cá nhân do client báo. Soát luật này cả ở API và constraint DB. Không cộng tiến trình theo từng request.

**Xung đột.** So hai bản theo tên khu, checkpoint, thời gian cập nhật và chế độ. Người chơi chọn dùng bản cloud hoặc giữ bản thiết bị. Khi giữ, lưu bản cloud cũ thành bản phục hồi cục bộ rồi PUT replace với revision mới biết; nếu thiết bị khác vừa sửa, hiện lại xung đột. Khi dùng cloud, giữ bản thiết bị trong IndexedDB tối đa 7 ngày dưới một nhánh phục hồi. Không dùng đồng hồ client để tự ghi đè. Giữ retry theo backoff có jitter, tôn trọng Retry-After, hết 401 thì dừng gửi tới khi đăng nhập lại. Client hết hạn request pending sau 7 ngày thì đọc lại revision và đưa vào luồng hòa giải. Receipt có TTL 14 ngày.

**Phiên bản và quyền.** Hai chế độ độc lập. Snapshot có schema version để di trú, bản content đang hoạt động và bản ngay trước đó được ship song song trong giai đoạn hỗ trợ. Nhập DB (seed) từ chính manifest build. Quyền tables bị thu hồi từ roles client, API dùng quyền server trong biến môi trường riêng. Đọc phải scope UID và ghi phải qua RPC. CORS allowlist domain production và staging cụ thể. Mỗi request đọc tối đa 30/phút/UID, ghi 12/phút/UID; khóa OTP theo provider. Kiểm thử từ hai UID khác nhau. Log mã lỗi, requestId, độ trễ, phiên bản, không ghi email, token hay JSON save. Cảnh báo tỉ lệ 5xx >2% trong 5 phút với ít nhất 20 request; p95 save >1 giây liên tục 10 phút; kiểm tra job TTL hàng ngày. Mục tiêu tải chuẩn 25 người chơi cùng thử sync, RPO 24 giờ và RTO 4 giờ cho cloud, kiểm tra khôi phục DB trên staging. Khách vẫn chơi và hồi mốc nếu backend dừng.

**DB.** Bốn bảng Postgres gồm `content_releases`, `checkpoint_catalog`, `campaign_saves`, `save_receipts`, với DDL, constraints, quyền và index trong [schema đề xuất](tram-den-mua-nuoc-schema.sql). Auth là bảng do nhà cung cấp quản lý. DB lưu một hàng mỗi mode/UID, không lưu frame hoặc sự kiện đánh. Chi tiết đặt tên run và version nằm trong tài liệu schema. Job prune receipts dùng index theo thời hạn và xóa theo lô 500. Tính ngưỡng chi phí theo MAU thực, theo dõi dung lượng receipts và giới hạn ghi trước khi mở rộng. Quyền giữ bản sao theo cấu hình nhà cung cấp cần ghi rõ trong trang xóa dữ liệu. Tái triển khai frontend hoặc tắt nút cloud bằng cấu hình không chặn lượt local.

## 6. Phase triển khai và thứ tự bàn giao

Ước lượng sơ bộ **24–34 ngày công** cho thiết kế, frontend, nội dung/hình/âm, backend và QA. Việc làm mỹ thuật có thể chạy cùng frontend sau khi khóa art contract. Thời gian lịch phụ thuộc số người và kết quả chơi thử đầu tiên. Mỗi mục dưới đây là một ticket có người giữ đầu ra. Chốt số liệu trong playtest trước khi khóa bản phát hành.

### Phase 0 · Chốt sản phẩm · 1–2 ngày công

| Task | Chủ trì | Đầu ra và điều kiện xong |
| --- | --- | --- |
| P0.1 | Game design | Chốt một trang brief với ba hiểu biết từ nhật ký, mục tiêu phiên, nhóm người chơi và phân biệt chuẩn/hỗ trợ. |
| P0.2 | Game design + QA | Vẽ ba sơ đồ khu có tuyến bắt buộc, ngách, vùng camera và các mốc. Chỉ rõ nơi dạy tín hiệu được dùng lại tại trùm. |
| P0.3 | Lead | Đóng danh sách phạm vi, vai trò, thiết bị chuẩn và ngày kiểm tra bản thử. Đưa điểm nghẽn chính vào bảng rủi ro. |

**Qua phase khi** sơ đồ đi đủ từ bắt đầu đến kết, và mô tả dây móc cho thấy ít nhất hai cách xử lý một tình huống.

### Phase 1 · Nền kỹ thuật và hợp đồng · 2–3 ngày công

| Task | Chủ trì | Đầu ra và điều kiện xong |
| --- | --- | --- |
| P1.1 | Frontend | Tạo route triển khai riêng ở staging và feature module. Canvas resize, fixed tick, bàn phím và cảm ứng, pause/blur. Vỏ game và lỗi tải tài nguyên xem được ở 360 px. |
| P1.2 | Frontend + design | Định nghĩa scene, entity, action, checkpoint và asset manifest. Viết công cụ validate dữ liệu build. Có một fixture bị bác bỏ cho khóa thiếu, vùng đáp chặn và ID trùng. |
| P1.3 | Backend | Tạo project staging; áp SQL, seed chín checkpoint; viết schema kiểm tra body của API và fixture role test. Chọn domain, region, hạn mức và mail provider sandbox. |
| P1.4 | QA | Chốt Chrome/Firefox desktop, Safari iOS và Chrome Android với thiết bị thấp nhất ghi trong checklist. Lập baseline khung, thời gian tải và cách đo input. |

**Qua phase khi** route staging vào được, test scene và dữ liệu sai chạy được, và schema migrate trên staging chưa có dữ liệu.

### Phase 2 · Bản chơi thử một khu · 4–5 ngày công

| Task | Chủ trì | Đầu ra và điều kiện xong |
| --- | --- | --- |
| P2.1 | Frontend | Di chuyển, nhảy, né, móc, chi phí khí, hủy đòn, đứng bệ và giới hạn camera. Có debug hitbox và trạng thái nút. |
| P2.2 | Frontend + design | Combo, damage, hitstop và 2 vai địch. Một cảnh dùng neo để né và phản công, một đường đi bằng bệ. Tối ưu nhịp spawn và thời gian miễn sát thương. |
| P2.3 | Frontend | Bến phao từ menu tới kết thúc, thử lại trùm tại chỗ, IndexedDB v1, lỗi hết quota, checkpoint và phân tách luyện tập. |
| P2.4 | Hình + âm | Hoàn thành atlas An mẫu, Phao Kẹp, một lớp bến, âm nền ngắn, tiếng báo/ra đòn/trúng. Duyệt tài nguyên thật trên điện thoại trước khi tăng số lượng. |
| P2.5 | QA + design | Thử 6 người mới, 3 bàn phím và 3 cảm ứng, ghi thời gian hiểu móc, thử lại, tỷ lệ hoàn thành và lý do bỏ. Chỉnh ít nhất một vòng sau số đo. |

**Qua phase khi** ít nhất 5/6 người học được móc trong 90 giây, ít nhất 4/6 hạ trùm mẫu trong 3 lượt, thời gian thử lại ≤2 giây và cả hai kiểu điều khiển hoàn thành được. Nếu trượt, giới hạn sửa ở điều khiển, camera và bố trí cảnh, sau đó thử lại với nhóm mới trước khi sản xuất thêm màn.

### Phase 3 · Sản xuất đủ chiến dịch · 5–7 ngày công

| Task | Chủ trì | Đầu ra và điều kiện xong |
| --- | --- | --- |
| P3.1 | Design + frontend | Cống hai tầng và Trạm đèn cuối, đủ chín checkpoint, thứ tự chốt, ngách và lối trở về. Test mọi route với 0 khí và màn nhỏ. |
| P3.2 | Design + frontend | Hoàn thiện ba vai địch, ba trùm, bổ sung giới hạn áp lực. Tối thiểu hai cơ hội trừng phạt đúng cách mỗi vòng đòn. Luyện trùm mở đúng mốc. |
| P3.3 | Hình + âm | Hoàn thiện atlas nhân vật/địch/trùm; ba nền, hiệu ứng, HUD, cover, nhạc và SFX. Chốt âm hiệu đổi pha và dấu hiệu tương đương khi tắt âm. |
| P3.4 | Frontend + design | Cải tiến, chỉ dẫn tại chỗ, cảnh kết, credits, kết quả, chọn mức hỗ trợ. Số liệu phần kết khớp checkpoint hoàn thành. |
| P3.5 | QA | Chạy hết chuẩn/hỗ trợ với bốn tổ hợp nâng cấp, chơi lại chốt sau khi đóng tab, kiểm thử điều hướng DOM và cảm ứng nhiều ngón. |

**Qua phase khi** chiến dịch đầu tới cuối chạy đủ tám tổ hợp mode/nâng cấp, cả ba trùm có tín hiệu đầu-cuối rõ và còn tài nguyên trong ngân sách.

### Phase 4 · Đồng bộ đa thiết bị · 4–5 ngày công

| Task | Chủ trì | Đầu ra và điều kiện xong |
| --- | --- | --- |
| P4.1 | Backend | Edge endpoints, xác thực UID, read scope, canonical hash, request cap/rate limit, mapping errors và prune receipts. Staging test hai UID và roles client. |
| P4.2 | Frontend | OTP, guest import, 2 slot, màn so sánh save và nhánh phục hồi. Token hết hạn và đổi tài khoản giữ local đúng namespace. |
| P4.3 | Frontend + backend | Thử request mất ACK, đua cùng revision, restart trong khi request cũ chờ gửi, offline qua hai mốc, phiên bản DB/cached client lệch và restore backup. |
| P4.4 | Backend + QA | Xóa tài khoản bao gồm race với sync, kiểm thử backup/restore có seed, đo tải nhẹ và diễn tập tắt cloud bằng config. |

**Qua phase khi** 15 luồng đồng bộ ở phần validation chạy qua trên staging, kiểm thử xung đột thật giữa hai thiết bị và game vẫn lưu local khi API trả 503.

### Phase 5 · Chơi thử, cân bằng, hiệu năng · 4–6 ngày công

| Task | Chủ trì | Đầu ra và điều kiện xong |
| --- | --- | --- |
| P5.1 | QA + design | Chơi thử 12 người mới, sáu bàn phím và sáu cảm ứng, ít nhất ba lần chạy với tắt âm và ba lần giảm chuyển động. Mỗi người thử ít nhất qua khu 1. Đo tỷ lệ hoàn thành full, lượt chơi tự nguyện lại và lý do. |
| P5.2 | Design + frontend | Cân bằng theo vị trí thua, loại đòn và ngách bỏ qua. Đánh giá thời gian mở cơ hội đánh trùm, thời lượng chốt, nhịp địch tiếp viện. |
| P5.3 | QA + hình/âm | Soát toàn bộ cảnh báo bằng ảnh đơn sắc và tắt âm. Đo thiết bị di động chuẩn, chặn shader/atlas quá nặng, rà SFX và mức âm với nhiều hit liên tiếp. |
| P5.4 | Frontend + QA | Sửa mọi lỗi chặn hoàn thành, mất dữ liệu, crash, sai input và tải tài nguyên. Chạy lại tám tổ hợp critical path sau lần cân bằng cuối. |

**Qua phase khi** ít nhất 9/12 qua khu 1 mà không cần hướng dẫn miệng, ít nhất 7/12 hoàn thành chiến dịch trong khoảng 35 phút tính từ lần bắt đầu, ít nhất 8/12 chấm nhịp đánh từ 4/5 và 6/12 tự chọn chơi lại một trận. Kỳ vọng median lượt thành công 18–25 phút. Mẫu nhỏ dùng để tìm vấn đề, thêm một vòng chơi thử sau các thay đổi lớn.

### Phase 6 · Nghiệm thu và phát hành · 3–4 ngày công

| Task | Chủ trì | Đầu ra và điều kiện xong |
| --- | --- | --- |
| P6.1 | QA | Chạy validation matrix cuối trên 4 trình duyệt, cả mạng tốt/xấu và config cloud bật/tắt. Kịch bản luồng chơi gồm mở game từ catalog và quay lại. |
| P6.2 | Frontend | Đăng ký game, stub root, thẻ OG, sitemap, game count, cover, phiên bản import/cache. Chạy generator liên quan và `npm test`. Dùng manual browser smoke theo AGENTS.md. |
| P6.3 | Backend | Applied migration và seed trước khi phát hành frontend, smoke OTP và 1 dry-run restore staging, secrets và backup chính xác, có người nhận cảnh báo. |
| P6.4 | Lead | Chốt số liệu, kiểm tra credits/quyền tài nguyên, phát hành giới hạn trước, hoàn tất checklist rollback và lưu phiên bản trước hỗ trợ đọc save. |

**Qua phase khi** không có lỗi chặn hoặc mất dữ liệu. Đạt tiêu chí tải/khung và playtest. Xác nhận cả tuyến local lẫn cloud từ đường dẫn phát hành.

### Phase 7 · Sau phát hành · 1–2 ngày công

| Task | Chủ trì | Đầu ra và điều kiện xong |
| --- | --- | --- |
| P7.1 | Lead + backend | Xem log lỗi và latency trong 24–48 giờ, xử lý lỗi chặn chơi hoặc đồng bộ, kiểm tra TTL và chi phí. |
| P7.2 | QA + design | Đối chiếu feedback với giả thuyết về né/móc và nhịp trùm. Xếp backlog sau launch theo tác động và bằng chứng. |
| P7.3 | Frontend | Gắn release tag, lưu manifest, tài liệu QA, quy trình tạo khu mới, rollout và quay về bản tĩnh đã ổn định. |

## 7. Red-team kế hoạch

Rà soát đối kháng trên thiết kế giấy. Mỗi mục đã được đưa ngược vào thiết kế và có phép thử bắt buộc trước release. Những mục cần người chơi thật chưa có kết quả thực nghiệm.

| Mã | Cách plan dễ thất bại | Sửa trong thiết kế | Cách chứng minh |
| --- | --- | --- | --- |
| R1 | Móc tốn khí rồi đẩy người chơi vào đường cụt. | Đường bệ thay thế hoặc điểm hồi khí ngoài combat, chi phí chỉ khi bám hợp lệ, điểm đáp trong khung. | Vào mỗi khe ở 0 khí và trong cả hai mode, phải qua được. |
| R2 | Ép người chơi vào góc có nhiều đòn chồng, địch sót nằm ngoài màn. | Giới hạn cửa đòn, miễn đòn sau trúng, địch quay lại tầm nhìn, báo số còn lại. | Đứng ở bốn góc của hai sân cuối, chạy bài test và chơi tay. Không có chuỗi khóa điều khiển >400 ms từ một cú ngã. |
| R3 | Nhịp tối ưu chỉ là bấm một nút hoặc kéo trùm vào vòng lặp vô hạn. | Cơ hội đánh theo vị trí, vai trò địch khác nhau, tài nguyên hữu hạn, cấu hình giới hạn hồi chiêu và tăng dần đề bài. | Video hai cách qua mỗi trùm. Một cách không dùng quét, một cách dùng quét. Ghi thời gian và điểm mất máu. |
| R4 | Thua trùm bắt chơi lại nhiều phút. Tắt tab giữa cảnh chọn đồ làm mất nâng cấp. | Mốc trước trùm, retry ≤2 giây sau máy đã nạp; giao dịch checkpoint + lựa chọn, dev menu kiểm tra mốc. | Ép đóng trang trước/sau commit cửa nâng cấp, thử lại cả ba trùm ba lần. |
| R5 | Người dùng cảm ứng không thao tác kịp, và cảnh báo phụ thuộc màu hay nhạc. | Cụm nút nhiều ngón, hit target 44 px, tách độ khó, tín hiệu hình và chuyển động. | Chơi dọc/ngang, trái/phải, gọi notification để thử pointercancel, tắt tiếng và dùng chế độ giảm chuyển động. |
| R6 | Hai thiết bị lưu đè hoặc mạng mất ACK làm cộng hai lần. | Revision, transaction, lock kể cả ô chưa tạo, receipt đúng response cũ, màn giải xung đột và bản phụ cục bộ. | Cùng PUT revision; chỉ một thành công. Gửi lại cùng request trả nguyên body. Lần ghi lỗi không tăng revision. |
| R7 | Bản cũ đọc save mới, đăng nhập đổi tài khoản hoặc tải gói dở. | Version rõ, manifest có hash, preload theo khu, namespace tài khoản và nhánh phục hồi. | Mỗi tình huống phải hiện lỗi đúng và vẫn mở được local hợp lệ. |
| R8 | API lấy UID từ client, role client đọc bảng, lưu tồn lại sau khi xóa. | Auth-derived UID, endpoint DB hạn quyền, RLS, cascade xóa. | Hai UID, ba role; thử đọc/ghi, chạy xóa đồng thời và rà không có token/email trong log. |
| R9 | Hình và nhạc hoàn thành quá sớm, gameplay đổi buộc làm lại toàn bộ. | Chốt atlas của một cảnh thật ở P2 rồi mới sản xuất phần còn lại ở P3. | Một bản thử qua ngưỡng playtest, metadata animation tương thích hợp đồng dữ liệu. |
| R10 | Cloud outage hoặc rollout có migration chặn cả người chơi khách. | Local-first, tắt cloud độc lập, migration cộng dần, giữ khả năng đọc phiên bản đã phát hành. | API trả 503, bật/tắt cờ, chạy mất mạng và tải lại, restore staging theo runbook. |
| R11 | Một lần chơi xong là hết hứng hoặc thưởng phạt khiến người chơi cày địch. | Hai cải tiến thực sự thay đổi lối chơi. Luyện trùm mở theo tiến trình. Kết thúc theo mốc, không yêu cầu cày EXP. | Tỷ lệ chủ động chơi lại và phỏng vấn ngắn. Nếu hụt, chỉnh trùm và nhánh di chuyển trước khi thêm phần thưởng. |

## 8. Validation và bằng chứng bàn giao

| Tầng | Cases cần chạy khi triển khai |
| --- | --- |
| Luật mô phỏng | Hụt/trúng/cùng tick, nhập sớm/muộn, coyote, va chạm góc bệ, điểm neo hòa điểm, giá khí refund, combo ngắt, giới hạn concurrent attacks, địch ngoài camera, thoát phase chết địch và chết người chơi cùng tick. Chốt precedence là thua nếu HP An về 0 trong tick chốt, thắng sau khi An còn sống và trùm về 0. |
| Cấu trúc nội dung | Tất cả tuyến đạt được, đòn và nhịp đủ thời lượng, 9 checkpoint, stage IDs ổn định, chọn đúng nâng cấp, quyền asset, kích thước, atlas/manifest lệch hash, load lỗi/ thử lại. |
| Cloud 01–05 | Guest offline qua khu; lần đầu nhập guest; ghi tiếp theo revision đúng; ghi trùng trả kết quả cũ; UUID trùng mà payload khác bị bác. |
| Cloud 06–10 | Hai thiết bị ghi cùng revision; restart và request cũ; slot assist tách chuẩn; import gặp slot đã tồn tại; tài khoản B không đọc hay ghi slot A. |
| Cloud 11–15 | Timeout mất ACK; auth hết hạn và đổi UID; content cũ bị từ chối ghi; xóa account trong lúc sync; rollback frontend và khôi phục backup staging. |
| E2E chơi tay | Mở từ danh mục, tutorial, save ở mốc, thua và retry, hết mạng, học kỹ năng, luyện trùm, cả hai chế độ đến end, reset và trở lại danh mục. Chrome/Firefox desktop, Android Chrome, Safari iOS. Mỗi nền tảng thử chế độ local và ít nhất một lần đồng bộ. |
| Quyền và lỗi triển khai | Boundary RLS/roles, invalid payloads, revision rollback, TLS/CORS staging, xóa dữ liệu và feature flag cloud; thao tác QA diễn ra trên dữ liệu và tài khoản thử. |
| Phát hành | Lưu kết quả `npm ci` và `npm test`, schema staging, bản screenshot bốn kích cỡ, clip hoàn thành cả hai chế độ, playtest tally, asset credits, chỉ số khung/tải, rollback checklist và chủ sở hữu. |

### Kết quả kiểm tra bản kế hoạch

- Đối chiếu 11 tình huống red-team với luật, các phase và tiêu chí kiểm tra. Các điểm làm thay đổi thiết kế gồm lối thoát khi cạn khí, lưu trước trùm, hạn chế nhiều đòn chồng nhau và ngăn mất tiến độ khi hai thiết bị ghi cùng lúc.
- Áp DDL và thủ tục lưu lên PostgreSQL nhúng qua PGlite với namespace và role Auth mô phỏng. **16 kịch bản SQL đạt**, bao gồm khởi tạo, lặp request, đổi payload cùng khóa, tiến mốc, revision cũ, lùi mốc, phiên bản sai, rollback constraint, nhảy nhiều mốc offline, khóa nâng cấp, tách slot và UID, hoàn thành, restart, replace, quyền role, xóa cascade và chặn ghi sau xóa.
- `npm ci`, `npm test` và `git diff --check` đạt sau khi gỡ bản game cũ. Danh mục công khai còn 57 mục.
- Cần xác nhận riêng trên Supabase staging về xác thực từ đầu đến cuối, hai request song song trên hai kết nối thật và khi có lỗi mạng. Cần bản chơi và nhóm thử để xác nhận đồng thời các mục tiêu về cảm giác điều khiển, độ vui, thời lượng và hiệu năng.

Nguồn gameplay từ các lượt Easy và Hard đã quan sát. Nhật ký gốc được giữ trong workspace ngoài thư mục phát hành của Tobi. [Two Player Games](https://www.twoplayergames.org/game/yanloong-legend-3-double-swallow) · [GameVui](https://gamevui.vn/yllegend-hoc-vo-3-2/game)

Nguồn tích hợp và quy trình kiểm tra của Tobi. [README](../../README.md#games) · [AGENTS.md](../../AGENTS.md) · [Game UX audit](ux-audit-2026-12-08.md)

## Bản đã triển khai trong workspace

- Trang game và mục trong danh mục đã có. `npm run preview` phục vụ route `/games/tram-den-mua-nuoc.html`. Có ba khu, ba trùm, chín checkpoint, hai chế độ và luyện trùm từ những mốc đã mở. Bản chơi dùng tài nguyên gốc có 26 WebP, các tư thế của An, nhạc theo khu, hai lớp nhạc trùm và 23 hiệu ứng. Ba khung kết dùng tranh có chữ tách trong HTML.
- Lưu khách hoạt động qua IndexedDB. Khi đã tải một lần và cài được gói cache, có thể mở lại riêng trang game ngoại tuyến. Service worker có scope đúng route, không xử lý request tài khoản. Khi phát hành thay đổi danh mục tài nguyên cache, tăng phiên bản cache trong `games/tram-den-mua-nuoc-sw.js`.
- `npm test` có thêm bài kiểm tra riêng của game. Có 12 kịch bản gameplay/lưu thiết bị và 3 kịch bản hợp đồng Edge, gồm đủ tám tổ hợp chế độ/nâng cấp đi đến đoạn kết bằng chuỗi input mô phỏng. Đã thử thật trên Chromium ở khung rộng và khung hẹp, gồm nhảy/móc, giữ nút điều khiển, thua/thử lại, tạm dừng, tải lại và tiếp tục khi máy chủ preview tắt.
- Đồng bộ nhiều thiết bị có client, handler, migration và hướng dẫn Supabase. Bản workspace mặc định chạy local-first. Project Supabase staging, OTP thật, thử trên Safari iOS/Android thật và kết quả chơi thử với người mới vẫn cần xác nhận trước khi áp mốc nghiệm thu công khai. [Hướng dẫn Supabase](../../supabase/README.md)

### Chơi thử và cân chỉnh chế độ Chuẩn

- Đã chơi bằng bàn phím trên Chromium qua cả ba khu, chọn Cuộn dây nhẹ và Pin bền. Sau khi thử lại từ mốc trước trùm, hạ Đèn Lệch Dòng với 14 máu và thắp trạm cuối. Màn kết hiện “Đèn cuối đã sáng”.
- Móc và quét điện nhận lệnh bấm sớm tối đa 160 ms. Nếu thiếu khí, game báo chi phí. Neo trong tầm nhưng thiếu khí có vòng gạch chéo. Cảnh báo nước và gợi ý địch bọc giáp hoặc đánh xa xuất hiện tại chỗ gặp.
- HUD hiện trạng thái ra đòn và hồi sức của trùm, kèm dấu trên nhân vật lúc có thể phản công. Sau khi hạ trùm, game chỉ đường tới đèn. Đòn va đập pha ba của Đèn Lệch Dòng báo trước 900 ms thay cho 700 ms. Cửa sổ đệm nút né tăng từ 100 lên 160 ms.
- `npm test` đạt trên bản chỉnh. Cả 8 tổ hợp chế độ và nâng cấp đi đến màn kết trong mô phỏng. Lượt chơi tay này dùng bàn phím desktop.
