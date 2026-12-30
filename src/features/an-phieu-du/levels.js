const line = (speaker, text, cutaway) => cutaway ? { speaker, text, cutaway } : { speaker, text };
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
  line('Linh', 'Nếu lạc nhau, nghe tớ gõ này: hai tiếng ngắn, một tiếng dài.'),
  line('An', 'Tớ nhớ chứ. Hồi lạc nhau ở chợ, cậu cũng gõ thế.'),
  line('Linh', 'Ừ, mà cậu chạy hết ba ngõ. Tớ có nhúc nhích đâu.'),
  line('An', 'Linh này… lúc cậu về, tớ có chuyện muốn nói.'),
  line('Linh', 'Thế để tớ về nghe. Lần này nói cho hết nhé.'),
  line('Dẫn truyện', 'Linh theo đoàn khảo sát ra biển. Khi mất liên lạc, An ra bến tìm tin. Trên cọc có mảnh vải buộc ba nút, kèm lời nhắn của Linh.'),
  line('Lời nhắn của Linh', 'Cầu dưới đóng rồi. Tớ đưa ông gác đèn lên phòng trên ở Mũi Hải Âu. Đừng xuống chân cầu tìm bọn tớ.'),
  line('Bà Năm', 'Chiều mai triều lên, cầu sát chân đèn cũng ngập. Cháu muốn tới phòng đèn thì phải vòng qua Đèo Mây.'),
];

