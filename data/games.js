export const GAMES = [
  {
    id: "an-phieu-du",
    releasedAt: "2026-12-17",
    pendingRelease: true,
    title: "An Phiêu Du",
    description: "Móc dây vượt năm vùng và lần theo tín hiệu để cứu Linh trước khi nước lớn.",
    category: "action_fighting",
    href: "/games/an-phieu-du.html",
    cover: '<img class="game-thumb-img" src="/assets/images/games/an-phieu-du/cover.webp?v=2b450f1d695c" alt="" width="800" height="450" loading="lazy">',
  },
  {
    id: "tram-den-mua-nuoc",
    releasedAt: "2026-12-17",
    pendingRelease: true,
    title: "Trạm Đèn Mùa Nước",
    description: "Theo An qua vùng kênh mùa mưa. Móc dây, né đòn và thắp lại ba trạm đèn dẫn đường.",
    category: "action_fighting",
    href: "/games/tram-den-mua-nuoc.html",
    cover: '<img class="game-thumb-img" src="/assets/images/games/tram-den-mua-nuoc/cover-wide.webp?v=07187c9ab310" alt="" width="640" height="360" loading="lazy">',
  },
  {
    id: "an-kiem-tran-phong",
    releasedAt: "2026-12-11",
    pendingRelease: true,
    title: "Ấn Kiếm: Trấn Phong",
    description: "Đi qua ba hồi, nối đòn và chọn bí thuật đưa mảnh ấn trở về đỉnh núi.",
    category: "action_fighting",
    href: "/games/an-kiem-tran-phong.html",
    cover: `<img class="game-thumb-img" src="/assets/images/games/covers/an-kiem-tran-phong.svg?v=f0793f981e05" alt="" width="640" height="360" loading="lazy">`,
  },
  {
    id: "hung-mua",
    releasedAt: "2026-12-03T07:20:05+00:00",
    title: "Hứng mưa",
    description: "Di chuyển xô để hứng mưa và tránh tia sét trong 60 giây.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/hung-mua.html",
    cover: `
      <span class="hung-mua-cover">
        <i class="hung-mua-drop"></i><i class="hung-mua-drop"></i><i class="hung-mua-bolt"></i><i class="hung-mua-bucket"></i>
      </span>
    `,
  },
  {
    id: "keo-co",
    releasedAt: "2026-12-03T07:02:33+00:00",
    title: "Kéo co",
    description: "Kéo dây về phía đội bạn để thắng hai hiệp. Chọn bấm nhanh hoặc kéo theo nhịp, mỗi đợt chỉ cần một lần bấm.",
    category: "sports",
    legacyCategory: "Phản xạ",
    href: "/games/keo-co.html",
    cover: `
      <span class="keo-co-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "dao-vang",
    releasedAt: "2026-12-03T06:31:57+00:00",
    title: "Đào vàng",
    description: "Canh móc kéo vàng, pha lê và đá để đạt chỉ tiêu qua 3 lượt, mỗi lượt 45 giây. Có thể mua vật phẩm giữa các lượt.",
    category: "arcade_classic",
    legacyCategory: "Phản xạ",
    href: "/games/dao-vang.html",
    cover: `
      <img class="game-thumb-img" src="/assets/images/games/dao-vang-classic/cover.svg" alt="" width="320" height="220" loading="lazy">
    `,
  },
  {
    id: "tron-tim",
    listed: false,
    releasedAt: "2026-12-03T06:08:53+00:00",
    title: "Trốn tìm",
    description: "Đọc gợi ý và tìm đúng chỗ trốn trong 15 giây mỗi vòng.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/tron-tim.html",
    cover: `
      <span class="tron-tim-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "doan-nghe",
    listed: false,
    releasedAt: "2026-12-03T05:54:21+00:00",
    title: "Đoán nghề",
    description: "Đọc ba gợi ý và chọn đúng nghề trong 15 giây mỗi vòng.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/doan-nghe.html",
    cover: `
      <span class="doan-nghe-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "lac-xi-ngau",
    releasedAt: "2026-12-03T05:37:32+00:00",
    title: "Lắc xí ngầu",
    description: "Đoán tổng điểm của ba viên xí ngầu là Tài hay Xỉu trong 10 lượt.",
    category: "arcade_classic",
    legacyCategory: "May rủi",
    href: "/games/lac-xi-ngau.html",
    cover: `
      <span class="lac-xi-ngau-cover">
        <i class="lac-xi-ngau-die" data-face="2"></i><i class="lac-xi-ngau-die" data-face="5"></i><i class="lac-xi-ngau-die" data-face="4"></i>
      </span>
    `,
  },
  {
    id: "xoay-hinh",
    releasedAt: "2026-12-03T05:22:32+00:00",
    title: "Xoay hình",
    description: "Xoay từng mảnh của lưới 3×3 để ghép lại bức tranh phong cảnh.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/xoay-hinh.html",
    cover: `
      <span class="xoay-hinh-cover">
        <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "dem-sao",
    releasedAt: "2026-12-03T05:10:45+00:00",
    title: "Đếm sao",
    description: "Đếm số sao trước khi bầu trời tối đi và thử trí nhớ qua 10 vòng.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/dem-sao.html",
    cover: `
      <span class="dem-sao-cover">
        <i></i><i></i><i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "go-phim",
    releasedAt: "2026-12-03T04:54:56+00:00",
    title: "Gõ phím",
    description: "Gõ hoặc chạm vào chữ cái đang rơi trước khi chúng chạm đáy trong ván chơi 60 giây.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/go-phim.html",
    cover: `
      <span class="go-phim-cover">
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "go-trong",
    releasedAt: "2026-12-03T04:40:11+00:00",
    title: "Gõ trống",
    description: "Gõ nốt đúng nhịp trên bốn làn. Luyện chậm có đếm nhịp vào hoặc thử thách 10 lượt tăng tốc.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/go-trong.html",
    cover: `
      <span class="go-trong-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "dap-bong-bong",
    releasedAt: "2026-12-03T04:20:18+00:00",
    title: "Đập bong bóng",
    description: "Đập bong bóng thường và bong bóng vàng, tránh bong bóng gai trong 60 giây.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/dap-bong-bong.html",
    cover: `
      <span class="dap-bong-bong-cover">
        <i></i><i data-kind="gold"></i><i data-kind="spiky"></i><i></i>
      </span>
    `,
  },
  {
    id: "doan-mau",
    releasedAt: "2026-12-03T04:05:29+00:00",
    title: "Đoán màu",
    description: "Chọn màu mực của từ đang hiện trong mười vòng đếm ngược.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/doan-mau.html",
    cover: `
      <span class="doan-mau-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "xep-bong",
    releasedAt: "2026-12-03T03:51:08+00:00",
    title: "Xếp bóng",
    description: "Chuyển bóng giữa sáu ống để gom những quả cùng màu vào từng ống.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/xep-bong.html",
    cover: `
      <span class="xep-bong-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "nem-bong-ro",
    releasedAt: "2026-12-03T03:42:45+00:00",
    title: "Ném bóng rổ",
    description: "Chỉnh góc và lực để ném bóng vào rổ từ nhiều vị trí trong 10 lượt.",
    category: "sports",
    legacyCategory: "Phản xạ",
    href: "/games/nem-bong-ro.html",
    cover: `
      <span class="nem-bong-ro-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "tim-so-khac",
    releasedAt: "2026-12-03T03:32:42+00:00",
    title: "Tìm số khác",
    description: "Tìm số khác trong lưới 5×5 trước khi hết 15 giây mỗi vòng.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/tim-so-khac.html",
    cover: `
      <span class="tim-so-khac-cover">
        <i></i><i></i><i></i><i></i><i></i>
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "hung-sao",
    releasedAt: "2026-12-03T03:22:10+00:00",
    title: "Hứng sao",
    description: "Di chuyển giỏ để hứng sao và tránh đá rơi trong 60 giây.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/hung-sao.html",
    cover: `
      <span class="hung-sao-cover">
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "xep-chu",
    releasedAt: "2026-12-03T03:07:40+00:00",
    title: "Xếp chữ",
    description: "Xếp từ tiếng Việt từ bảy chữ cái và ghi điểm trong 60 giây.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/xep-chu.html",
    cover: `
      <span class="xep-chu-cover">
        <i data-letter="X"></i><i data-letter="Ế"></i><i data-letter="P"></i>
        <i data-letter="C"></i><i data-letter="H"></i><i data-letter="Ữ"></i>
      </span>
    `,
  },
  {
    id: "dem-nhanh",
    listed: false,
    releasedAt: "2026-12-03T02:50:36+00:00",
    title: "Đếm nhanh",
    description: "Đếm đồ vật và chọn đáp án đúng trong 10 giây mỗi câu.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/dem-nhanh.html",
    cover: `
      <span class="dem-nhanh-cover">
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "nhay-lo-co",
    releasedAt: "2026-12-03T02:34:48+00:00",
    title: "Nhảy lò cò",
    description: "Canh nhịp nhảy qua ô trống và chướng ngại để đi xa nhất có thể.",
    category: "arcade_classic",
    legacyCategory: "Phản xạ",
    href: "/games/nhay-lo-co.html",
    cover: `
      <span class="nhay-lo-co-cover">
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "noi-sao",
    releasedAt: "2026-12-03T02:11:05+00:00",
    title: "Nối sao",
    description: "Bấm các ngôi sao theo thứ tự tăng dần để nối 5 chòm sao trong 90 giây.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/noi-sao.html",
    cover: `
      <span class="noi-sao-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "phi-ngua",
    releasedAt: "2026-12-03T01:56:11+00:00",
    title: "Phi ngựa",
    description: "Giữ nhịp phi nước đại và nhảy qua rào để lập kỷ lục quãng đường.",
    category: "sports",
    legacyCategory: "Đua",
    href: "/games/phi-ngua.html",
    cover: `
      <span class="phi-ngua-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "tim-bi-nang",
    releasedAt: "2026-12-03T01:47:02+00:00",
    title: "Tìm bi nặng",
    description: "Dùng tối đa hai lần cân để tìm viên bi nặng hơn trong chín viên bi.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/tim-bi-nang.html",
    cover: `
      <span class="tim-bi-nang-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "noi-ong",
    releasedAt: "2026-12-03T01:30:39+00:00",
    title: "Nối ống",
    description: "Xoay các đoạn ống để dẫn nước từ nguồn đến đích trong 60 giây.",
    category: "thinking",
    legacyCategory: "Xếp hình",
    href: "/games/noi-ong.html",
    cover: `
      <span class="noi-ong-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "ban-bong-bay",
    releasedAt: "2026-12-03T01:19:10+00:00",
    title: "Bắn bóng bay",
    description: "Bắn bóng bay để ghi điểm và tránh bom trong 60 giây.",
    category: "shooting",
    legacyCategory: "Phản xạ",
    href: "/games/ban-bong-bay.html",
    cover: `
      <span class="ban-bong-bay-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "tim-kho-bau",
    releasedAt: "2026-12-03T01:09:41+00:00",
    title: "Tìm kho báu",
    description: "Dựa vào gợi ý nóng, ấm, lạnh để tìm năm rương kho báu trên lưới 8 × 8.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/tim-kho-bau.html",
    cover: `
      <span class="tim-kho-bau-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "bat-buom",
    releasedAt: "2026-12-03T00:58:07+00:00",
    title: "Bắt bướm",
    description: "Bắt bướm ghi điểm và tránh chạm vào ong trong 60 giây.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/bat-buom.html",
    cover: `
      <span class="bat-buom-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "nho-hinh",
    releasedAt: "2026-12-03T00:40:53+00:00",
    title: "Nhớ hình",
    description: "Ghi nhớ vị trí các hình rồi lật thẻ để tìm đủ tám cặp trước khi hết giờ.",
    category: "thinking",
    legacyCategory: "Trí nhớ",
    href: "/games/nho-hinh.html",
    cover: `
      <span class="nho-hinh-cover">
        <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "xep-domino",
    releasedAt: "2026-12-03T00:14:48+00:00",
    title: "Xếp domino",
    description: "Nối các đầu domino có cùng số chấm và đánh hết quân trước máy.",
    category: "thinking",
    legacyCategory: "Xếp hình",
    href: "/games/xep-domino.html",
    cover: `
      <span class="xep-domino-cover">
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "doan-hinh",
    releasedAt: "2026-12-02T23:47:53+00:00",
    title: "Đoán hình",
    description: "Nhìn từng mảnh ghép hiện ra và đoán hình trong 15 giây để ghi điểm.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/doan-hinh.html",
    cover: `
      <span class="doan-hinh-cover">
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "nhay-day",
    releasedAt: "2026-12-02T23:35:34+00:00",
    title: "Nhảy dây",
    description: "Canh lúc dây chạm đất để nhảy qua, ghi điểm và theo kịp nhịp dây ngày càng nhanh.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/nhay-day.html",
    cover: `
      <span class="nhay-day-cover">
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "noi-chu",
    releasedAt: "2026-12-02T23:23:18+00:00",
    title: "Nối chữ",
    description: "Nối từ tiếng Việt theo chữ cái cuối và ghi điểm trong 10 lượt, mỗi lượt 20 giây.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/noi-chu.html",
    cover: `
      <span class="noi-chu-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "chat-trai-cay",
    releasedAt: "2026-12-02T23:08:01+00:00",
    title: "Chặt trái cây",
    description: "Vuốt chém trái cây đang bay và tránh bom để ghi điểm trong 60 giây.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/chat-trai-cay.html",
    cover: `
      <span class="chat-trai-cay-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "tim-diem-khac",
    releasedAt: "2026-12-02T22:54:08+00:00",
    title: "Tìm điểm khác",
    description: "So sánh hai bức tranh và tìm đủ năm điểm khác nhau trong 90 giây.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/tim-diem-khac.html",
    cover: `
      <span class="tim-diem-khac-cover">
        <i></i><i></i>
      </span>
    `,
  },
  {
    id: "o-an-quan",
    releasedAt: "2026-12-02T22:30:45+00:00",
    title: "Ô ăn quan",
    description: "Chọn hướng rải, ăn quân qua ô trống và tính đường bổ sung dân để ghi nhiều điểm hơn máy.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/o-an-quan.html",
    cover: `
      <span class="o-an-quan-cover">
        <i></i><i></i><i></i><i></i><i></i><i></i>
        <i></i><i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "cau-ca",
    releasedAt: "2026-12-02T22:19:44+00:00",
    title: "Câu cá",
    description: "Canh lúc phao chìm để câu cá và ghi nhiều điểm nhất trong 10 lượt.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/cau-ca.html",
    cover: `
      <span class="cau-ca-cover">
        <i class="cau-ca-float"></i><i class="cau-ca-fish"></i><i class="cau-ca-fish" data-kind="gold"></i><i class="cau-ca-fish" data-kind="rare"></i>
      </span>
    `,
  },
  {
    id: "thap-ha-noi",
    releasedAt: "2026-12-02T22:02:53+00:00",
    title: "Tháp Hà Nội",
    description: "Chuyển bốn đĩa từ cọc trái sang cọc phải mà không đặt đĩa lớn lên đĩa nhỏ.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/thap-ha-noi.html",
    cover: `
      <span class="thap-ha-noi-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "tim-chu",
    releasedAt: "2026-12-02T21:54:52+00:00",
    title: "Tìm chữ",
    description: "Tìm từ tiếng Việt trên ba bàn 8×8, từ hàng thẳng đến chữ chéo và ngược. Dùng một gợi ý nếu cần, đổi lại mất 15 giây.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/tim-chu.html",
    cover: `
      <span class="tim-chu-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "doan-so",
    releasedAt: "2026-12-02T21:44:55+00:00",
    title: "Đoán số",
    description: "Tìm số bí mật từ 1 đến 100 trong 7 lượt dựa vào gợi ý cao hơn hoặc thấp hơn.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/doan-so.html",
    cover: `
      <span class="doan-so-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "nem-phi-tieu",
    releasedAt: "2026-12-02T21:36:47+00:00",
    title: "Ném phi tiêu",
    description: "Canh lúc bia chạy ngang qua tâm ngắm để ghi điểm trong 10 lượt ném.",
    category: "sports",
    legacyCategory: "Phản xạ",
    href: "/games/nem-phi-tieu.html",
    cover: `
      <span class="nem-phi-tieu-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "oan-tu-ti",
    releasedAt: "2026-12-02T21:05:37+00:00",
    title: "Oẳn tù tì",
    description: "Chọn Búa, Kéo hoặc Bao trong 3 giây để đấu với máy và nối chuỗi thắng.",
    category: "fun",
    legacyCategory: "Phản xạ",
    href: "/games/oan-tu-ti.html",
    cover: `
      <span class="oan-tu-ti-cover">
        <i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "xep-mau",
    releasedAt: "2026-12-02T20:58:42+00:00",
    title: "Xếp màu",
    description: "Chuyển bóng giữa các ống để gom màu với ít nước đi nhất.",
    category: "thinking",
    legacyCategory: "Xếp hình",
    href: "/games/xep-mau.html",
    cover: `
      <span class="xep-mau-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "tinh-nhanh",
    releasedAt: "2026-12-02T20:51:09+00:00",
    title: "Tính nhanh",
    description: "Tính nhẩm các phép cộng, trừ và nhân trong 10 giây mỗi câu để lập kỷ lục.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/tinh-nhanh.html",
    cover: `
      <span class="tinh-nhanh-cover">
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "do-vui",
    releasedAt: "2026-12-02T20:38:56+00:00",
    title: "Đố vui",
    description: "Vượt 15 câu đố tiếng Việt từ dễ đến khó. Cân nhắc quyền trợ giúp, mốc an toàn và lúc dừng để giữ điểm.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/do-vui.html",
    cover: `
      <span class="do-vui-cover">
        <i></i><i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "noi-ba",
    releasedAt: "2026-12-02T20:31:23+00:00",
    title: "Nối ba",
    description: "Đổi chỗ các ô kề nhau để nối ba ô cùng màu trở lên và ghi điểm trong 90 giây.",
    category: "thinking",
    legacyCategory: "Xếp hình",
    href: "/games/noi-ba.html",
    cover: `
      <span class="noi-ba-cover">
        <i data-color="0"></i><i data-color="2"></i><i data-color="4"></i><i data-color="1"></i>
        <i data-color="2"></i><i data-color="2"></i><i data-color="2"></i><i data-color="5"></i>
        <i data-color="3"></i><i data-color="4"></i><i data-color="1"></i><i data-color="0"></i>
      </span>
    `,
  },
  {
    id: "doan-chu",
    releasedAt: "2026-12-02T20:20:07+00:00",
    title: "Đoán chữ",
    description: "Đoán từ tiếng Việt gồm 5 chữ cái trong 6 lượt dựa vào màu gợi ý.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/doan-chu.html",
    cover: `
      <span class="doan-chu-cover">
        <i>N</i><i>G</i><i>H</i><i>E</i><i>O</i>
        <i>T</i><i>H</i><i>A</i><i>N</i><i>G</i>
      </span>
    `,
  },
  {
    id: "bat-bong",
    releasedAt: "2026-12-02T20:07:45+00:00",
    title: "Bắt bóng",
    description: "Di chuyển giỏ để hứng bóng ghi điểm và né bom khi bóng rơi ngày càng nhanh.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/bat-bong.html",
    cover: `
      <span class="bat-bong-cover">
        <i></i><i></i><i></i><i></i>
      </span>
    `,
  },
  {
    id: "nho-so",
    releasedAt: "2026-12-02T19:55:23+00:00",
    title: "Nhớ số",
    description: "Ghi nhớ dãy số rồi nhập lại đúng thứ tự khi dãy dài thêm qua mỗi vòng.",
    category: "thinking",
    legacyCategory: "Trí nhớ",
    href: "/games/nho-so.html",
    cover: `
      <span class="nho-so-cover">
        <i>7</i><i>0</i><i>4</i>
      </span>
    `,
  },
  {
    id: "truot-so",
    releasedAt: "2026-12-02T18:57:07+00:00",
    title: "Trượt số",
    description: "Trượt các ô trên lưới 4×4 để xếp đúng thứ tự từ 1 đến 15 với ít bước nhất.",
    category: "thinking",
    legacyCategory: "Xếp hình",
    href: "/games/truot-so.html",
    cover: `
      <span class="truot-so-cover">
        <i>1</i><i>2</i><i>3</i><i>4</i>
        <i>5</i><i>6</i><i>7</i><i>8</i>
        <i>9</i><i>10</i><i>11</i><i>12</i>
        <i>13</i><i>14</i><i></i><i>15</i>
      </span>
    `,
  },
  {
    id: "nhay-vuot",
    releasedAt: "2026-12-02T18:47:23+00:00",
    title: "Nhảy vượt",
    description: "Canh nhịp nhảy qua chướng ngại vật và chạy xa nhất có thể khi tốc độ tăng dần.",
    category: "arcade_classic",
    legacyCategory: "Phản xạ",
    href: "/games/nhay-vuot.html",
    cover: `
      <span class="nhay-vuot-cover"><i></i><i></i><i></i></span>
    `,
  },
  {
    id: "dua-xe",
    releasedAt: "2026-12-02T18:40:18+00:00",
    title: "Đua xe",
    description: "Lái xe qua ba làn đường, né chướng ngại và nhặt xu để tăng điểm và tăng tốc.",
    category: "driving_racing",
    legacyCategory: "Phản xạ",
    href: "/games/dua-xe.html",
    cover: `
      <span class="dua-xe-cover"><i></i><i></i><i></i></span>
    `,
  },
  {
    id: "me-cung",
    releasedAt: "2026-12-02T18:30:09+00:00",
    title: "Mê cung",
    description: "Tìm đường ra khỏi mê cung và thử phá kỷ lục thời gian ở từng độ khó.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/me-cung.html",
    cover: `
      <span class="me-cung-cover"><i></i><i></i><i></i><i></i><i></i></span>
    `,
  },
  {
    id: "xay-thap",
    releasedAt: "2026-12-02T18:17:23+00:00",
    title: "Xếp tháp",
    description: "Canh đúng lúc thả từng khối để xây tháp cao nhất có thể.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/xay-thap.html",
    cover: `
      <span class="xay-thap-cover"><i></i><i></i><i></i><i></i></span>
    `,
  },
  {
    id: "simon",
    releasedAt: "2026-12-02T18:07:12+00:00",
    title: "Simon",
    description: "Ghi nhớ và lặp lại dãy màu và âm thanh dài dần qua từng vòng.",
    category: "thinking",
    legacyCategory: "Trí nhớ",
    href: "/games/simon.html",
    cover: `
      <span class="simon-cover"><i data-color="green"></i><i data-color="red"></i><i data-color="yellow"></i><i data-color="blue"></i></span>
    `,
  },
  {
    id: "dap-chuot",
    releasedAt: "2026-12-02T18:01:14+00:00",
    title: "Đập chuột",
    description: "Đập chuột khi chúng trồi lên khỏi lỗ và ghi càng nhiều điểm càng tốt trong 30 giây.",
    category: "skill",
    legacyCategory: "Phản xạ",
    href: "/games/dap-chuot.html",
    cover: `
      <span class="dap-chuot-cover">
        <i class="dap-chuot-hole"></i>
        <i class="dap-chuot-hole" data-mole="normal"><span class="dap-chuot-mole-window"><span class="dap-chuot-mole"></span></span></i>
        <i class="dap-chuot-hole"></i>
        <i class="dap-chuot-hole"></i>
        <i class="dap-chuot-hole"></i>
        <i class="dap-chuot-hole" data-mole="gold"><span class="dap-chuot-mole-window"><span class="dap-chuot-mole"></span></span></i>
      </span>
    `,
  },
  {
    id: "co-caro",
    releasedAt: "2026-12-02T17:52:00+00:00",
    title: "Cờ caro",
    description: "Đấu với máy trên bàn 15×15 và xếp năm quân liên tiếp để thắng.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/co-caro.html",
    cover: `
      <span class="co-caro-cover"><i>O</i><i>X</i><i>X</i><i>X</i><i>X</i><i>X</i><i>O</i></span>
    `,
  },
  {
    id: "sudoku",
    releasedAt: "2026-12-02T17:45:00+00:00",
    title: "Sudoku",
    description: "Điền số từ 1 đến 9 sao cho mỗi hàng, cột và khối 3×3 đều đủ chín số.",
    category: "thinking",
    legacyCategory: "Trí tuệ",
    href: "/games/sudoku.html",
    cover: `
      <span class="sudoku-cover"><i>5</i><i>7</i><i>3</i><i>9</i><i>2</i><i>4</i></span>
    `,
  },
  {
    id: "ban-gach",
    releasedAt: "2026-12-02T17:37:55+00:00",
    title: "Bắn gạch",
    description: "Đỡ bóng bằng thanh trượt để phá hết gạch trên màn.",
    category: "arcade_classic",
    legacyCategory: "Phản xạ",
    href: "/games/ban-gach.html",
    cover: `
      <span class="ban-gach-cover"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
    `,
  },
  {
    id: "flappy",
    releasedAt: "2026-12-02T17:21:30+00:00",
    title: "Flappy",
    description: "Chạm hoặc nhấn phím để bay qua khe ống, càng bay xa càng khó.",
    category: "arcade_classic",
    legacyCategory: "Phản xạ",
    href: "/games/flappy.html",
    cover: `
      <span class="flappy-cover"><i></i><i></i><i></i></span>
    `,
  },
  {
    id: "do-min",
    releasedAt: "2026-12-02T17:11:06+00:00",
    title: "Dò mìn",
    description: "Mở các ô an toàn, tránh mìn và cắm cờ để đánh dấu những ô nghi có mìn.",
    category: "arcade_classic",
    legacyCategory: "Trí tuệ",
    href: "/games/do-min.html",
    cover: `
      <span class="mine-cover"><i></i><i>1</i><i>⚑</i><i></i><i></i><i>2</i><i>1</i><i></i><i>1</i><i>⚑</i><i></i><i></i></span>
    `,
  },
  {
    id: "snake",
    releasedAt: "2026-11-27T23:17:48+07:00",
    title: "Rắn săn mồi",
    description: "Điều khiển rắn ăn mồi để dài ra, càng ăn nhiều điểm càng cao — đừng cắn phải chính mình.",
    category: "arcade_classic",
    legacyCategory: "Phản xạ",
    href: "/games/snake.html",
    cover: `
      <span class="cover-grid"><span class="cover-tail"></span><span class="cover-head"></span><span class="cover-food"></span></span>
      <img class="game-thumb-img" src="/assets/images/games/snake.webp" alt="" width="1254" height="1254" loading="lazy" onerror="this.remove()">
    `,
  },
  {
    id: "memory",
    releasedAt: "2026-11-30T10:05:17+00:00",
    title: "Lật thẻ nhớ",
    description: "Lật hai thẻ một lúc để tìm 8 cặp hình giống nhau, càng ít lượt và càng nhanh càng tốt.",
    category: "thinking",
    legacyCategory: "Trí nhớ",
    href: "/games/memory.html",
    cover: `
      <span class="memory-cover"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
      <img class="game-thumb-img" src="/assets/images/games/memory.webp" alt="" width="1254" height="1254" loading="lazy" onerror="this.remove()">
    `,
  },
  {
    id: "2048",
    releasedAt: "2026-11-30T10:05:17+00:00",
    title: "2048",
    description: "Trượt các ô số để ghép hai số giống nhau thành số lớn hơn, chạm mốc 2048 để thắng.",
    category: "thinking",
    legacyCategory: "Xếp số",
    href: "/games/2048.html",
    cover: `
      <span class="tile-cover"><i>2</i><i>4</i><i>8</i><i>16</i></span>
      <img class="game-thumb-img" src="/assets/images/games/2048.webp" alt="" width="1254" height="1254" loading="lazy" onerror="this.remove()">
    `,
  },
  {
    id: "tetris",
    releasedAt: "2026-11-30T12:07:39+00:00",
    title: "Tetris",
    description: "Xếp các khối rơi thành hàng ngang đầy để xóa hàng và ghi điểm, đừng để khối chạm nóc.",
    category: "arcade_classic",
    legacyCategory: "Xếp hình",
    href: "/games/tetris.html",
    cover: `
      <span class="tetris-cover"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
      <img class="game-thumb-img" src="/assets/images/games/tetris.webp" alt="" width="1254" height="1254" loading="lazy" onerror="this.remove()">
    `,
  },
  {
    id: "noi-cap",
    releasedAt: "2026-12-12",
    pendingRelease: true,
    title: "Nối Linh Thú",
    description: "Nối hai linh thú giống nhau qua tối đa hai góc, theo quân dồn qua chín bàn và giữ đủ lượt đổi cho chặng cuối.",
    category: "thinking",
    href: "/games/noi-linh-thu.html",
    cover: `<img class="game-thumb-img" src="/assets/images/games/covers/noi-cap.svg?v=392a301ff256" alt="" width="640" height="360" loading="lazy">`,
  },
];

// Unlisted games retain their metadata, direct links and records but aren't promoted.
export const LISTED_GAMES = GAMES.filter(game => game.listed !== false);
