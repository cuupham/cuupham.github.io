import { initClueQuiz } from '../features/quiz/clue-quiz.js?v=b0816b6b02f6';

const dishes = [
  { name: 'Phở bò', art: 'pho-bo', clues: ['Bánh phở sợi dẹt.', 'Nước dùng thơm mùi quế và hoa hồi.', 'Ăn cùng thịt bò tái hoặc chín.'] },
  { name: 'Bánh tráng cuốn thịt nướng', art: 'banh-trang-cuon-thit-nuong', clues: ['Dùng bánh tráng làm vỏ.', 'Nhân có thịt nướng.', 'Cuốn cùng rau sống rồi chấm nước mắm.'] },
  { name: 'Bún chả', art: 'bun-cha', clues: ['Ăn cùng bún tươi và rau sống.', 'Có thịt ba chỉ nướng hoặc chả viên nướng.', 'Thịt được thả vào bát nước mắm chua ngọt.'] },
  { name: 'Bánh xèo', art: 'banh-xeo', clues: ['Vỏ bột gạo tráng mỏng trên chảo.', 'Nhân thường có tôm, thịt và giá đỗ.', 'Vỏ vàng giòn được gập đôi khi chín.'] },
  { name: 'Gỏi cuốn', art: 'goi-cuon', clues: ['Bọc bằng bánh tráng mềm, không chiên.', 'Thường cuốn bún, tôm luộc và rau thơm.', 'Có thể thấy màu tôm qua lớp bánh.'] },
  { name: 'Cơm tấm sườn nướng', art: 'com-tam-suon-nuong', clues: ['Cơm nấu từ hạt gạo vỡ.', 'Ăn cùng miếng sườn heo nướng.', 'Thường rưới mỡ hành và nước mắm pha.'] },
  { name: 'Bún bò Huế', art: 'bun-bo-hue', clues: ['Sợi bún tròn và to.', 'Nước dùng thơm sả và mắm ruốc.', 'Thường có thịt bò và giò heo.'] },
  { name: 'Mì Quảng', art: 'mi-quang', clues: ['Sợi mì gạo bản rộng.', 'Nước dùng chỉ chan xâm xấp.', 'Rắc đậu phộng rang và ăn kèm bánh tráng nướng.'] },
  { name: 'Cao lầu', art: 'cao-lau', clues: ['Món ăn gắn với Hội An.', 'Sợi mì dày, dai, có màu nâu nhạt.', 'Thường ăn với thịt xá xíu, rau sống và miếng giòn.'] },
  { name: 'Bánh cuốn', art: 'banh-cuon', clues: ['Bột gạo được tráng mỏng bằng hơi nước.', 'Cuộn khi lớp bánh còn mềm, thường có nhân mộc nhĩ và thịt băm.', 'Ăn với hành phi và nước mắm pha.'] },
  { name: 'Bánh bột lọc', art: 'banh-bot-loc', clues: ['Vỏ làm từ bột năng.', 'Bánh chín có lớp vỏ trong và dai.', 'Thường có nhân tôm và thịt rim.'] },
  { name: 'Bánh bèo', art: 'banh-beo', clues: ['Bột gạo hấp trong chén nhỏ.', 'Giữa mặt bánh có chỗ lõm.', 'Rắc tôm chấy và chan nước mắm khi ăn.'] },
  { name: 'Bánh chưng', art: 'banh-chung', clues: ['Gói bằng lá dong thành khối vuông.', 'Có nếp, nhân đậu xanh và thịt heo.', 'Thường được luộc để ăn vào dịp Tết.'] },
  { name: 'Cháo lòng', art: 'chao-long', clues: ['Gạo nấu nhừ thành cháo.', 'Dùng kèm lòng heo, gan hoặc dồi.', 'Thường thêm hành lá, tiêu và gừng.'] },
  { name: 'Bún riêu cua', art: 'bun-rieu-cua', clues: ['Dùng bún tươi làm phần sợi.', 'Nước dùng có vị chua dịu từ cà chua.', 'Có từng mảng thịt cua đồng nổi trên mặt.'] },
  { name: 'Bún đậu mắm tôm', art: 'bun-dau-mam-tom', clues: ['Bún lá cắt miếng vừa ăn.', 'Đậu phụ rán vàng là món ăn kèm chính.', 'Thường chấm với mắm tôm pha tắc.'] },
  { name: 'Chả cá Lã Vọng', art: 'cha-ca-la-vong', clues: ['Món cá nổi tiếng ở Hà Nội.', 'Cá ướp nghệ rồi nướng trước khi đảo trên chảo.', 'Ăn nóng với thì là, hành lá và bún.'] },
  { name: 'Thịt kho trứng', art: 'thit-kho-trung', clues: ['Thịt ba chỉ cắt miếng to.', 'Kho cùng trứng luộc đã bóc vỏ.', 'Phiên bản miền Nam thường dùng nước dừa để kho.'] },
  { name: 'Canh chua cá', art: 'canh-chua-ca', clues: ['Nước canh có vị chua, thường từ me.', 'Nấu với cá, cà chua và dứa.', 'Thường có bạc hà, giá đỗ và rau ngổ.'] },
  { name: 'Chè trôi nước', art: 'che-troi-nuoc', clues: ['Vo bột nếp thành viên.', 'Viên lớn thường có nhân đậu xanh.', 'Ăn trong nước đường thơm mùi gừng.'] },
  { name: 'Xôi gấc', art: 'xoi-gac', clues: ['Gạo nếp được đồ chín bằng hơi nước.', 'Màu đỏ cam đến từ phần thịt quả trộn với nếp.', 'Thường có mặt trong mâm cỗ cưới hoặc mâm cỗ Tết.'] },
  { name: 'Bò lá lốt', art: 'bo-la-lot', clues: ['Thịt bò băm được cuộn thành từng miếng nhỏ.', 'Dùng lá thơm hình tim bọc bên ngoài.', 'Nướng lên rồi ăn với bún hoặc cuốn bánh tráng.'] },
];

initClueQuiz({
  questions: dishes,
  subject: 'món ăn',
  optionImage: dish => `/assets/images/games/doan-mon-an/${dish.art}.svg`,
});