export const LEVELS = [
  {
    id: 'ben-lach',
    name: 'Bến Lạch',
    subtitle: 'Chiếc phà mắc dây',
    art: 'ben-lach',
    palette: { sky: '#b9dece', hill: '#32867d', ground: '#423736', accent: '#ffd26e' },
    intro: [
      line('An', 'Cháu qua sông bây giờ. Linh còn ở trên Mũi.'),
      line('Bà Năm', 'Khoan, cháu nhìn chiếc phà kìa! Nó sắp giật bật cọc chỉ luồng. Mình gỡ phà ra trước, rồi cả bến mới qua được.'),
    ],
    steps: [
      step({
        id: 'doi-bo', label: 'Móc vào cọc bến',
        hint: 'Đến gần cọc có vòng sáng rồi móc lên bệ. Móc vào cọc này không tốn khí.',
        platforms: [platform(150, 390, 128), platform(392, 363, 190)],
        anchors: [anchor('coc-phao', 476, 314)], anchor: 'coc-phao',
        target: target(476, 363), action: 'hook',
        done: [line('Bà Năm', 'Được rồi, cháu! Qua bằng dây thế mới chắc. Qua khỏi chỗ nước xiết rồi hẵng xuống bệ.')],
      }),
      step({
        id: 'nha-xich', label: 'Dừng Tời Kênh và nhả xích',
        hint: 'Đổi tầng hoặc né đòn quét của Tời Kênh. Khi nó dừng, tới chốt nhả xích và tương tác.',
        platforms: [platform(231, 356, 148), platform(473, 328, 173)],
        hazards: [{ type: 'water', x: 390, w: 126 }],
        anchors: [anchor('dam-ben', 519, 286)], enemies: [enemy('winch', 568, 104)],
        target: target(768), action: 'interact',
        done: [
          line('An', 'Suýt nữa cháu bỏ lại chiếc phà. Lúc ấy cháu chỉ nghĩ phải qua cho kịp.'),
          line('Bà Năm', 'Bà biết cháu sốt ruột. Nhờ cháu nhả xích, giờ cả bến còn có phà mà qua.'),
        ],
      }),
      step({
        id: 'pha-cap-ben', label: 'Kéo phà vào vùng nước yên',
        hint: 'Đứng cạnh cọc tín hiệu. Khi có xác nhận xanh, tương tác để đưa phà cập bến.',
        platforms: [platform(329, 367, 140)], target: target(696), action: 'signal',
        done: [line('Người thợ', 'An, Linh gửi cậu cuốn sổ này. Tời Đèo Mây hạ được sàn tới phòng đèn. Số chìa ghi trong sổ, còn chìa ở Chợ Dốc Cam.')],
      }),
    ],
    outro: [line('Bà Năm', 'Sang bờ, cháu cứ men theo sông tới chợ. Tìm Hạ, đưa cô ấy xem số chìa. Cô ấy rành tời trên đèo.')],
  },
  {
    id: 'cho-doc-cam',
    name: 'Chợ Dốc Cam',
    subtitle: 'Người giữ chìa',
    art: 'cho-doc-cam',
    palette: { sky: '#ffe3a6', hill: '#b45c39', ground: '#48352d', accent: '#ffe083' },
    intro: [
      line('Hạ', 'Đúng số chìa rồi. Cậu đi một mình à? Lên đèo, ai canh cờ ở đầu bên kia cho cậu?'),
      line('An', 'Linh còn chờ. Tớ chỉ cần qua được một lần thôi.'),
      line('Hạ', 'Một lần cũng đủ xảy ra chuyện. Cậu nhìn mái chợ kìa. Cái xe gạt sắp ủi vào, dưới mái vẫn còn người!'),
    ],
    steps: [
      step({
        id: 'vuot-mai', label: 'Móc lên thanh đỡ mái',
        hint: 'Móc lên thanh đỡ để tìm lối xuống bên hông Xe Gạt Khóa, tránh tấm giáp trước mặt.',
        platforms: [platform(189, 365, 146), platform(450, 330, 222)],
        anchors: [anchor('thanh-mai', 531, 284)], anchor: 'thanh-mai', target: target(531, 330), action: 'hook',
        done: [line('Hạ', 'Thấy bên hông xe chưa? Từ đây xuống được chỗ nó không che giáp. Canh lúc nó khựng rồi đánh.')],
      }),
      step({
        id: 'giu-mai', label: 'Chặn xe gạt và cố định xe hàng',
        hint: 'Nhảy qua làn ủi của Xe Gạt Khóa. Khi nó khựng lại, phản công rồi tới chốt xe hàng.',
        platforms: [platform(321, 350, 224), platform(591, 325, 118)],
        anchors: [anchor('thanh-chan', 534, 290)], enemies: [enemy('plow', 560, 113), enemy('cart', 671, 26)],
        target: target(812), action: 'interact',
        done: [line('Hạ', 'Mọi người ra hết rồi. May cậu chịu dừng lại giúp. Đây, chìa bảo trì của cậu.')],
      }),
      step({
        id: 'nhan-thuoc', label: 'Đón Hạ và nhận kiện thuốc',
        hint: 'Tới bàn giao cuối chợ. Hạ sẽ mang thuốc đến Rừng Trúc và giúp thử tín hiệu hai đầu.',
        platforms: [platform(255, 373, 171), platform(487, 352, 134)],
        target: target(712), action: 'interact',
        done: [line('Hạ', 'Trong sổ ghi Kha ngắt đường truyền để khóa cổng. Trạm cờ Rừng Trúc vẫn chạy riêng. Ta thử được hai đầu thì mới xin mở tời.')],
      }),
    ],
    outro: [
      line('An', 'Cậu định mang cả kiện thuốc lên rừng một mình à?'),
      line('Hạ', 'Tớ phải giao thuốc dưới tán trúc. Đi chung đi. Tới chỗ thử cờ, mỗi đứa đứng một đầu.'),
    ],
  },
  {
    id: 'rung-truc',
    name: 'Rừng Trúc',
    subtitle: 'Lần An kéo sai',
    art: 'rung-truc',
    palette: { sky: '#a2c89d', hill: '#376749', ground: '#343b2e', accent: '#f2d283' },
    intro: [
      line('Dẫn truyện', 'Hộp chuông gõ hai ngắn, một dài. Cờ còn đỏ, nhưng An tưởng Linh đáp nên kéo cần. Cầu tre xoay ngang, Hạ mắc giữa khe cùng kiện thuốc.', 'turning-bridge'),
      line('Hạ', 'An, buông cần ra! Tớ đang đứng ngay trên khớp quay.'),
      line('Duy', 'Khoan đã. Chuông chỉ phát lại bản tin cũ. Nhìn cờ kìa, bên kia vẫn đỏ.'),
    ],
    steps: [
      step({
        id: 'dua-ha-ra', label: 'Mở vùng đáp để đỡ Hạ',
        hint: 'Khi hai máy áp sát, dùng Chiêu nếu đủ 30 khí. Dọn vùng đáp, rồi tương tác ở trụ để giúp Hạ rời khớp quay.',
        platforms: [platform(220, 361, 126), platform(465, 330, 210)],
        hazards: [{ type: 'ice', x: 465, y: 310, h: 30, w: 210 }],
        anchors: [anchor('tru-cau-tre', 551, 290)], enemies: [enemy('mantis', 360, 122), enemy('beetle', 541, 30)],
        target: target(765), action: 'interact',
        done: [line('Hạ', 'Tớ xuống được rồi. Thuốc cũng còn nguyên. An, lần sau chờ cả hai đầu cờ xanh nhé.')],
      }),
      step({
        id: 'thu-co', label: 'Thử cờ ở hai đầu khe',
        hint: 'Đến trạm thử và đợi xanh rồi tương tác. Gửi cho Linh nhịp đảo để phân biệt với bản tin cũ.',
        platforms: [platform(154, 369, 122), platform(351, 351, 194)],
        target: target(729), action: 'signal',
        done: [
          line('Duy', 'Lệnh đóng đèo do anh chuyển. Anh biết Linh chưa xuống mà vẫn ký. Tên anh còn đây, trong sổ.'),
          line('An', 'Em nghe đúng nhịp nên chỉ muốn tin là Linh. Cờ còn đỏ, em thấy mà vẫn kéo.'),
          line('Hạ', 'Linh đáp đúng nhịp mình vừa đảo! Tớ ghi giờ cả hai đầu báo xanh. Lên đèo mình có cái để xin mở tời rồi.'),
        ],
      }),
      step({
        id: 'giao-thuoc', label: 'Giao kiện thuốc trước khi trời tối',
        hint: 'Dọn Bọ Gai Trúc rồi giao thuốc dưới tán trúc. Nhóm sẽ lên đèo khi trời sáng để nhìn rõ cờ.',
        platforms: [platform(282, 366, 144), platform(511, 348, 153)],
        anchors: [anchor('dam-truc', 567, 304)], enemies: [enemy('beetle', 522, 38)],
        target: target(787), action: 'interact',
        done: [line('Tin của Linh', 'Tớ dìu được ông lên phòng cao, đêm nay còn an toàn. Tớ mở được cửa sườn từ trong. Nước chạm bậc thấp trước, đến đỉnh triều chiều mai thì cầu chính cũng ngập.')],
      }),
    ],
    outro: [
      line('An', 'Cứ mất dấu Linh là tớ muốn chạy ngay. Hạ, xin lỗi cậu. Lúc tớ kéo, người đứng trên cầu là cậu.'),
      line('Duy', 'Dây em tưa cả rồi. Thay bằng đoạn của anh đi. Sáng anh dẫn hai đứa lên đèo, lúc còn nhìn rõ cờ.'),
    ],
  },
  {
    id: 'deo-may',
    name: 'Đèo Mây',
    subtitle: 'Tuyết trên sống núi',
    art: 'deo-may',
    palette: { sky: '#cee4ed', hill: '#678aa4', ground: '#3b4d61', accent: '#ffcf79' },
    intro: [
      line('Duy', 'Đây, giờ cả hai đầu báo xanh. Lệnh khóa đèo hôm qua do tôi chuyển. Tôi xin mở đường cứu hộ.'),
      line('Người giữ trạm', 'Tủ cứu hộ thì mở được, có chìa là dùng được tời. Còn cầu chính trên đèo vẫn cấm qua.'),
      line('Kha', 'Có lần tôi cho mở cầu khi chỉ một đầu báo xanh. Đầu kia khuất, tôi vẫn cho qua. Cầu sập. Tôi không dám cho ai qua kiểu đó nữa.'),
      line('An', 'Cháu hiểu chú sợ. Nhưng Linh với ông gác đèn còn mắc trên Mũi. Khóa hết thì họ về bằng gì hả chú?'),
    ],
    steps: [
      step({
        id: 'mo-tu-toi', label: 'Mở tủ cứu hộ trên đèo',
        hint: 'Dùng neo ở lối trên hoặc bệ nghỉ ở lối dưới. Cả hai đều tới tủ cứu hộ. Dọn Sói Băng rồi mở tủ.',
        width: 1060,
        platforms: [platform(157, 374, 94), platform(282, 319, 127), platform(487, 294, 131), platform(528, 389, 145)],
        hazards: [
          { type: 'wind', x: 259, y: 229, h: 113, w: 365 },
          { type: 'ice', x: 487, y: 285, h: 22, w: 131 },
        ],
        anchors: [anchor('neo-doc', 321, 276), anchor('neo-tren', 525, 253)],
        enemies: [enemy('wolf', 723, 44)], target: target(877), action: 'interact',
        done: [line('Hạ', 'Nhả được phanh rồi. An, khoan đi! Có hai người mắc giữa cầu kéo. Cậu thấy họ không?')],
      }),
      step({
        id: 'neo-chan', label: 'Neo dây cho hai công nhân qua',
        hint: 'Nhảy tránh đòn Dội băng. Dừng Tời Sừng Băng rồi đến cọc. Chờ cờ xanh mới tương tác để kéo dây.',
        platforms: [platform(184, 363, 161), platform(489, 312, 167)],
        hazards: [{ type: 'wind', x: 440, y: 254, h: 78, w: 215 }],
        anchors: [anchor('neo-cuu-ho', 500, 273)], enemies: [enemy('hoist', 581, 133)],
        target: target(775), action: 'signal',
        done: [line('Người công nhân', 'Tưởng hai anh em tôi phải mắc ở đó tới tối. Cảm ơn cậu. Từ vách gió, hạ sàn tời xuống là tới ngay cửa sườn.')],
      }),
      step({
        id: 'ha-san', label: 'Hạ sàn tới cửa sườn',
        hint: 'Tương tác ở cần tời để hạ sàn tới cửa sườn. Duy ở lại giữ cờ.',
        width: 1000, platforms: [platform(210, 359, 175), platform(485, 334, 194)],
        anchors: [anchor('vach-gio', 543, 285)], target: target(829), action: 'interact',
        done: [line('Hạ', 'Thấy cọc dưới kia không? Nước qua bậc thấp rồi. Cầu dưới chân đèn vẫn qua được, nhưng tới vạch trên là hết đường.')],
      }),
    ],
    outro: [
      line('Duy', 'Anh ở lại giữ cờ. Nếu anh mất dấu hai đứa thì sao?'),
      line('An', 'Anh cứ ở đầu cờ. Tới nơi bọn em sẽ báo lại. Chưa thấy bọn em đáp thì anh đừng kéo.'),
    ],
  },
  {
    id: 'mui-hai-au',
    name: 'Mũi Hải Âu',
    subtitle: 'Hải đăng giữa triều dâng',
    art: 'mui-hai-au',
    palette: { sky: '#ffc68f', hill: '#5e6d92', ground: '#3c405c', accent: '#ffe28e' },
    intro: [
      line('Dẫn truyện', 'Cửa dưới đã ngập. Sàn tời chỉ vừa một người sang cửa sườn bên phải. Dưới đó, cầu chính sắp chìm. Bệ cao bên trái còn khô, nhưng chưa có dây sang.'),
      line('Linh', 'An… cậu nghe tớ không? Tay tớ run quá. Tớ sợ không đỡ ông được lâu nữa.'),
      line('An', 'Tớ nghe. Tớ thấy cửa sườn rồi. Linh, chỉ tớ chỗ mắc dây.'),
      line('Linh', 'Tớ mở cửa sườn cho cậu. Nếu cầu dưới rung thì lùi ngay. Bên trái có bệ cao, mình còn mắc dây sang đó được.'),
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
          line('An', 'Tớ qua được sàn tời, nhưng ông đứng không vững. Linh, mình dìu ông xuống cầu được không?'),
          line('Hạ', 'An, đừng xuống! Nước tràn qua cầu rồi. Mắc dây sang bệ bên trái. Bên đó có chỗ cho ông nằm.'),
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
          line('Dẫn truyện', 'An đỡ ông gác đèn xuống bệ khô trước. Từ cửa sườn, Linh buộc nốt dây vào chốt rồi bám sang.'),
          line('An', 'Linh, nhìn tớ này. Nắm tay tớ!'),
          line('Dẫn truyện', 'Linh vừa lên bệ thì chốt cửa bật tung. Cả hai kéo sợi dây rơi lên. Họ đã ra khỏi phòng đèn, nhưng bệ đá vẫn cách bờ.', 'breaking-latch'),
        ],
      }),
      step({
        id: 'noi-hai-bo', label: 'Nối Hai Bờ',
        hint: 'Móc vòng ngoài trước, rồi đến vòng gần đèn. Tới cọc bờ và dùng Chiêu khi hai đầu báo xanh.',
        width: 1110,
        platforms: [platform(206, 370, 160), platform(478, 330, 156), platform(707, 371, 174)],
        anchors: [anchor('vong-ngoai', 310, 322), anchor('vong-den', 552, 285)],
        target: target(935), action: 'special',
        done: [
          line('Linh', 'Hai ngắn, một dài. Tớ ở ngay đây, An. Đầu dây bên này căng rồi.'),
          line('Hạ', 'Dây đã qua vòng đèn. Bên này cọc chắc rồi! Cờ anh Duy cũng xanh kìa.'),
          line('Dẫn truyện', 'Hai đầu cùng báo xanh. An đưa Linh và ông gác đèn qua bờ, rồi thắp đèn ở bến trú.'),
        ],
      }),
    ],
    outro: [
      line('Kha', 'Tôi cứ nghĩ khóa được cổng là giữ được an toàn. Hóa ra chính tôi để mọi người mắc lại bên kia.'),
      line('Hạ', 'Mai chú mang sổ ra bến nhé. Ai bị giữ lại cũng cần biết vì sao và còn lối nào để về.'),
      line('Linh', 'Tớ cứ sợ cậu lại lao qua cầu.'),
      line('An', 'Tớ cũng suýt lao qua. Rồi tớ nghe cậu, chờ cờ xanh.'),
      line('Linh', 'May quá. Cậu còn nợ tớ một chuyện chưa kể đấy.'),
    ],
  },
];

