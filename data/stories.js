// Danh sách truyện của Tobirift.
//
// QUY TẮC DATA THẬT: chỉ ghi truyện đã có thật từ dự án của chủ site.
// Không tạo truyện mẫu, không bịa thêm truyện nào khác.
// Xem chi tiết trong data/README.md.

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
];

// Nhãn trạng thái hiển thị (không phải data bịa thêm).
export const TRANG_THAI_LABEL = {
  'sap-co': 'Sắp có chương',
  'dang-ra': 'Đang ra',
  'hoan-thanh': 'Hoàn thành',
};
