// Danh sách truyện của Tobirift.
//
// QUY TẮC DATA:
// - Truyện "Tại sao thật tệ khi đổi chồng" là truyện thật của chủ site —
//   không bịa thêm nội dung cho nó (xem data/README.md).
// - Truyện mới do AI (Codex) viết được thêm từ 30/11/2026 theo lệnh của
//   chủ site; mỗi truyện ghi rõ "Truyện do AI (Codex) viết." trong tomTat.

// Trạng thái truyện — chỉ định nghĩa ở đây; các mục dùng TRANG_THAI.*
// thay vì ghi lại chuỗi 'dang-ra' ở từng mục.
export const TRANG_THAI = {
  SAP_CO: 'sap-co',
  DANG_RA: 'dang-ra',
  HOAN_THANH: 'hoan-thanh',
};

// Đường dẫn bìa suy từ id truyện — chỉ hàm này biết quy ước thư mục bìa.
export function duongDanBia(id) {
  return `assets/images/covers/${id}.webp`;
}

export const STORIES = [
  {
    id: 'doi-chong',
    bia: duongDanBia('doi-chong'),
    tieuDe: 'Tại sao thật tệ khi đổi chồng',
    // Ý tưởng/cốt truyện gốc của chủ site; các chương Tập 1 do AI viết tiếp
    // theo lệnh của chủ site (30/11/2026) — xem data/README.md mục 0.
    trangThai: TRANG_THAI.DANG_RA,
    tomTat:
      'Ý tưởng và cốt truyện gốc của chủ site (dự án phim ngắn thật). Các chương Tập 1 do AI (Codex) viết tiếp. ' +
      'Ba tháng sau ly hôn, Hân ngồi trong phòng trọ ẩm thấp và thấy trên điện thoại ảnh cưới của Tuấn, chồng cũ của cô, bên cạnh Mi, người bạn thân nhất của cô. ' +
      'Trong năm chương của Tập 1, Hân đối diện với sự giấu giếm của Mi, đặt giới hạn với Tuấn, rồi nhờ đồng nghiệp cũ Hùng giới thiệu một việc biên tập ngắn hạn mà từng bước tự đứng vững bằng chính sức mình. ' +
      'Một câu chuyện đời thường về tổn thương, tình bạn rạn nứt và cách một người phụ nữ bắt đầu lại từ khoản tiền công đầu tiên. ' +
      'Liệu lời nhắn cuối cùng của Mi có khiến Hân nhìn lại những năm tháng cô đơn trong cuộc hôn nhân đã qua?',
    // Ngày đăng các chương Tập 1 (AI viết tiếp).
    capNhat: '2026-11-30',
    cacTap: ['tap-1'],
  },
  {
    id: 'chuyen-sinh-di-gioi',
    bia: duongDanBia('chuyen-sinh-di-gioi'),
    tieuDe: 'Kiếp Này Ta Dựng Lại Bình Minh',
    trangThai: TRANG_THAI.DANG_RA,
    tomTat:
      'Truyện do AI (Codex) viết. Thể loại: Chuyển sinh. ' +
      'An, kỹ sư thoát nước 28 tuổi, chết khi mở đường thoát cho người mắc kẹt trong đường hầm ngập nước rồi tái sinh thành con trai của Mai, thợ gốm góa chồng ở làng Bến Tro thuộc Vân Giới. ' +
      'Với ký ức kiếp trước và phù văn khắc trên gốm, cậu tìm cách cứu quê nhà khỏi hạn hán và mạng dẫn nước cổ đang tích áp, đối mặt với bí mật của người giữ giếng Quế và cái giá của mỗi lần thử nghiệm. ' +
      'Giữa những mảnh phù văn trôi ra từ đường dẫn cổ, An tìm thấy một tấm thẻ nhựa in đúng tên công ty mình từng làm ở kiếp trước.',
    capNhat: '2026-11-30',
    cacTap: ['tap-1'],
  },
  {
    id: 'sieu-nang-hoc-duong',
    bia: duongDanBia('sieu-nang-hoc-duong'),
    tieuDe: 'Sân Trường Thiếu Một Nhịp Tim',
    trangThai: TRANG_THAI.DANG_RA,
    tomTat:
      'Truyện do AI (Codex) viết. Thể loại: Học đường, siêu năng lực (phong cách manga). ' +
      'Vũ Hoài An, học sinh lớp 10A3 trường Vọng Khê, thức tỉnh năng lực Lùi Nhịp khi cứu bạn khỏi tấm kính rơi, nhưng mỗi lần dùng năng lực cậu lại mất vĩnh viễn một ký ức. ' +
      'Cùng lớp phó Trần Khánh Linh và đội trưởng kỷ luật Đỗ Gia Bách, cậu lần theo dấu vết những học sinh biến mất khỏi ký ức của cả trường, dẫn tới chiếc trống cũ và Khoảng Trống dưới sân trường. ' +
      'Giáo viên vật lý Nguyễn Diệu Vân đang chuẩn bị đánh tiếng trống thứ mười ba trong lễ kỷ niệm thành lập trường. ' +
      'Khi cánh cửa mở ra, người bước ra lại mang khuôn mặt của chính Hoài An.',
    capNhat: '2026-11-30',
    cacTap: ['tap-1'],
  },
  {
    id: 'tien-hiep-huyen-huyen',
    bia: duongDanBia('tien-hiep-huyen-huyen'),
    tieuDe: 'Tàn Chung Vấn Đạo',
    trangThai: TRANG_THAI.DANG_RA,
    tomTat:
      'Truyện do AI (Codex) viết. Thể loại: Huyền huyễn, tiên hiệp. ' +
      'Lâm Hoài, tạp dịch bị coi là phế vật ở Thanh Huyền Tông, mang trong ngực mảnh chuông đồng của cha — vật duy nhất luyện được oán khí thành linh lực, nhưng mỗi lần dùng lại lấy đi một ký ức. ' +
      'Từ giếng cổ cấm địa đến đài khảo hạch, hắn lần theo dấu vết trận lũ đã xóa sổ quê nhà Bến Lau mười năm trước, càng tiến gần sự thật càng phải trả giá bằng chính những gì mình muốn giữ nhất. ' +
      'Dưới giếng cổ, người em trai tưởng đã chết vẫn mang hình hài đứa trẻ năm xưa — và gọi hắn là vật tế cuối cùng.',
    capNhat: '2026-11-30',
    cacTap: ['tap-1'],
  },
  {
    id: 'do-thi-hien-dai',
    bia: duongDanBia('do-thi-hien-dai'),
    tieuDe: 'Thành Phố Còn Một Người Đợi',
    trangThai: TRANG_THAI.DANG_RA,
    tomTat:
      'Truyện do AI (Codex) viết. Thể loại: Đô thị hiện đại, tình cảm. ' +
      'Mai Anh, nhân viên phụ trách khách hàng 26 tuổi ở TP.HCM, nhận dự án chiến dịch cho chuỗi cà phê với hy vọng được lên trưởng nhóm để phụ mẹ trả nợ sửa nhà. ' +
      'Làm việc cùng Minh Khang, người phụ trách vận hành điềm đạm và kỹ tính, cô phát hiện dự toán thiếu chi phí nhân sự và phải giữ vững số liệu thật trước áp lực từ cấp trên. ' +
      'Giữa những buổi tăng ca, bữa tối muộn và đợt chạy thử đầy rủi ro, tình cảm của hai người lớn dần cùng sự nghiệp. ' +
      'Tối thứ bảy này, liệu cô có dám gặp anh mà không mang theo laptop?',
    capNhat: '2026-11-30',
    cacTap: ['tap-1'],
  },
  {
    id: 'trinh-tham-bi-an',
    bia: duongDanBia('trinh-tham-bi-an'),
    tieuDe: "Khoản Chi Cho Người Chết",
    trangThai: TRANG_THAI.DANG_RA,
    tomTat:
      'Truyện do AI (Codex) viết. Thể loại: Trinh thám, bí ẩn. ' +
      'Một kiểm toán viên nội bộ chết ở chiếu nghỉ cầu thang trong đêm mưa, ban đầu tưởng là tai nạn trượt ngã. ' +
      'Điều tra viên Lê Hoài An phát hiện vết thương trên đầu nạn nhân không thể do cầu thang gây ra, rồi lần theo nhật ký cửa kho, dòng tiền sửa chữa khống và một vật chặn sách dính máu để bóc trần bí mật trong tòa nhà. ' +
      'Ai đã giết Nguyễn Thanh Mai, và vì sao bộ chứng từ cô định nộp lại biến mất cùng chiếc túi của cô?',
    capNhat: '2026-11-30',
    cacTap: ['tap-1'],
  },
];

// Nhãn trạng thái hiển thị (không phải data bịa thêm).
export const TRANG_THAI_LABEL = {
  [TRANG_THAI.SAP_CO]: 'Sắp có chương',
  [TRANG_THAI.DANG_RA]: 'Đang ra',
  [TRANG_THAI.HOAN_THANH]: 'Hoàn thành',
};
