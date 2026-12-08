import { initClueQuiz } from '../features/quiz/clue-quiz.js?v=b0816b6b02f6';

const animals = [
  { name: 'Voi', art: 'voi', clues: ['Có vòi dài.', 'Tai to như chiếc quạt.', 'Dùng vòi để hút nước rồi đưa lên miệng.'] },
  { name: 'Hươu cao cổ', art: 'huou-cao-co', clues: ['Có cổ rất dài.', 'Thân có nhiều đốm nâu.', 'Thường ăn lá ở những cành cây cao.'] },
  { name: 'Ngựa vằn', art: 'ngua-van', clues: ['Lông có sọc đen trắng.', 'Có bờm ngắn và bốn móng guốc.', 'Thường sống thành đàn trên đồng cỏ châu Phi.'] },
  { name: 'Gấu trúc', art: 'gau-truc', clues: ['Có hai mảng lông đen quanh mắt.', 'Món ăn chính là tre trúc.', 'Sống trong rừng núi ở Trung Quốc.'] },
  { name: 'Chim cánh cụt', art: 'chim-canh-cut', clues: ['Có cánh nhưng không bay được.', 'Nhiều loài có bụng trắng và lưng đen.', 'Dùng cánh như mái chèo khi bơi.'] },
  { name: 'Bạch tuộc', art: 'bach-tuoc', clues: ['Có tám tay.', 'Các tay có nhiều giác hút.', 'Có thể phun mực để trốn kẻ săn mồi.'] },
  { name: 'Cá heo', art: 'ca-heo', clues: ['Sống dưới nước nhưng thở bằng phổi.', 'Dùng tiếng lách cách để dò đường.', 'Thường nhảy lên khỏi mặt nước khi bơi theo đàn.'] },
  { name: 'Cá sấu', art: 'ca-sau', clues: ['Có mõm dài với nhiều răng nhọn.', 'Mắt và lỗ mũi nằm gần đỉnh đầu.', 'Có thể nằm phục gần như chìm hẳn dưới nước.'] },
  { name: 'Rùa', art: 'rua', clues: ['Mang một chiếc mai cứng trên lưng.', 'Nhiều loài có thể rụt đầu vào mai.', 'Con cái đẻ trứng trên cạn.'] },
  { name: 'Ếch', art: 'ech', clues: ['Con non thường được gọi là nòng nọc.', 'Có hai chân sau dài để bật nhảy.', 'Nhiều loài đực kêu ộp ộp để gọi bạn tình.'] },
  { name: 'Dơi', art: 'doi', clues: ['Là động vật có vú biết bay.', 'Đôi cánh có màng da.', 'Thường treo ngược mình khi nghỉ.'] },
  { name: 'Cú mèo', art: 'cu-meo', clues: ['Có đôi mắt lớn hướng về trước.', 'Thường đi săn vào ban đêm.', 'Có thể xoay đầu rất xa mà không cần xoay thân.'] },
  { name: 'Hải ly', art: 'hai-ly', clues: ['Có đuôi bẹt và rộng.', 'Dùng răng cửa để gặm thân cây.', 'Dùng cành cây và bùn để đắp đập.'] },
  { name: 'Sóc', art: 'soc', clues: ['Thường chuyền nhanh trên cành cây.', 'Nhiều loài có đuôi dài và xù.', 'Thường cất hạt ở nhiều nơi để dành.'] },
  { name: 'Nhím', art: 'nhim', clues: ['Lưng có nhiều gai dài và cứng.', 'Là loài gặm nhấm có răng cửa khỏe.', 'Có thể dựng gai lên để tự vệ.'] },
  { name: 'Đà điểu', art: 'da-dieu', clues: ['Là loài chim lớn nhất còn sống.', 'Chạy nhanh bằng đôi chân dài.', 'Mỗi bàn chân chỉ có hai ngón.'] },
  { name: 'Chuột túi', art: 'chuot-tui', clues: ['Di chuyển bằng những cú nhảy với hai chân sau.', 'Con cái nuôi con non trong túi trước bụng.', 'Dùng chiếc đuôi khỏe để giữ thăng bằng.'] },
  { name: 'Tắc kè hoa', art: 'tac-ke-hoa', clues: ['Hai mắt có thể nhìn về hai hướng cùng lúc.', 'Phóng chiếc lưỡi dài để bắt mồi.', 'Có thể đổi màu da.'] },
  { name: 'Ong mật', art: 'ong-mat', clues: ['Sống thành đàn có một con chúa.', 'Thu mật hoa để làm mật.', 'Dùng sáp tạo các ô tổ hình lục giác.'] },
  { name: 'Bướm', art: 'buom', clues: ['Trải qua giai đoạn sâu rồi thành nhộng.', 'Hai đôi cánh được phủ nhiều vảy nhỏ.', 'Thường dùng vòi cuộn để hút mật hoa.'] },
];

initClueQuiz({
  questions: animals,
  subject: 'con vật',
  emptyRecord: '—',
  optionImage: animal => `/assets/images/games/doan-con-vat/${animal.art}.svg`,
});
