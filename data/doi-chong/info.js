// Thông tin thật duy nhất về truyện "Tại sao thật tệ khi đổi chồng".
//
// Nguồn: dự án drama thật của chủ site. Chỉ có:
// - Tên truyện, danh sách nhân vật (Hân, Tuấn, Mi, Hùng, Người kể).
// - Cảnh mở đầu Tập 1: Hân ngồi trong phòng trọ ẩm thấp, thấy trên điện thoại
//   ảnh cưới của chồng cũ với bạn thân.
// Mọi thứ khác (nội dung chương, vai trò của Hùng, tóm tắt dài...) đang trống
// và chờ chủ site điền. Xem data/README.md.

export const STORY_INFO = {
  id: 'doi-chong',
  tieuDe: 'Tại sao thật tệ khi đổi chồng',
  trangThai: 'sap-co',
  nhanVat: [
    {
      id: 'han',
      ten: 'Hân',
      vaiTro: 'Nhân vật chính — vợ cũ, người ở trong phòng trọ (theo cảnh mở đầu)',
    },
    { id: 'tuan', ten: 'Tuấn', vaiTro: 'Chồng cũ của Hân' },
    { id: 'mi', ten: 'Mi', vaiTro: 'Bạn thân của Hân' },
    { id: 'hung', ten: 'Hùng', vaiTro: 'Chưa xác định — chủ site điền' },
    { id: 'nguoi-ke', ten: 'Người kể', vaiTro: 'Giọng kể của truyện' },
  ],
  timeline: [
    {
      moc: 'Trước Tập 1',
      suKien: 'Hân và Tuấn đã ly hôn (Tuấn là chồng cũ của Hân)',
    },
    {
      moc: 'Tập 1 mở đầu',
      suKien:
        'Hân ngồi trong phòng trọ ẩm thấp, thấy trên điện thoại ảnh cưới của Tuấn với Mi (bạn thân của Hân)',
    },
  ],
  quanHe: [
    'Hân — Tuấn: đã ly hôn',
    'Hân — Mi: bạn thân',
    'Tuấn — Mi: xuất hiện cùng trong ảnh cưới',
  ],
  tap1: {
    id: 'tap-1',
    tenTap: 'Tập 1',
    trangThai: 'sap-co',
    // Chưa có chương nào có nội dung thật.
    cacChuong: [],
  },
};
