import { TRANG_THAI } from "../stories.js";
export const STORY_INFO = {
  id: 'do-thi-hien-dai',
  tieuDe: 'Thành Phố Còn Một Người Đợi',
  trangThai: TRANG_THAI.DANG_RA,
  nhanVat: [
    { id: 'mai-anh', ten: 'Mai Anh', vaiTro: 'Nhân viên phụ trách khách hàng tại công ty truyền thông' },
    { id: 'minh-khang', ten: 'Minh Khang', vaiTro: 'Phụ trách vận hành chuỗi cà phê' },
    { id: 'thao-vy', ten: 'Thảo Vy', vaiTro: 'Bạn cùng phòng của Mai Anh, kế toán công ty phân phối' },
    { id: 'quang-huy', ten: 'Quang Huy', vaiTro: 'Trưởng bộ phận khách hàng, quản lý trực tiếp của Mai Anh' },
  ],
  timeline: [
    { moc: 'Sáu tháng trước Tập 1', suKien: 'Mai Anh được giao thử việc ở vị trí phụ trách khách hàng chính, nhưng mức tăng lương vẫn chưa được chốt.' },
    { moc: 'Một tháng trước Tập 1', suKien: 'Minh Khang nhận nhiệm vụ cải thiện doanh thu cửa hàng mới trước kỳ đánh giá quý.' },
    { moc: 'Tuần đầu Tập 1', suKien: 'Công ty Mai Anh nhận triển khai chiến dịch cho chuỗi cà phê; cô và Khang trở thành đầu mối làm việc.' },
    { moc: 'Tuần thứ hai Tập 1', suKien: 'Khảo sát thực tế cho thấy ưu đãi dự kiến vượt khả năng phục vụ của cửa hàng vào giờ cao điểm.' },
    { moc: 'Tuần thứ ba Tập 1', suKien: 'Hai bên thử phương án điều chỉnh trong một cuối tuần rồi họp đánh giá để quyết định triển khai tiếp.' },
  ],
  quanHe: [
    'Mai Anh — Minh Khang: đối tác triển khai chiến dịch, tình cảm nảy sinh qua công việc',
    'Mai Anh — Thảo Vy: bạn cùng phòng ở Phú Nhuận, thân thiết và thẳng thắn với nhau',
    'Mai Anh — Quang Huy: nhân viên và quản lý trực tiếp trong bộ phận khách hàng',
    'Minh Khang — Quang Huy: hai đầu mối của chuỗi cà phê và công ty truyền thông trong cùng chiến dịch',
  ],
  mucTieuChuong: 30,
  tap1: {
    id: 'tap-1',
    tenTap: 'Tập 1',
    trangThai: TRANG_THAI.DANG_RA,
    cacChuong: [
      { id: 'chuong-1', soChuong: 1, tieuDe: 'Ly Cà Phê Chưa Kịp Uống' },
      { id: 'chuong-2', soChuong: 2, tieuDe: 'Những Con Số Sau Quầy' },
      { id: 'chuong-3', soChuong: 3, tieuDe: 'Bữa Tối Lúc Chín Giờ' },
      { id: 'chuong-4', soChuong: 4, tieuDe: 'Một Lần Nói Rõ' },
      { id: 'chuong-5', soChuong: 5, tieuDe: 'Tan Ca Vẫn Còn Mưa' },
      { id: 'chuong-6', soChuong: 6, tieuDe: "Một Cuộc Hẹn Có Giờ Kết Thúc" },
      { id: 'chuong-7', soChuong: 7, tieuDe: "Tờ Giấy Chiều Thứ Năm" },
      { id: 'chuong-8', soChuong: 8, tieuDe: "Bàn Ăn Không Có Máy Tính" },
      { id: 'chuong-9', soChuong: 9, tieuDe: "Ca Làm Ở Một Nơi Khác" },
      { id: 'chuong-10', soChuong: 10, tieuDe: "Dòng Cuối Của Báo Cáo" },
    ],
  },
};
