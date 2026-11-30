// Danh sách truyện của Tobirift.
//
// QUY TẮC DATA:
// - Truyện "Tại sao thật tệ khi đổi chồng" là truyện thật của chủ site —
//   không bịa thêm nội dung cho nó (xem data/README.md).
// - Truyện mới do AI (Codex) viết được thêm từ 30/11/2026 theo lệnh của
//   chủ site; mỗi truyện ghi rõ "Truyện do AI (Codex) viết." trong tomTat.

export const STORIES = [
  {
    id: 'doi-chong',
    tieuDe: 'Tại sao thật tệ khi đổi chồng',
    // Chưa có chương nào có nội dung thật nên trạng thái là "sap-co".
    trangThai: 'sap-co',
    // Chỉ đúng 2 câu thật: tên truyện + cảnh mở đầu đã cho.
    tomTat:
      'Tại sao thật tệ khi đổi chồng mở đầu bằng cảnh Hân ngồi trong phòng trọ ẩm thấp. ' +
      'Trên điện thoại, Hân thấy ảnh cưới của chồng cũ với bạn thân.',
    // Ngày tạo khung trang truyện, KHÔNG phải ngày đăng chương.
    capNhat: '2026-11-30',
    cacTap: ['tap-1'],
  },
  {
    id: 'chuyen-sinh-di-gioi',
    tieuDe: 'Kiếp Này Ta Dựng Lại Bình Minh',
    trangThai: 'dang-ra',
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
    tieuDe: 'Sân Trường Thiếu Một Nhịp Tim',
    trangThai: 'dang-ra',
    tomTat:
      'Truyện do AI (Codex) viết. Thể loại: Học đường, siêu năng lực (phong cách manga). ' +
      'Vũ Hoài An, học sinh lớp 10A3 trường Vọng Khê, thức tỉnh năng lực Lùi Nhịp khi cứu bạn khỏi tấm kính rơi, nhưng mỗi lần dùng năng lực cậu lại mất vĩnh viễn một ký ức. ' +
      'Cùng lớp phó Trần Khánh Linh và đội trưởng kỷ luật Đỗ Gia Bách, cậu lần theo dấu vết những học sinh biến mất khỏi ký ức của cả trường, dẫn tới chiếc trống cũ và Khoảng Trống dưới sân trường. ' +
      'Giáo viên vật lý Nguyễn Diệu Vân đang chuẩn bị đánh tiếng trống thứ mười ba trong lễ kỷ niệm thành lập trường. ' +
      'Khi cánh cửa mở ra, người bước ra lại mang khuôn mặt của chính Hoài An.',
    capNhat: '2026-11-30',
    cacTap: ['tap-1'],
  },
];

// Nhãn trạng thái hiển thị (không phải data bịa thêm).
export const TRANG_THAI_LABEL = {
  'sap-co': 'Sắp có chương',
  'dang-ra': 'Đang ra',
  'hoan-thanh': 'Hoàn thành',
};
