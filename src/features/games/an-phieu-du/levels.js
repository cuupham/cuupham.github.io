const line = (speaker, text) => ({ speaker, text });
const target = (x, y = 440) => ({ x, y });
const platform = (x, y, w) => ({ x, y, w });
const anchor = (id, x, y) => ({ id, x, y });
const enemy = (type, x, hp) => ({ type, x, hp });
const step = data => ({ width: 960, platforms: [], anchors: [], enemies: [], ...data });

export const GEAR = {
  sword: { name: 'Kiếm Lạch', description: 'Ra đòn nhanh ở cự ly gần.', unlock: 0 },
  shield: { name: 'Khiên Mái', description: 'Chặn đòn phía trước khi ra đòn bằng khiên.', unlock: 1 },
  katana: { name: 'Katana Trúc', description: 'Tầm chém xa hơn Kiếm Lạch, thu chiêu chậm hơn.', unlock: 2 },
  wind: { name: 'Súng Nén Gió', description: 'Tầm đánh xa nhất, sát thương nhẹ hơn Kiếm Lạch.', unlock: 3 },
};

export const INTRO = [
  line('Linh', 'Khi không nhìn thấy tớ, nghe nhịp này. Hai tiếng ngắn, một tiếng dài.'),
  line('An', 'Cậu dạy tớ cái đó từ hồi hai đứa lạc ở chợ mà.'),
  line('Linh', 'Hồi ấy cậu chạy qua cả ba ngõ dù tớ đứng yên.'),
  line('An', 'Từ chuyến này về, tớ có chuyện muốn nói.'),
  line('Linh', 'Vậy để tớ về nghe cậu nói hết.'),
  line('Dẫn truyện', 'Linh theo đoàn khảo sát ra biển. Khi đường liên lạc ngừng, An tìm thấy mảnh vải ba nút trên cọc bến.'),
  line('Lời nhắn của Linh', 'Tớ đưa ông gác đèn lên Mũi Hải Âu. Cầu dưới đóng rồi. Bọn tớ lên phòng đèn, đừng tìm ở chân cầu.'),
  line('Bà Năm', 'Chiều mai nước lớn, cả cầu sát chân đèn cũng chìm. Muốn tới buồng đèn thì phải tìm đường cao qua Đèo Mây.'),
];