const weddingLine = (speaker, text) => ({ speaker, text, art: 'wedding' });

export const ENDING = [
  line('Đêm ấy', 'An và Linh mang sổ ghi nước ra bến. Hạ ghi giờ mở đường, Duy ký vào bản sửa. Kha cùng tổ thợ giao lại các chốt cho người giữ tuyến.'),
  line('Vài tuần sau', 'Linh ra cọc phà với hai túi thư. Thấy An tới, cô dúi túi nhẹ hơn vào tay cậu rồi nhích sang một bên.'),
  line('Linh', 'Giao thư xong, mình đi ăn chè nhé? Chỉ hai đứa thôi.'),
  line('An', 'Ừ, tớ cũng định rủ…'),
  line('Linh', 'Tớ nghe đây. Cậu định nói gì hôm tớ đi?'),
  line('An', 'Tớ tập nói câu này mãi. Linh, tớ yêu cậu.'),
  line('Linh', 'Tớ cũng yêu cậu, An. Chuyến sau, mình lại đi cùng nhau nhé?'),
  line('Vài tháng sau', 'Sau một vòng qua năm vùng, hai người lại về Bến Lạch. Trên bản đồ, cạnh quán chè và bến phà, Linh vẽ thêm căn nhà có mái hiên nhìn ra sông.'),
  line('An', 'Căn nhà này có chỗ phơi hai túi thư không?'),
  line('Linh', 'Có. Tớ đo cả mái hiên rồi.'),
  line('An', 'Tớ muốn sau mỗi chuyến, hai đứa lại về chung một nhà. Linh… cậu lấy tớ nhé?'),
  line('Linh', 'Ừ… tớ lấy cậu. Hôm nào cậu về trước, ghé mua hai bát chè nhé. Đợi tớ về rồi mình ăn cùng.'),
  weddingLine('Đám cưới ở Bến Lạch', 'Bà Năm đưa khách qua phà. Hạ mang đèn bến trú, Duy treo dải cờ Rừng Trúc. An và Linh vẫy chào mọi người rồi cùng bước lên phà.'),
  weddingLine('Linh', 'Lần này nhớ bảo tớ nếu cậu sợ.'),
  weddingLine('An', 'Ừ. Mình đi cùng nhau mà.'),
];
