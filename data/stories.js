// Data-policy SSOT: data/README.md.
// Stories: owner-authorized generated continuations; preserve registry/schema.

// Trạng thái truyện — chỉ định nghĩa ở đây; các mục dùng TRANG_THAI.*
// thay vì ghi lại chuỗi 'dang-ra' ở từng mục.
export const TRANG_THAI = {
  SAP_CO: 'sap-co',
  DANG_RA: 'dang-ra',
  HOAN_THANH: 'hoan-thanh',
};

// Đường dẫn bìa suy từ id truyện — chỉ hàm này biết quy ước thư mục bìa.
export function duongDanBia(id) {
  return `https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/${id}.webp`;
}

export const STORIES = [
{
  "id": "trieu-dinh-duoi-mai-cho",
  "highlightProperNames": true,
  "tieuDe": "Triều Đình Dưới Mái Chợ",
  "theLoai": "Lịch sử giả tưởng VN",
  "tomTat": "Ở Đại Nham, thợ cân Đỗ Nhạn thừa kế mái chợ với điều kiện ba anh em cùng giữ nó qua ba mùa thuế. Anh cả muốn dâng chợ cho triều đình để đổi lấy chức, em út muốn có vốn lập đoàn hàng. Cứ mỗi lần làm ăn có lãi, Nhạn lại phải trả thêm nếu muốn mua phần của hai người.",
  "releasedAt": "2026-12-07",
    bia: duongDanBia('trieu-dinh-duoi-mai-cho'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/trieu-dinh-duoi-mai-cho-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/trieu-dinh-duoi-mai-cho-512.webp', width: 512, height: 768 },
    ] },
    anhDauTrang: { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/trieu-dinh-duoi-mai-cho.webp', width: 1280, height: 460,
      alt: "Mái chợ Đại Nham, cân hàng và sổ thuế.", variants: [
        { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/trieu-dinh-duoi-mai-cho-640.webp', width: 640, height: 230 },
      ] },
  "capNhat": "2026-12-07",
  "trangThai": TRANG_THAI.DANG_RA,
  "cacTap": [
      "tap-1",
      "tap-2",
      "tap-3",
      "tap-4",
      "tap-5",
      "tap-6"
  ],
  "trangChiTiet": "truyen/trieu-dinh-duoi-mai-cho.html"
},
{
  "id": "benh-an-cua-nhung-nguoi-khoe-manh",
  "highlightProperNames": true,
  "tieuDe": "Bệnh Án Của Những Người Khỏe Mạnh",
  "theLoai": "Y thuật",
  "tomTat": "Kỹ thuật viên Bùi Tâm phát hiện những công nhân ít nghỉ ốm nhất huyện có cùng một dấu xét nghiệm. Khi manh mối dẫn về một bệnh đã biến khỏi danh mục, anh và người chị làm điều dưỡng ở cơ sở đối thủ phải tìm cách giữ kín bệnh án mà vẫn đưa người cần khám tới chỗ có người chăm sóc.",
  "releasedAt": "2026-12-07",
    bia: duongDanBia('benh-an-cua-nhung-nguoi-khoe-manh'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/benh-an-cua-nhung-nguoi-khoe-manh-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/benh-an-cua-nhung-nguoi-khoe-manh-512.webp', width: 512, height: 768 },
    ] },
    anhDauTrang: { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/benh-an-cua-nhung-nguoi-khoe-manh.webp', width: 1280, height: 460,
      alt: "Kỹ thuật viên và điều dưỡng đối chiếu kết quả xét nghiệm.", variants: [
        { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/benh-an-cua-nhung-nguoi-khoe-manh-640.webp', width: 640, height: 230 },
      ] },
  "capNhat": "2026-12-07",
  "trangThai": TRANG_THAI.HOAN_THANH,
  "cacTap": [
      "tap-1",
      "tap-2",
      "tap-3",
      "tap-4",
      "tap-5",
      "tap-6",
      "tap-7",
      "tap-8",
      "tap-9",
      "tap-10",
      "tap-11",
      "tap-12",
      "tap-13",
      "tap-14"
  ],
  "trangChiTiet": "truyen/benh-an-cua-nhung-nguoi-khoe-manh.html"
},
{
  "id": "buu-cuc-cua-ngay-mai-da-huy",
  "highlightProperNames": true,
  "tieuDe": "Bưu Cục Của Ngày Mai Đã Hủy",
  "theLoai": "Thời gian",
  "tomTat": "Bưu tá Phạm Vân mắc trong ngày đường núi bị lở: giao sai bức thư cuối, đồng hồ trở về sáng nhưng dụng cụ đã dùng không lành lại. Chỉ mang được ba câu ký ức qua mỗi lượt, cô phải tìm một tuyến giao và sơ tán khả thi, cùng người cha không nhớ vòng lặp mà vẫn tự chọn giúp hàng xóm.",
  "releasedAt": "2026-12-06",
    bia: duongDanBia('buu-cuc-cua-ngay-mai-da-huy'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/buu-cuc-cua-ngay-mai-da-huy-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/buu-cuc-cua-ngay-mai-da-huy-512.webp', width: 512, height: 768 },
    ] },
    anhDauTrang: { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/buu-cuc-cua-ngay-mai-da-huy.webp', width: 1280, height: 460,
      alt: "Bưu tá trên đường núi sạt lở lúc bình minh.", variants: [
        { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/buu-cuc-cua-ngay-mai-da-huy-640.webp', width: 640, height: 230 },
      ] },
  "capNhat": "2026-12-07",
  "trangThai": TRANG_THAI.HOAN_THANH,
  "cacTap": [
    "tap-1",
    "tap-2",
    "tap-3",
    "tap-4",
    "tap-5",
    "tap-6",
    "tap-7",
    "tap-8",
    "tap-9",
    "tap-10",
    "tap-11",
    "tap-12",
    "tap-13",
    "tap-14"
  ],
  "trangChiTiet": "truyen/buu-cuc-cua-ngay-mai-da-huy.html"
},
{
  "id": "bao-tang-nhung-vat-chua-tung-co",
  "highlightProperNames": true,
  "tieuDe": "Bảo Tàng Những Vật Chưa Từng Có",
  "theLoai": "Trinh thám",
  "tomTat": "Thợ phục chế Trần Dư nhận làm một bộ gốm tổng hợp, rồi phát hiện chủ bộ sưu tập định dùng vụ tráo để bẫy đội vận chuyển. Muốn lấy lại vật thật trước phiên đấu giá, anh phải đối cả dấu nung lẫn lời hứa của người thầy đang nhận phía bên kia hợp đồng.",
  "releasedAt": "2026-12-06",
    bia: duongDanBia('bao-tang-nhung-vat-chua-tung-co'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/bao-tang-nhung-vat-chua-tung-co-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/bao-tang-nhung-vat-chua-tung-co-512.webp', width: 512, height: 768 },
    ] },
    anhDauTrang: { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/bao-tang-nhung-vat-chua-tung-co.webp', width: 1280, height: 460,
      alt: "Thợ phục chế kiểm tra đồ gốm trong bảo tàng.", variants: [
        { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/bao-tang-nhung-vat-chua-tung-co-640.webp', width: 640, height: 230 },
      ] },
  "capNhat": "2026-12-06",
  "trangThai": TRANG_THAI.HOAN_THANH,
  "cacTap": [
    "tap-1",
    "tap-2",
    "tap-3",
    "tap-4",
    "tap-5",
    "tap-6",
    "tap-7",
    "tap-8",
    "tap-9",
    "tap-10",
    "tap-11",
    "tap-12",
    "tap-13",
    "tap-14"
  ],
  "trangChiTiet": "truyen/bao-tang-nhung-vat-chua-tung-co.html"
},
{
  "id": "lang-khong-duoc-goi-ten-nguoi-chet",
  "highlightProperNames": true,
  "tieuDe": "Làng Không Được Gọi Tên Người Chết",
  "theLoai": "Kinh dị dân gian VN",
  "tomTat": "Vũ Thêu về quê đọc gia phả, nhưng mỗi đêm gọi đúng tên người chết lại khiến một nhà mất tiếng. Giữa những đám giỗ đòi nợ ký ức, cô phải hỏi dì từng nuôi mình đã bảo vệ ai bằng việc giữ im lặng.",
  "releasedAt": "2026-12-05",
    bia: duongDanBia('lang-khong-duoc-goi-ten-nguoi-chet'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/lang-khong-duoc-goi-ten-nguoi-chet-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/lang-khong-duoc-goi-ten-nguoi-chet-512.webp', width: 512, height: 768 },
    ] },
    anhDauTrang: { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/lang-khong-duoc-goi-ten-nguoi-chet.webp', width: 1280, height: 460,
      alt: "Người phụ nữ ôm sổ trước bàn thờ tổ tiên trong làng về đêm.", variants: [
        { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/lang-khong-duoc-goi-ten-nguoi-chet-640.webp', width: 640, height: 230 },
      ] },
  "capNhat": "2026-12-06",
  "trangThai": TRANG_THAI.HOAN_THANH,
  "cacTap": [
    "tap-1",
    "tap-2",
    "tap-3",
    "tap-4",
    "tap-5",
    "tap-6",
    "tap-7",
    "tap-8",
    "tap-9",
    "tap-10",
    "tap-11",
    "tap-12",
    "tap-13",
    "tap-14"
  ],
  "trangChiTiet": "truyen/lang-khong-duoc-goi-ten-nguoi-chet.html"
},
{
  "id": "mua-mua-duoc-dau-gia",
  "highlightProperNames": true,
  "tieuDe": "Mùa Mưa Được Đấu Giá",
  "theLoai": "Khoa huyễn",
  "tomTat": "Hai liên minh cao nguyên đã bán quyền mưa cả mùa và tranh cùng một dải mây. Kỹ sư Hà Nghi dẫn đội yếu hơn giành từng cửa sổ gió, trong khi cha cô tự nhận cung ứng cho phía đối phương và cơn mưa cứu vườn biến thành lũ trên tuyến đồng minh.",
  "releasedAt": "2026-12-04T23:46:16+00:00",
    bia: duongDanBia('mua-mua-duoc-dau-gia'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/mua-mua-duoc-dau-gia-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/mua-mua-duoc-dau-gia-512.webp', width: 512, height: 768 },
    ] },
    anhDauTrang: { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/mua-mua-duoc-dau-gia.webp', width: 1280, height: 460,
      alt: "Đội kỹ sư quan sát hệ thống điều phối mưa trên cao nguyên.", variants: [
        { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/mua-mua-duoc-dau-gia-640.webp', width: 640, height: 230 },
      ] },
  "capNhat": "2026-12-05T23:25:41+00:00",
  "trangThai": TRANG_THAI.HOAN_THANH,
  "cacTap": [
    "tap-1",
    "tap-2",
    "tap-3",
    "tap-4",
    "tap-5",
    "tap-6",
    "tap-7",
    "tap-8",
    "tap-9",
    "tap-10",
    "tap-11",
    "tap-12",
    "tap-13",
    "tap-14"
  ],
  "trangChiTiet": "truyen/mua-mua-duoc-dau-gia.html"
},
{
  "id": "ga-cuoi-khong-co-trai-dat",
  "highlightProperNames": true,
  "tieuDe": "Ga Cuối Không Có Trái Đất",
  "theLoai": "Không gian",
  "tomTat": "Một thợ ghép toa hộ tống 800 người qua các ga vũ trụ đang tắt cổng. Tín hiệu Trái Đất mở ra một tuyến chưa thử, còn con gái nuôi chỉ đồng ý đi nếu anh hứa tìm nơi có thể sống lâu dài.",
  "releasedAt": "2026-12-04T10:03:15+00:00",
    bia: duongDanBia('ga-cuoi-khong-co-trai-dat'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/ga-cuoi-khong-co-trai-dat-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/ga-cuoi-khong-co-trai-dat-512.webp', width: 512, height: 768 },
    ] },
    anhDauTrang: { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/ga-cuoi-khong-co-trai-dat.webp', width: 1280, height: 460,
      alt: "Thợ ghép toa và con gái nuôi tại ga vũ trụ.", variants: [
        { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/ga-cuoi-khong-co-trai-dat-640.webp', width: 640, height: 230 },
      ] },
  "capNhat": "2026-12-05T06:21:09+07:00",
  "trangThai": TRANG_THAI.HOAN_THANH,
  "cacTap": [
    "tap-1",
    "tap-2",
    "tap-3",
    "tap-4",
    "tap-5",
    "tap-6",
    "tap-7",
    "tap-8",
    "tap-9",
    "tap-10",
    "tap-11",
    "tap-12",
    "tap-13",
    "tap-14"
  ],
  "trangChiTiet": "truyen/ga-cuoi-khong-co-trai-dat.html"
},
{
  "id": "ho-khau-cua-nguoi-chua-sinh",
    releasedAt: "2026-12-03T21:16:19+00:00",
    bia: duongDanBia('ho-khau-cua-nguoi-chua-sinh'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/ho-khau-cua-nguoi-chua-sinh-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/ho-khau-cua-nguoi-chua-sinh-512.webp', width: 512, height: 768 },
    ] },
    anhDauTrang: { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/ho-khau-cua-nguoi-chua-sinh.webp', width: 1280, height: 460,
      alt: "Nhân viên hộ tịch trước những hồ sơ kỳ lạ.", variants: [
        { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/ho-khau-cua-nguoi-chua-sinh-640.webp', width: 640, height: 230 },
      ] },
  "highlightProperNames": true,
  "tieuDe": "Hộ Khẩu Của Người Chưa Sinh",
  "theLoai": "Đô thị huyền huyễn",
  "tomTat": "Một nhân viên hộ tịch phát hiện thành phố cấp chỗ ở cho những đứa trẻ chưa được thụ thai, còn người đang sống dần mất quyền được nhận diện. Lê Miên cứu từng gia đình khỏi hồ sơ sai, trong khi em nuôi Túc tự tìm những người còn gọi tên mình.",
  "capNhat": "2026-12-04",
  "cacTap": [
    "tap-1",
    "tap-2",
    "tap-3",
    "tap-4",
    "tap-5",
    "tap-6",
    "tap-7",
    "tap-8",
    "tap-9",
    "tap-10",
    "tap-11",
    "tap-12",
    "tap-13",
    "tap-14"
  ],
  "trangChiTiet": "truyen/ho-khau-cua-nguoi-chua-sinh.html",
  "trangThai": TRANG_THAI.HOAN_THANH
},
{
  "id": "muoi-nam-giu-kiem-ben-song",
    releasedAt: "2026-12-03T04:17:02+00:00",
  "bia": duongDanBia('muoi-nam-giu-kiem-ben-song'),
  "biaMeta": { width: 1024, height: 1536, variants: [
    { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/muoi-nam-giu-kiem-ben-song-256.webp', width: 256, height: 384 },
    { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/muoi-nam-giu-kiem-ben-song-512.webp', width: 512, height: 768 },
  ] },
  "highlightProperNames": true,
  "tieuDe": "Mười Năm Giữ Kiếm Bên Sông",
  "theLoai": "Kiếm hiệp",
  "tomTat": "Ở Bến Vạc, người học việc Tạ Lưu nhận một thanh kiếm trả về cùng món nợ của mười bảy người. Từ những vụ việc bên sông, cậu lần theo dấu một thanh quốc kiếm thất lạc và học cái giá của việc đứng ra làm chứng.",
  "capNhat": "2026-12-03",
  "cacTap": [
    "tap-1",
    "tap-2",
    "tap-3",
    "tap-4",
    "tap-5",
    "tap-6",
    "tap-7",
    "tap-8",
    "tap-9",
    "tap-10",
    "tap-11",
    "tap-12",
    "tap-13",
    "tap-14"
  ],
  "trangChiTiet": "truyen/muoi-nam-giu-kiem-ben-song.html",
  anhDauTrang: {
    "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/muoi-nam-giu-kiem-ben-song.webp",
    "width": 1280,
    "height": 460,
    "alt": "Bến Vạc lúc sớm, nhà giữ kiếm Thu Thủy bên sông Lục.",
    "variants": [
      {
        "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/muoi-nam-giu-kiem-ben-song-640.webp",
        "width": 640,
        "height": 230
      }
    ]
  },
  "trangThai": TRANG_THAI.HOAN_THANH
},
  {
    id: 'doi-chong',
    releasedAt: "2026-11-30T09:59:02+00:00",
    bia: duongDanBia('doi-chong'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/doi-chong-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/doi-chong-512.webp', width: 512, height: 768 },
    ] },
    trangChiTiet: 'truyen/doi-chong.html',
    anhDauTrang: {
      "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/doi-chong.webp",
      "width": 1280,
      "height": 460,
      "alt": "Phòng trọ ẩm thấp trong đêm mưa, ảnh cưới trên màn hình điện thoại.",
      "variants": [
        {
          "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/doi-chong-640.webp",
          "width": 640,
          "height": 230
        }
      ]
    },
    tieuDe: 'Tại sao thật tệ khi đổi chồng',
    // Ý tưởng/cốt truyện gốc của chủ site
    // theo lệnh của chủ site (30/11/2026) — xem data/README.md mục 0.
    theLoai: 'Đời thường',
    trangThai: TRANG_THAI.HOAN_THANH,
    tomTat:
      'Ba tháng sau ly hôn, Hân ngồi trong phòng trọ ẩm thấp và thấy trên điện thoại ảnh cưới của chồng cũ Tuấn bên cạnh Mi, người bạn thân nhất của cô. ' +
      'Tập 1 kể cách Hân đối diện với sự giấu giếm của Mi và bắt đầu lại từ đầu.',
    // Ngày đăng các chương Tập 1.
    capNhat: '2026-12-02',
    cacTap: ['tap-1'],
  },
  {
    id: 'chuyen-sinh-di-gioi',
    releasedAt: "2026-11-30T12:44:36+00:00",
    bia: duongDanBia('chuyen-sinh-di-gioi'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/chuyen-sinh-di-gioi-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/chuyen-sinh-di-gioi-512.webp', width: 512, height: 768 },
    ] },
    trangChiTiet: 'truyen/chuyen-sinh-di-gioi.html',
    anhDauTrang: {
      "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/chuyen-sinh-di-gioi.webp",
      "width": 1280,
      "height": 460,
      "alt": "Làng gốm Bến Tro dưới nắng hạn, phù văn sáng trên gốm.",
      "variants": [
        {
          "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/chuyen-sinh-di-gioi-640.webp",
          "width": 640,
          "height": 230
        }
      ]
    },
    tieuDe: 'Kiếp Này Ta Dựng Lại Bình Minh',
    theLoai: 'Chuyển sinh',
    trangThai: TRANG_THAI.HOAN_THANH,
    tomTat:
      'An, kỹ sư thoát nước 28 tuổi, chết khi mở đường thoát cho người mắc kẹt trong đường hầm ngập nước rồi tái sinh thành con trai của Mai, thợ gốm góa chồng ở làng Bến Tro thuộc Vân Giới. ' +
      'Với ký ức kiếp trước và phù văn khắc trên gốm, cậu tìm cách cứu quê nhà khỏi hạn hán và mạng dẫn nước cổ đang tích áp.',
    capNhat: '2026-12-02',
    cacTap: ['tap-1'],
  },
  {
    id: 'sieu-nang-hoc-duong',
    releasedAt: "2026-11-30T12:44:36+00:00",
    bia: duongDanBia('sieu-nang-hoc-duong'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/sieu-nang-hoc-duong-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/sieu-nang-hoc-duong-512.webp', width: 512, height: 768 },
    ] },
    trangChiTiet: 'truyen/sieu-nang-hoc-duong.html',
    anhDauTrang: {
      "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/sieu-nang-hoc-duong.webp",
      "width": 1280,
      "height": 460,
      "alt": "Hành lang trường Vọng Khê, tấm kính rơi giữa giờ ra chơi.",
      "variants": [
        {
          "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/sieu-nang-hoc-duong-640.webp",
          "width": 640,
          "height": 230
        }
      ]
    },
    tieuDe: 'Sân Trường Thiếu Một Nhịp Tim',
    theLoai: 'Manga học đường',
    trangThai: TRANG_THAI.HOAN_THANH,
    tomTat:
      'Vũ Hoài An, học sinh lớp 10A3 trường Vọng Khê, thức tỉnh năng lực Lùi Nhịp khi cứu bạn khỏi tấm kính rơi, nhưng mỗi lần dùng năng lực cậu lại mất vĩnh viễn một ký ức. ' +
      'Cùng bạn bè, cậu lần theo dấu vết những học sinh biến mất khỏi ký ức của cả trường.',
    capNhat: '2026-12-02',
    cacTap: ['tap-1'],
  },
  {
    id: 'tien-hiep-huyen-huyen',
    releasedAt: "2026-11-30T12:44:36+00:00",
    bia: duongDanBia('tien-hiep-huyen-huyen'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/tien-hiep-huyen-huyen-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/tien-hiep-huyen-huyen-512.webp', width: 512, height: 768 },
    ] },
    trangChiTiet: 'truyen/tien-hiep-huyen-huyen.html',
    anhDauTrang: {
      "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/tien-hiep-huyen-huyen.webp",
      "width": 1280,
      "height": 460,
      "alt": "Mảnh chuông đồng vỡ phát sáng trên núi Thanh Huyền Tông.",
      "variants": [
        {
          "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/tien-hiep-huyen-huyen-640.webp",
          "width": 640,
          "height": 230
        }
      ]
    },
    tieuDe: 'Tàn Chung Vấn Đạo',
    theLoai: 'Tiên hiệp',
    trangThai: TRANG_THAI.HOAN_THANH,
    tomTat:
      'Lâm Hoài, tạp dịch bị coi là phế vật ở Thanh Huyền Tông, mang trong ngực mảnh chuông đồng của cha — vật duy nhất luyện được oán khí thành linh lực, nhưng mỗi lần dùng lại lấy đi một ký ức. ' +
      'Hắn lần theo dấu vết trận lũ đã xóa sổ quê nhà Bến Lau mười năm trước.',
    capNhat: '2026-12-02',
    cacTap: ['tap-1'],
  },
  {
    id: 'do-thi-hien-dai',
    releasedAt: "2026-11-30T12:44:36+00:00",
    bia: duongDanBia('do-thi-hien-dai'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/do-thi-hien-dai-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/do-thi-hien-dai-512.webp', width: 512, height: 768 },
    ] },
    trangChiTiet: 'truyen/do-thi-hien-dai.html',
    anhDauTrang: {
      "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/do-thi-hien-dai.webp",
      "width": 1280,
      "height": 460,
      "alt": "Thành phố về đêm, quán cà phê sáng đèn dưới tòa nhà văn phòng.",
      "variants": [
        {
          "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/do-thi-hien-dai-640.webp",
          "width": 640,
          "height": 230
        }
      ]
    },
    tieuDe: 'Thành Phố Còn Một Người Đợi',
    theLoai: 'Đô thị',
    trangThai: TRANG_THAI.HOAN_THANH,
    tomTat:
      'Mai Anh, nhân viên phụ trách khách hàng 26 tuổi ở TP.HCM, nhận dự án chiến dịch cho chuỗi cà phê với hy vọng được lên trưởng nhóm để phụ mẹ trả nợ sửa nhà. ' +
      'Làm việc cùng Minh Khang, cô phát hiện dự toán thiếu chi phí nhân sự và phải giữ vững số liệu thật trước áp lực từ cấp trên.',
    capNhat: '2026-12-02',
    cacTap: ['tap-1'],
  },
  {
    id: 'trinh-tham-bi-an',
    releasedAt: "2026-11-30T12:44:36+00:00",
    bia: duongDanBia('trinh-tham-bi-an'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/trinh-tham-bi-an-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/trinh-tham-bi-an-512.webp', width: 512, height: 768 },
    ] },
    trangChiTiet: 'truyen/trinh-tham-bi-an.html',
    anhDauTrang: {
      "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/trinh-tham-bi-an.webp",
      "width": 1280,
      "height": 460,
      "alt": "Chiếu nghỉ cầu thang trong đêm mưa, ánh đèn vàng hắt lên bậc thềm.",
      "variants": [
        {
          "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/trinh-tham-bi-an-640.webp",
          "width": 640,
          "height": 230
        }
      ]
    },
    tieuDe: "Khoản Chi Cho Người Chết",
    theLoai: 'Trinh thám',
    trangThai: TRANG_THAI.HOAN_THANH,
    tomTat:
      'Một kiểm toán viên nội bộ chết ở chiếu nghỉ cầu thang trong đêm mưa, ban đầu tưởng là tai nạn trượt ngã. ' +
      'Điều tra viên Lê Hoài An phát hiện vết thương trên đầu nạn nhân không thể do cầu thang gây ra, rồi lần theo dòng tiền sửa chữa khống để bóc trần bí mật trong tòa nhà.',
    capNhat: '2026-12-02',
    cacTap: ['tap-1'],
  },
  {
    id: 'nguoi-vay-trong-luong',
    releasedAt: "2026-12-01T11:05:44+07:00",
    bia: duongDanBia('nguoi-vay-trong-luong'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/nguoi-vay-trong-luong-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/nguoi-vay-trong-luong-512.webp', width: 512, height: 768 },
    ] },
    trangChiTiet: 'truyen/nguoi-vay-trong-luong.html',
    anhDauTrang: {
      "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/nguoi-vay-trong-luong.webp",
      "width": 1280,
      "height": 460,
      "alt": "Bãi Vành và cầu dây trên những tầng mây.",
      "variants": [
        {
          "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/nguoi-vay-trong-luong-640.webp",
          "width": 640,
          "height": 230
        }
      ]
    },
    tieuDe: "Người Vay Trọng Lượng",
    theLoai: "Chuyển sinh",
    trangThai: TRANG_THAI.HOAN_THANH,
    tomTat: "Tái sinh trong thân xác một thiếu niên trên quần đảo lơ lửng, Kha phát hiện mọi lần chuyển sức nặng đều để lại một món nợ. Khi hòn đảo quê nhà bị đem thế chấp, cậu phải học đọc những khế ước giữ cả bầu trời đứng yên.",
    capNhat: '2026-12-03',
    cacTap: ['tap-1', 'tap-2', 'tap-3', 'tap-4', 'tap-5', 'tap-6', 'tap-7', 'tap-8', 'tap-9', 'tap-10', 'tap-11', 'tap-12', 'tap-13', 'tap-14'],
  },
  {
    id: 'hoc-vien-muoi-den',
    releasedAt: "2026-12-01T11:13:19+07:00",
    bia: duongDanBia('hoc-vien-muoi-den'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/hoc-vien-muoi-den-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/hoc-vien-muoi-den-512.webp', width: 512, height: 768 },
    ] },
    trangChiTiet: 'truyen/hoc-vien-muoi-den.html',
    anhDauTrang: {
      "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/hoc-vien-muoi-den.webp",
      "width": 1280,
      "height": 460,
      "alt": "Cảng Cửa Mặn dưới ánh đèn học viện Hải Đăng.",
      "variants": [
        {
          "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/hoc-vien-muoi-den-640.webp",
          "width": 640,
          "height": 230
        }
      ]
    },
    tieuDe: "Học Viện Muối Đen",
    theLoai: "Phép thuật",
    trangThai: TRANG_THAI.HOAN_THANH,
    tomTat: "Lệ mang một túi muối nhiễm đen đến kỳ tuyển sinh ở học viện Hải Đăng. Những phép đo nhiệt tưởng như tầm thường dẫn cô tới bí mật dưới nền trường, nơi học phí và hơi ấm của cả thành phố đang bị đánh tráo.",
    capNhat: '2026-12-03',
    cacTap: ['tap-1', 'tap-2', 'tap-3', 'tap-4', 'tap-5', 'tap-6', 'tap-7', 'tap-8', 'tap-9', 'tap-10', 'tap-11', 'tap-12', 'tap-13', 'tap-14'],
  },
  {
    id: 'doi-tuan-hanh-so-khong',
    releasedAt: "2026-12-01T11:21:43+07:00",
    bia: duongDanBia('doi-tuan-hanh-so-khong'),
    biaMeta: { width: 1024, height: 1536, variants: [
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/doi-tuan-hanh-so-khong-256.webp', width: 256, height: 384 },
      { path: 'https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/doi-tuan-hanh-so-khong-512.webp', width: 512, height: 768 },
    ] },
    trangChiTiet: 'truyen/doi-tuan-hanh-so-khong.html',
    anhDauTrang: {
      "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/doi-tuan-hanh-so-khong.webp",
      "width": 1280,
      "height": 460,
      "alt": "Con đường đá dẫn qua trạm đèo và sân tập.",
      "variants": [
        {
          "path": "https://tobirift-assets.m-y-m-t.workers.dev/assets/images/headers/doi-tuan-hanh-so-khong-640.webp",
          "width": 640,
          "height": 230
        }
      ]
    },
    tieuDe: "Đội Tuần Hành Số Không",
    theLoai: "Hành động",
    trangThai: TRANG_THAI.HOAN_THANH,
    tomTat: "Bị gạch tên khỏi kỳ tuyển đội, Dực ghép đội với một người chạy không nghe được còi và một võ sinh sợ ra đòn. Họ bước vào giải xếp hạng để giành quyền hộ tống dân qua những con đường đầy thú giáp.",
    capNhat: '2026-12-03',
    cacTap: ['tap-1', 'tap-2', 'tap-3', 'tap-4', 'tap-5', 'tap-6', 'tap-7', 'tap-8', 'tap-9', 'tap-10', 'tap-11', 'tap-12', 'tap-13', 'tap-14'],
  },
];

// Nhãn trạng thái hiển thị (không phải data bịa thêm).
export const TRANG_THAI_LABEL = {
  [TRANG_THAI.SAP_CO]: 'Sắp có chương',
  [TRANG_THAI.DANG_RA]: 'Đang ra',
  [TRANG_THAI.HOAN_THANH]: 'Hoàn thành',
};