export const LEVELS = [
  {
    id: 'ben-lach',
    name: 'Bến Lạch',
    subtitle: 'Chiếc phà mắc dây',
    art: 'ben-lach',
    palette: { sky: '#b9dece', hill: '#32867d', ground: '#423736', accent: '#ffd26e' },
    intro: [
      line('An', 'Cháu lên Mũi ngay.'),
      line('Bà Năm', 'Cứu chiếc phà trước. Nó đang kéo đứt cả cọc chỉ luồng. Cháu muốn qua sông thì phải biết sông đang kéo về phía nào.'),
    ],
    steps: [
      step({
        id: 'doi-bo', label: 'Móc vào cọc bến',
        hint: 'Tiến đến gần cọc có vòng sáng rồi móc lên. Đây là neo đi đường và không tốn khí.',
        platforms: [platform(150, 390, 128), platform(392, 363, 190)],
        anchors: [anchor('coc-phao', 476, 314)], anchor: 'coc-phao',
        target: target(476, 363), action: 'hook',
        done: [line('Bà Năm', 'Đúng rồi. Đổi bờ bằng dây, rồi xuống bệ khi đã qua chỗ nước kéo.')],
      }),
      step({
        id: 'nha-xich', label: 'Dừng Tời Kênh và nhả xích',
        hint: 'Đổi tầng hoặc né đòn quét của Tời Kênh. Khi nó dừng, tới chốt nhả xích và tương tác.',
        platforms: [platform(231, 356, 148), platform(473, 328, 173)],
        hazards: [{ type: 'water', x: 390, w: 126 }],
        anchors: [anchor('dam-ben', 519, 286)], enemies: [enemy('winch', 568, 104)],
        target: target(768), action: 'interact',
        done: [
          line('An', 'Cháu tưởng chỉ cần vượt qua cái máy.'),
          line('Bà Năm', 'Qua được một mình thì cháu tới bờ. Thả được chiếc phà thì cả bến qua được.'),
        ],
      }),
      step({
        id: 'pha-cap-ben', label: 'Kéo phà vào vùng nước yên',
        hint: 'Đứng cạnh cọc tín hiệu. Khi có xác nhận xanh, tương tác để đưa phà cập bến.',
        platforms: [platform(329, 367, 140)], target: target(696), action: 'signal',
        done: [line('Người thợ', 'Linh nhờ đưa cậu cuốn sổ này. Tời ở Đèo Mây hạ được sàn tới buồng đèn, nhưng chìa đúng số ở Chợ Dốc Cam.')],
      }),
    ],
    outro: [line('Bà Năm', 'Qua bờ rồi thì men theo lối ven sông. Tới chợ, tìm Hạ và đưa cô ấy xem số chìa trong sổ.')],
  },
  {
    id: 'cho-doc-cam',
    name: 'Chợ Dốc Cam',
    subtitle: 'Người giữ chìa',
    art: 'cho-doc-cam',
    palette: { sky: '#ffe3a6', hill: '#b45c39', ground: '#48352d', accent: '#ffe083' },
    intro: [
      line('Hạ', 'Số đúng. Nhưng cậu định trông cả hai đầu cầu bằng cách nào?'),
      line('An', 'Tớ chỉ cần qua một lần.'),
      line('Hạ', 'Mái nào đổ thì người ở dưới chịu cả đời. Nhìn lên mái chợ kìa.'),
    ],
    steps: [
      step({
        id: 'vuot-mai', label: 'Móc lên thanh đỡ mái',
        hint: 'Móc lên thanh đỡ để đọc lối xuống bên hông xe gạt. Vòng qua phía trên giúp tránh tấm giáp trước mặt.',
        platforms: [platform(189, 365, 146), platform(450, 330, 222)],
        anchors: [anchor('thanh-mai', 531, 284)], anchor: 'thanh-mai', target: target(531, 330), action: 'hook',
        done: [line('Hạ', 'Khi đáp xuống, nối một đòn Vòng Dây. Nhắm vào bên hông tấm chắn.')],
      }),
      step({
        id: 'giu-mai', label: 'Chặn xe gạt và cố định xe hàng',
        hint: 'Nhảy qua làn ủi của Xe Gạt Khóa. Khi nó khựng lại, phản công rồi tới chốt xe hàng.',
        platforms: [platform(321, 350, 224), platform(591, 325, 118)],
        anchors: [anchor('thanh-chan', 534, 290)], enemies: [enemy('plow', 560, 113), enemy('cart', 671, 26)],
        target: target(812), action: 'interact',
        done: [line('Hạ', 'Người dưới mái đã ra được. Cậu giữ dây chắc đấy. Tớ giao chìa bảo trì cho cậu.')],
      }),
      step({
        id: 'nhan-thuoc', label: 'Đón Hạ và nhận kiện thuốc',
        hint: 'Tới bàn giao cuối chợ. Hạ sẽ mang thuốc đến Rừng Trúc và giúp thử tín hiệu hai đầu.',
        platforms: [platform(255, 373, 171), platform(487, 352, 134)],
        target: target(712), action: 'interact',
        done: [line('Hạ', 'Sổ vận hành ghi cổng khóa khi Kha cắt đường truyền. Rừng Trúc còn trạm cờ độc lập. Ta thử ở đó rồi mới xin chạy tời.')],
      }),
    ],
    outro: [
      line('An', 'Cậu đi với tớ à?'),
      line('Hạ', 'Tớ đưa thuốc lên rừng. Tới đó rồi tính. Còn bây giờ, hai đầu cầu có hai người.'),
    ],
  },
  {
    id: 'rung-truc',
    name: 'Rừng Trúc',
    subtitle: 'Lần An kéo sai',
    art: 'rung-truc',
    palette: { sky: '#a2c89d', hill: '#376749', ground: '#343b2e', accent: '#f2d283' },
    intro: [
      line('Dẫn truyện', 'Chuông hộp tín hiệu gõ hai tiếng ngắn, một tiếng dài. An tưởng Linh vừa trả lời và kéo cần. Cầu tre xoay nửa vòng, giữ Hạ cùng kiện thuốc giữa khe.'),
      line('Hạ', 'Đừng kéo nữa. Tớ đang ở ngay trên khớp quay.'),
      line('Duy', 'Hộp đang lặp bản tin cũ. Nhìn cờ đi. Đầu bên kia vẫn đỏ.'),
    ],
    steps: [
      step({
        id: 'dua-ha-ra', label: 'Mở vùng đáp để đỡ Hạ',
        hint: 'Dùng Quét Dây khi Máy Gác Tre áp sát. Dọn vùng đáp rồi kéo dây ở trụ để Hạ rời khớp quay.',
        platforms: [platform(220, 361, 126), platform(465, 330, 210)],
        hazards: [{ type: 'ice', x: 465, y: 310, h: 30, w: 210 }],
        anchors: [anchor('tru-cau-tre', 551, 290)], enemies: [enemy('mantis', 360, 122), enemy('beetle', 541, 30)],
        target: target(765), action: 'interact',
        done: [line('Hạ', 'Tớ ra được rồi. Kiện thuốc còn nguyên. Lần này nhìn cả hai đầu cờ trước khi kéo.')],
      }),
      step({
        id: 'thu-co', label: 'Thử cờ ở hai đầu khe',
        hint: 'Đến trạm thử và đợi xanh rồi tương tác. Gửi cho Linh nhịp đảo để phân biệt với bản tin cũ.',
        platforms: [platform(154, 369, 122), platform(351, 351, 194)],
        target: target(729), action: 'signal',
        done: [
          line('Duy', 'Anh đã đưa lệnh đóng đèo, dù biết Linh chưa xuống. Đây là dòng có chữ ký của anh.'),
          line('An', 'Lúc nãy em cũng biết cờ chưa xanh. Vậy mà vẫn kéo.'),
          line('Hạ', 'Linh trả đúng nhịp đảo. Tớ ghi giờ hai đầu đã xác nhận để người trên đèo cho chạy tời.'),
        ],
      }),
      step({
        id: 'giao-thuoc', label: 'Giao kiện thuốc trước khi trời tối',
        hint: 'Tới nơi nhận thuốc dưới tán trúc. Đêm nay nhóm nghỉ lại để chờ sáng nhìn rõ cờ trên đèo.',
        platforms: [platform(282, 366, 144), platform(511, 348, 153)],
        anchors: [anchor('dam-truc', 567, 304)], enemies: [enemy('beetle', 522, 38)],
        target: target(787), action: 'interact',
        done: [line('Tin của Linh', 'Hai người đã lên phòng trên, cao hơn đỉnh nước đêm nay. Từ trong này tớ mở được cửa sườn. Nước sẽ chạm bậc thấp trước, rồi cuốn qua cầu chính khi triều lên đỉnh chiều mai.')],
      }),
    ],
    outro: [
      line('An', 'Mỗi lần mất dấu Linh, em cứ chạy hết các ngả vì sợ phải đứng yên. Hôm nay suýt làm chị kẹt vì thế.'),
      line('Duy', 'Dây đã tưa rồi. Cầm đoạn này thay đi. Sáng mai anh dẫn mọi người lên đèo.'),
    ],
  },
  {
    id: 'deo-may',
    name: 'Đèo Mây',
    subtitle: 'Tuyết trên sống núi',
    art: 'deo-may',
    palette: { sky: '#cee4ed', hill: '#678aa4', ground: '#3b4d61', accent: '#ffcf79' },
    intro: [
      line('Duy', 'Đây là giờ xác nhận của hai đầu. Tôi là người chuyển lệnh khóa hôm qua.'),
      line('Người giữ trạm', 'Các cậu được mở riêng tủ cứu hộ. Cầu chính vẫn đỏ.'),
      line('Kha', 'Tôi từng cho mở khi một đầu giơ xanh và đầu còn lại không nhìn thấy gì. Cầu sập. Hôm nay sẽ không lặp lại.'),
      line('An', 'Chú đóng được mỗi đầu cầu. Chú có biết ai đứng ở giữa không?'),
    ],
    steps: [
      step({
        id: 'mo-tu-toi', label: 'Mở tủ cứu hộ trên đèo',
        hint: 'Đường trên dùng neo, đường dưới có bệ nghỉ. Hai lối cùng tới tủ bảo trì, nơi Hạ dùng chìa đúng số.',
        width: 1060,
        platforms: [platform(157, 374, 94), platform(282, 319, 127), platform(487, 294, 131), platform(528, 389, 145)],
        hazards: [
          { type: 'wind', x: 259, y: 229, h: 113, w: 365 },
          { type: 'ice', x: 487, y: 285, h: 22, w: 131 },
        ],
        anchors: [anchor('neo-doc', 321, 276), anchor('neo-tren', 525, 253)],
        enemies: [enemy('wolf', 723, 44)], target: target(877), action: 'interact',
        done: [line('Hạ', 'Phanh tời đã nhả. Khoan xuống biển. Có hai người mắc giữa cầu kéo.')],
      }),
      step({
        id: 'neo-chan', label: 'Neo dây cho hai công nhân qua',
        hint: 'Nhảy khi Tời Sừng Băng dậm chân. Dừng máy rồi tới điểm giữ dây. Chỉ kéo khi Hạ xác nhận đầu đối diện đã chắc.',
        platforms: [platform(184, 363, 161), platform(489, 312, 167)],
        hazards: [{ type: 'wind', x: 440, y: 254, h: 78, w: 215 }],
        anchors: [anchor('neo-cuu-ho', 500, 273)], enemies: [enemy('hoist', 581, 133)],
        target: target(775), action: 'signal',
        done: [line('Người công nhân', 'Cảm ơn cậu đã quay lại. Từ vách gió, hạ sàn ở đầu tời sẽ tới đúng cửa sườn.')],
      }),
      step({
        id: 'ha-san', label: 'Hạ sàn tới cửa sườn',
        hint: 'Đến cần hạ sàn bảo trì rồi tương tác. Duy ở lại giữ cờ cho tuyến sau.',
        width: 1000, platforms: [platform(210, 359, 175), platform(485, 334, 194)],
        anchors: [anchor('vach-gio', 543, 285)], target: target(829), action: 'interact',
        done: [line('Hạ', 'Nhìn cọc dưới kìa. Nước đã qua bậc thấp. Cầu chính vẫn dùng được, nhưng chỉ tới lúc nước chạm vạch trên.')],
      }),
    ],
    outro: [
      line('Duy', 'Nếu mất dấu em thì sao?'),
      line('An', 'Anh cứ giữ cờ cho người sau. Bọn em sẽ trả tín hiệu.'),
    ],
  },
  {
    id: 'mui-hai-au',
    name: 'Mũi Hải Âu',
    subtitle: 'Hải đăng giữa triều dâng',
    art: 'mui-hai-au',
    palette: { sky: '#ffc68f', hill: '#5e6d92', ground: '#3c405c', accent: '#ffe28e' },
    intro: [
      line('Dẫn truyện', 'Cửa chân đèn đã ngập. Sàn tời hẹp dẫn tới cửa sườn bên phải. Cầu chính bên dưới sắp chìm, còn bệ trú vách đá bên trái chưa có dây nối.'),
      line('Linh', 'An, tớ sợ. Nãy giờ tay tớ run, không giữ ông được lâu nữa.'),
      line('An', 'Tớ đang ở đây. Chỉ cho tớ chỗ đặt dây.'),
      line('Linh', 'Mắc trước vào bệ cao. Tớ mở cho cậu một lần. Nếu cầu rung thì lùi, đừng cố lao qua.'),
    ],
    steps: [
      step({
        id: 'cua-suon', label: 'Mở cửa sườn và tới Linh',
        hint: 'Dùng bệ và dây né vùng đèn quét. Khi Đèn Lệch Dòng hở, đánh vào lõi rồi tới chốt cửa.',
        width: 1110,
        platforms: [platform(205, 378, 152), platform(387, 330, 180), platform(645, 349, 160)],
        hazards: [{ type: 'water', x: 358, w: 214 }],
        anchors: [anchor('dan-toi', 429, 285), anchor('cua-tram', 738, 297)],
        enemies: [enemy('beacon', 695, 158)], target: target(914), action: 'interact',
        done: [
          line('An', 'Sàn từ đèo chỉ đủ cho một người tự bám. Mình phải dìu ông qua cầu chính.'),
          line('Hạ', 'Dừng lại! Nước đã tràn qua cầu. Sang bệ trú bên trái, còn đủ chỗ đặt ông nằm.'),
        ],
      }),
      step({
        id: 'be-tru', label: 'Căng dây và đưa Linh cùng ông gác đèn sang bệ',
        hint: 'Móc vào neo ở bệ trú. Đến dấu cứu hộ, tương tác để đỡ ông gác đèn trước rồi kéo Linh sang.',
        width: 940,
        platforms: [platform(210, 380, 124), platform(473, 356, 216)],
        hazards: [{ type: 'water', x: 340, w: 240 }],
        anchors: [anchor('be-tru-cao', 572, 310)], anchor: 'be-tru-cao',
        target: target(572, 356), action: 'rescue',
        rescue: ['Đỡ ông gác đèn', 'Kéo Linh lên bệ'],
        done: [
          line('Dẫn truyện', 'An đưa ông gác đèn nằm xuống bệ khô. Linh buộc dây vào chốt cửa sườn, rồi bám dây sang.'),
          line('An', 'Nắm lấy tay tớ!'),
          line('Dẫn truyện', 'An kéo Linh lên bệ ngay trước khi chốt gãy. Cả hai gom dây vừa rơi.'),
        ],
      }),
      step({
        id: 'noi-hai-bo', label: 'Nối Hai Bờ',
        hint: 'Móc vào hai vòng theo thứ tự để mắc dây qua bộ đèn. Tới cọc bờ và tung chiêu theo nhịp tín hiệu.',
        width: 1110,
        platforms: [platform(206, 370, 160), platform(478, 330, 156), platform(707, 371, 174)],
        anchors: [anchor('vong-ngoai', 310, 322), anchor('vong-den', 552, 285)],
        target: target(935), action: 'special',
        done: [
          line('Linh', 'Hai ngắn, một dài. Dây đã căng.'),
          line('Hạ', 'Cánh chớp đã lệch khỏi đường. Cọc bờ chắc rồi, đợi Duy bật xanh!'),
          line('Dẫn truyện', 'Hai đầu cùng báo xanh. An đưa Linh và ông gác đèn về bờ an toàn, rồi thắp đèn hành trình tại bến trú.'),
        ],
      }),
    ],
    outro: [
      line('Kha', 'Tôi đã giữ được quyền đóng cửa. Tôi để người ta kẹt ngay trước cửa đó.'),
      line('Hạ', 'Vậy mai mang sổ ra bến. Ai bị chặn cũng phải biết vì sao.'),
      line('Linh', 'Cậu đến thật.'),
      line('An', 'Có chứ. Mà lần này tớ đợi cờ xanh rồi mới qua.'),
      line('Linh', 'Tốt. Vì tớ vẫn còn chuyện muốn nghe.'),
    ],
  },
];

