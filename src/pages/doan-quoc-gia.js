import { initClueQuiz } from '../features/quiz/clue-quiz.js?v=25b49c3fd0b5';

const countries = [
  { name: 'Việt Nam', clues: ['Thủ đô Hà Nội.', 'Có vịnh Hạ Long.', 'Phở là món ăn quen thuộc.'] },
  { name: 'Nhật Bản', clues: ['Thủ đô Tokyo.', 'Có núi Phú Sĩ.', 'Nổi tiếng với món sushi.'] },
  { name: 'Hàn Quốc', clues: ['Thủ đô Seoul.', 'Có cung điện Gyeongbokgung.', 'Kim chi là món ăn quen thuộc.'] },
  { name: 'Trung Quốc', clues: ['Thủ đô Bắc Kinh.', 'Có Vạn Lý Trường Thành.', 'Gấu trúc lớn sống trong các rừng tre ở đây.'] },
  { name: 'Thái Lan', clues: ['Thủ đô Bangkok.', 'Có chùa Wat Arun bên sông Chao Phraya.', 'Nổi tiếng với món pad Thái.'] },
  { name: 'Campuchia', clues: ['Thủ đô Phnom Penh.', 'Có quần thể đền Angkor.', 'Tiếng Khmer là ngôn ngữ chính thức.'] },
  { name: 'Lào', clues: ['Thủ đô Viêng Chăn.', 'Có cố đô Luang Prabang.', 'Không giáp biển.'] },
  { name: 'Ấn Độ', clues: ['Thủ đô New Delhi.', 'Có lăng Taj Mahal.', 'Sông Hằng chảy qua miền bắc.'] },
  { name: 'Ai Cập', clues: ['Thủ đô Cairo.', 'Có các kim tự tháp Giza.', 'Sông Nile chảy ra Địa Trung Hải tại đây.'] },
  { name: 'Pháp', clues: ['Thủ đô Paris.', 'Có tháp Eiffel.', 'Tiếng Pháp là ngôn ngữ chính thức.'] },
  { name: 'Ý', clues: ['Thủ đô Rome.', 'Có đấu trường Colosseum.', 'Bán đảo chính có hình dáng giống chiếc ủng.'] },
  { name: 'Tây Ban Nha', clues: ['Thủ đô Madrid.', 'Có cung điện Alhambra ở Granada.', 'Nổi tiếng với điệu flamenco.'] },
  { name: 'Đức', clues: ['Thủ đô Berlin.', 'Có cổng Brandenburg.', 'Lễ hội Oktoberfest nổi tiếng diễn ra ở München.'] },
  { name: 'Hy Lạp', clues: ['Thủ đô Athens.', 'Có đền Parthenon.', 'Là quê hương của Thế vận hội cổ đại.'] },
  { name: 'Vương quốc Anh', clues: ['Thủ đô Luân Đôn.', 'Có tháp đồng hồ với chuông Big Ben.', 'Có di tích đá Stonehenge.'] },
  { name: 'Hoa Kỳ', clues: ['Thủ đô Washington, D.C.', 'Có tượng Nữ thần Tự do.', 'Quốc kỳ có 50 ngôi sao.'] },
  { name: 'Canada', clues: ['Thủ đô Ottawa.', 'Quốc kỳ có hình lá phong.', 'Có thành phố Montréal.'] },
  { name: 'Mexico', clues: ['Quốc kỳ có hình đại bàng ngậm rắn.', 'Có di tích Chichén Itzá của người Maya.', 'Nổi tiếng với món taco.'] },
  { name: 'Brazil', clues: ['Thủ đô Brasília.', 'Có tượng Chúa Cứu Thế ở Rio de Janeiro.', 'Tiếng Bồ Đào Nha là ngôn ngữ chính thức.'] },
  { name: 'Argentina', clues: ['Thủ đô Buenos Aires.', 'Nổi tiếng với điệu tango.', 'Có đỉnh Aconcagua thuộc dãy Andes.'] },
  { name: 'Úc', clues: ['Thủ đô Canberra.', 'Có Nhà hát Opera Sydney.', 'Chuột túi là một biểu tượng của đất nước.'] },
  { name: 'New Zealand', clues: ['Thủ đô Wellington.', 'Chim kiwi là một biểu tượng của đất nước.', 'Gồm hai đảo chính là đảo Bắc và đảo Nam.'] },
];

initClueQuiz({ questions: countries, subject: 'quốc gia' });
