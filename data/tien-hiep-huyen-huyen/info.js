import { TRANG_THAI } from "../stories.js";

// Thông tin truyện "Tàn Chung Vấn Đạo" (slug: tien-hiep-huyen-huyen).
//
// Theo story bible đã định sẵn.
// Thể loại: Huyền huyễn, tiên hiệp. Tập 1 đang tiếp tục.

export const STORY_INFO = {
  id: 'tien-hiep-huyen-huyen',
  tieuDe: 'Tàn Chung Vấn Đạo',
  trangThai: TRANG_THAI.DANG_RA,
  nhanVat: [
    { id: 'lam-hoai', ten: 'Lâm Hoài', vaiTro: 'Nhân vật chính — tạp dịch Thanh Huyền Tông, mang mảnh chuông đồng của cha' },
    { id: 'lam-an', ten: 'Lâm An', vaiTro: 'Em trai Lâm Hoài, mất tích trong trận lũ Bến Lau' },
    { id: 'do-thanh-van', ten: 'Đỗ Thanh Vân', vaiTro: 'Sư tỷ ngoại môn phụ trách cấp thuốc cho tạp dịch' },
    { id: 'trinh-kieu', ten: 'Trịnh Kiêu', vaiTro: 'Đệ tử ngoại môn, đối thủ của Lâm Hoài' },
    { id: 'pham-vo-tran', ten: 'Phạm Vô Trần', vaiTro: 'Trưởng lão trông coi chuông và giếng cổ' },
    {"id": "tu-nghiem", "ten": "Từ Nghiêm", "vaiTro": "Người giám sát khảo hạch, giữ chứng cứ và tổ chức cứu người"},
    {"id": "ngo-than", "ten": "Ngô Thận", "vaiTro": "Người coi văn thư ngoại môn, phục hồi sổ kho cháy và đối chiếu tên người"},
    {"id": "tong-giu-can", "ten": "Bà Tống", "vaiTro": "Người giữ cân trong kho thuốc, nhân chứng về quả cân sai và các trang sổ bị xé"},
    {"id": "ha-lao", "ten": "Hà lão", "vaiTro": "Người coi trạm đông, hạ nước và kê xuống đường tiếp tế"},
  ],
  timeline: [
    { moc: 'Mười năm trước Tập 1', suKien: 'Làng Bến Lau bị một trận lũ trái mùa xóa sổ; cha Lâm Hoài đặt mảnh chuông đồng vào ngực con trước khi mất tích cùng em trai Lâm An' },
    { moc: 'Hai năm trước Tập 1', suKien: 'Lâm Hoài vào Thanh Huyền Tông làm tạp dịch, bí mật tìm dấu ấn tông môn từng thấy trên thuyền trong đêm lũ' },
    { moc: 'Ngày thứ nhất đến ngày thứ ba Tập 1', suKien: 'Bị vu lấy thuốc, Lâm Hoài phải vét giếng cổ; mảnh chuông thức tỉnh, đưa hắn từ Cảm Khí bước vào Dẫn Khí' },
    { moc: 'Ngày thứ tư đến đêm thứ năm Tập 1', suKien: 'Lâm Hoài dự khảo hạch nhờ Phạm Vô Trần bảo chứng; linh triều đến sớm, phong ấn dưới giếng nứt vỡ' },
    { moc: 'Ngày thứ sáu Tập 1', suKien: 'Cứu người khỏi kho cháy, phục hồi sổ tiếp tế, mở khe xả cửa đông; người sau vách tự xưng Lâm An và được xác nhận có mạch, chưa nhìn thấy mặt' },
    { moc: 'Ngày thứ bảy Tập 1', suKien: 'Gặp Lâm An trưởng thành, đối lời chứng với giấy cũ và ngách mộ của cha; trình hồ sơ trước đại điện; chuyển áp bảo dưỡng và đưa An khỏi buồng ba, chưa tháo mạng tên khỏi chuông' },
  ],
  quanHe: [
    'Lâm Hoài — Lâm An: anh em ruột, Lâm An mất tích trong trận lũ Bến Lau',
    'Lâm Hoài — Đỗ Thanh Vân: đồng minh điều tra, nàng giúp hắn che giấu bí mật mảnh chuông',
    'Lâm Hoài — Trịnh Kiêu: đối thủ trong tông môn, Trịnh Kiêu nghi hắn tu tà pháp',
    'Lâm Hoài — Phạm Vô Trần: trưởng lão bảo chứng cho hắn dự khảo hạch, âm thầm thử thách hắn',
  ],
  tap1: {
    id: 'tap-1',
    tenTap: 'Tập 1',
    trangThai: TRANG_THAI.DANG_RA,
    cacChuong: [
      { id: 'chuong-1', soChuong: 1, tieuDe: "Kẻ Gánh Nước Không Có Linh Mạch" },
      { id: 'chuong-2', soChuong: 2, tieuDe: "Giá Của Một Tiếng Chuông" },
      { id: 'chuong-3', soChuong: 3, tieuDe: "Người Bảo Chứng" },
      { id: 'chuong-4', soChuong: 4, tieuDe: "Oán Khí Trên Đài Khảo Hạch" },
      { id: 'chuong-5', soChuong: 5, tieuDe: "Dưới Giếng Là Quê Nhà" },
      { id: 'chuong-6', soChuong: 6, tieuDe: "Dấu Chân Không Mang Nước" },
      { id: 'chuong-7', soChuong: 7, tieuDe: "Một Tên Hai Bóng" },
      { id: 'chuong-8', soChuong: 8, tieuDe: "Đường Dây Qua Mái Làng" },
      { id: 'chuong-9', soChuong: 9, tieuDe: "Người Ở Lại Giữ Đèn" },
      { id: 'chuong-10', soChuong: 10, tieuDe: "Lời Khai Trên Mặt Đá" },
      { id: 'chuong-11', soChuong: 11, tieuDe: "Sáu Cân Thuốc Thiếu" },
      { id: 'chuong-12', soChuong: 12, tieuDe: "Chữ Viết Dưới Lớp Tro" },
      { id: 'chuong-13', soChuong: 13, tieuDe: "Cửa Thoát Phía Đông" },
      { id: 'chuong-14', soChuong: 14, tieuDe: "Người Gõ Từ Bên Kia" },
      { id: 'chuong-15', soChuong: 15, tieuDe: "Sổ Tên Người Sống" },
      { id: 'chuong-16', soChuong: 16, tieuDe: "Lâm An Đã Lớn" },
      { id: 'chuong-17', soChuong: 17, tieuDe: "Mười Năm Sau Cửa" },
      { id: 'chuong-18', soChuong: 18, tieuDe: "Cha Ở Lại Dòng Nước" },
      { id: 'chuong-19', soChuong: 19, tieuDe: "Bằng Chứng Trước Đại Điện" },
      { id: 'chuong-20', soChuong: 20, tieuDe: "Một Đường Thoát Cho Người Sống" },
      { id: 'chuong-21', soChuong: 21, tieuDe: "Người Giữ Sổ Ra Làm Chứng" },
      { id: 'chuong-22', soChuong: 22, tieuDe: "Lệnh Đóng Cửa" },
      { id: 'chuong-23', soChuong: 23, tieuDe: "Ấn Của Hội Đồng" },
      { id: 'chuong-24', soChuong: 24, tieuDe: "Đêm Sơ Tán" },
      { id: 'chuong-25', soChuong: 25, tieuDe: "Linh Triều Trở Lại" },
    ],
  },
};