const weddingLine = (speaker, text) => ({ speaker, text, art: 'wedding' });

export const ENDING = [
  line('Đêm ấy', 'An và Linh mang sổ ghi nước lên bàn. Hạ thêm giờ mở đường, Duy ký biên bản sửa, còn Kha cùng tổ thợ trả lại các chốt cho người giữ tuyến.'),
  line('Vài tuần sau', 'Linh mang hai túi thư ra cọc phà. Cô đặt túi nhẹ hơn vào tay An và chừa một chỗ bên cạnh mình.'),
  line('Linh', 'Giao thư xong, mình đi ăn chè nhé? Chỉ hai đứa thôi.'),
  line('An', 'Tớ vừa định rủ cậu.'),
  line('Linh', 'Thế thì đừng đợi tới chuyến sau mới nói.'),
  line('An', 'Chuyện hôm cậu lên đường, tớ vẫn chưa nói. Tớ yêu cậu, Linh.'),
  line('Linh', 'Tớ cũng yêu cậu. Chuyến sau mình lại đi cùng nhau nhé.'),
  line('Vài tháng sau', 'Họ đi hết một vòng năm vùng. Cạnh quán chè và bến phà trên tấm bản đồ, Linh vẽ thêm một căn nhà có mái hiên nhìn ra sông.'),
  line('An', 'Căn nhà này có chỗ phơi hai túi thư không?'),
  line('Linh', 'Có. Tớ đo cả mái hiên rồi.'),
  line('An', 'Tớ muốn về đó với cậu sau mỗi chuyến đi. Linh, cậu lấy tớ nhé?'),
  line('Linh', 'Ừ, tớ đồng ý. Hôm nào về sớm, cậu ghé mua chè nhé.'),
  weddingLine('Đám cưới ở Bến Lạch', 'Bà Năm đưa khách sang. Hạ mang chiếc đèn bến trú, Duy treo dải cờ rừng trúc. An và Linh chào mọi người rồi cùng bước lên phà.'),
  weddingLine('Linh', 'Lần này nhớ bảo tớ nếu cậu sợ.'),
  weddingLine('An', 'Ừ. Mình đi cùng nhau mà.'),
];
