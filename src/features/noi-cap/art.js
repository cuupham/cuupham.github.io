const BASE = '/assets/games/noi-cap/';
const TITLES = [
  [
    "Hồ ly",
    "Hồ ly"
  ],
  [
    "Cú nguyệt",
    "Cú"
  ],
  [
    "Rùa đá",
    "Rùa"
  ],
  [
    "Ngư đăng",
    "Ngư"
  ],
  [
    "Mặt nạ giấy",
    "Mặt nạ"
  ],
  [
    "Linh nấm",
    "Nấm"
  ],
  [
    "Mắt nguyệt",
    "Nguyệt"
  ],
  [
    "Công lam",
    "Công"
  ],
  [
    "Hạc giấy",
    "Hạc"
  ],
  [
    "Cá đuối",
    "Đuối"
  ],
  [
    "Lồng đèn",
    "Đèn"
  ],
  [
    "Tinh thạch",
    "Thạch"
  ],
  [
    "Dơi đêm",
    "Dơi"
  ],
  [
    "Lộc non",
    "Hươu"
  ],
  [
    "Mèo chuông",
    "Mèo"
  ],
  [
    "Hỏa khuyển",
    "Khuyển"
  ],
  [
    "Thỏ mây",
    "Thỏ"
  ],
  [
    "Kỳ lân",
    "Kỳ lân"
  ],
  [
    "Long mây",
    "Long"
  ],
  [
    "Mây sét",
    "Mây"
  ],
  [
    "Cua triều",
    "Cua"
  ],
  [
    "Ốc ngọc",
    "Ốc"
  ],
  [
    "Mực đèn",
    "Mực"
  ],
  [
    "Sứa mờ",
    "Sứa"
  ],
  [
    "Nhện dạ",
    "Nhện"
  ],
  [
    "Bướm sao",
    "Bướm"
  ],
  [
    "Bọ sừng",
    "Bọ"
  ],
  [
    "Chuồn kim",
    "Chuồn"
  ],
  [
    "Ấm trà",
    "Ấm"
  ],
  [
    "Chuông gió",
    "Chuông"
  ],
  [
    "Quạt lửa",
    "Quạt"
  ],
  [
    "Gấu núi",
    "Gấu"
  ],
  [
    "Mầm rừng",
    "Mầm"
  ],
  [
    "Tê tê",
    "Tê tê"
  ],
  [
    "Sao băng",
    "Sao"
  ],
  [
    "Sói băng",
    "Sói"
  ]
];

/** Tile types use the engine's 1..36 domain. Zero is never a tile. */
export const TILE_ART = Object.freeze(TITLES.map(([name, short], index) => {
  const number = index + 1;
  const src = BASE + 'tile-' + String(number).padStart(2, '0') + '.svg';
  return Object.freeze({ number, name, short, src });
}));

export const getTileArt = number => Number.isInteger(number) ? TILE_ART[number - 1] ?? null : null;

export const NOI_CAP_SOUNDS = Object.freeze({
  select: BASE + 'select.wav',
  link: BASE + 'link.wav',
  miss: BASE + 'miss.wav',
  clear: BASE + 'clear.wav',
});
