import { TRANG_THAI } from '../stories.js';

// Thể loại: Học đường, siêu năng lực (phong cách manga).
// Story bible + 5 chương Tập 1 ngày 2026-11-30.

export const STORY_INFO = {
  id: 'sieu-nang-hoc-duong',
  tieuDe: "Sân Trường Thiếu Một Nhịp Tim",
  trangThai: TRANG_THAI.DANG_RA,
  nhanVat: [
    { id: 'vu-hoai-an', ten: 'Vũ Hoài An', vaiTro: 'Nhân vật chính — học sinh lớp 10A3, năng lực Lùi Nhịp' },
    { id: 'tran-khanh-linh', ten: 'Trần Khánh Linh', vaiTro: 'Lớp phó 10A3, năng lực Lưu Âm' },
    { id: 'do-gia-bach', ten: 'Đỗ Gia Bách', vaiTro: 'Đội trưởng đội kỷ luật học sinh, năng lực Đóng Đinh' },
    { id: 'nguyen-dieu-van', ten: 'Nguyễn Diệu Vân', vaiTro: 'Giáo viên vật lý, người vận hành khu trường bị phong tỏa' },
  ],
  timeline: [
    { moc: 'Chín năm trước', suKien: 'Thí nghiệm cộng hưởng tại trường Vọng Khê thất bại, tạo ra Khoảng Trống; em gái Diệu Vân cùng nhiều người bị mắc kẹt, dãy nhà C bị đóng cửa' },
    { moc: 'Một năm trước', suKien: 'Gia Bách làm theo hướng dẫn của Diệu Vân trong một lần thử thiết bị; bạn cậu bị kéo vào Khoảng Trống, từ đó cậu bí mật canh giữ chiếc trống' },
    { moc: 'Ba tháng trước', suKien: 'Anh trai Khánh Linh phát hiện hồ sơ tai nạn rồi mất tích khi trực trường; Khánh Linh thức tỉnh và là người duy nhất trong gia đình còn nhớ anh' },
    { moc: 'Một ngày trước Tập 1', suKien: 'Một nữ sinh lớp 10A3 bị kéo vào Khoảng Trống; Hoài An chưa thức tỉnh nên quên cô, nhưng ảnh chụp chung vẫn nằm trong điện thoại' },
    { moc: 'Ngày thứ nhất', suKien: 'Hoài An thức tỉnh khi cứu Khánh Linh khỏi cửa kính đổ; hai người phát hiện chỗ ngồi không có chủ trong lớp' },
    { moc: 'Ngày thứ hai', suKien: 'Họ kiểm chứng năng lực, đối đầu Gia Bách và tìm được hồ sơ những người mất tích' },
    { moc: 'Ngày thứ ba', suKien: 'Diệu Vân lợi dụng lễ kỷ niệm thành lập trường để mở cửa trước toàn thể học sinh; cuộc đối đầu chính của Tập 1 diễn ra trong buổi chiều này' },
  ],
  quanHe: [
    'Hoài An — Khánh Linh: bạn cùng lớp, cùng lần theo dấu vết những người mất tích',
    'Hoài An — Gia Bách: từ đối đầu thành đồng minh bất đắc dĩ',
    'Khánh Linh — Anh trai: anh mất tích, cô là người duy nhất còn nhớ anh',
    'Gia Bách — Diệu Vân: từng tin tưởng bà, giờ đối đầu vì cách bà mở cửa Khoảng Trống',
    'Diệu Vân — Em gái: em gái bà mắc kẹt trong Khoảng Trống chín năm trước',
  ],
  tap1: {
    id: 'tap-1',
    tenTap: 'Tập 1',
    trangThai: TRANG_THAI.DANG_RA,
    cacChuong: [
      { id: 'chuong-1', soChuong: 1, tieuDe: "Chiếc bàn mà cả lớp không nhìn thấy" },
      { id: 'chuong-2', soChuong: 2, tieuDe: "Đừng thử thêm lần nữa" },
      { id: 'chuong-3', soChuong: 3, tieuDe: "Người canh cửa từng mở cửa" },
      { id: 'chuong-4', soChuong: 4, tieuDe: "Mười hai tiếng trống" },
      { id: 'chuong-5', soChuong: 5, tieuDe: "Người trở về không có nhịp tim" },
      { id: 'chuong-6', soChuong: 6, tieuDe: "Hai người dưới một mái hiên" },
      { id: 'chuong-7', soChuong: 7, tieuDe: "Điều mẹ chưa từng kể" },
      { id: 'chuong-8', soChuong: 8, tieuDe: "Tên ở mặt sau tấm ảnh" },
      { id: 'chuong-9', soChuong: 9, tieuDe: "Mười phút không có tiếng gọi" },
      { id: 'chuong-10', soChuong: 10, tieuDe: "Bản vẽ thiếu đường về" },
      { id: 'chuong-11', soChuong: 11, tieuDe: "Người giữ sổ điểm danh" },
      { id: 'chuong-12', soChuong: 12, tieuDe: "Một cái tên được gọi hai lần" },
      { id: 'chuong-13', soChuong: 13, tieuDe: "Vết nứt dưới nhà thể chất" },
      { id: 'chuong-14', soChuong: 14, tieuDe: "Lời khai của người mở cửa" },
      { id: 'chuong-15', soChuong: 15, tieuDe: "Không ai đứng làm vật đổi" },
      { id: 'chuong-16', soChuong: 16, tieuDe: "Bên kia vạch phấn" },
      { id: 'chuong-17', soChuong: 17, tieuDe: "Người chờ trong phòng trực" },
      { id: 'chuong-18', soChuong: 18, tieuDe: "Hai bàn tay cùng một vết mực" },
      { id: 'chuong-19', soChuong: 19, tieuDe: "Những người chưa được gọi tên" },
      { id: 'chuong-20', soChuong: 20, tieuDe: "Nhịp trống phải bỏ lại" },
      { id: 'chuong-21', soChuong: 21, tieuDe: "Một lối ra cho từng người" },
      { id: 'chuong-22', soChuong: 22, tieuDe: "Tên bạn trên băng đội trưởng" },
      { id: 'chuong-23', soChuong: 23, tieuDe: "Ba tiếng gõ rồi hai tiếng" },
      { id: 'chuong-24', soChuong: 24, tieuDe: "Chị không được chọn thay em" },
      { id: 'chuong-25', soChuong: 25, tieuDe: "Chiếc bàn trở về lớp cũ" },
    ],
  },
};
