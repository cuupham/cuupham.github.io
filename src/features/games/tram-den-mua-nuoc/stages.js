export const STAGES = [
  {
    id: 'ben-phao', name: 'Bến phao', subtitle: 'Đèn dẫn luồng đã tắt', width: 2380, ground: 462,
    palette: ['#213650', '#56718a', '#e8ad65'],
    checkpoints: {entry: 100, mid: 1110, boss: 1840},
    gates: [
      {id: 'practice', start: 365, end: 725, enemies: [['phao', 610]]},
      {id: 'berth', start: 790, end: 1040, enemies: [['phao', 938], ['phao', 1014]]},
      {id: 'barge', start: 1340, end: 1720, enemies: [['vit', 1560], ['phao', 1640]]},
    ],
    platforms: [
      {x: 242, y: 379, w: 178, h: 19},
      {x: 492, y: 321, w: 158, h: 19},
      {x: 745, y: 370, w: 104, h: 19},
      {x: 1135, y: 369, w: 170, h: 19},
      {x: 1365, y: 316, w: 150, h: 19},
      {x: 1700, y: 379, w: 82, h: 19},
      {x: 1920, y: 374, w: 125, h: 19},
      {x: 2150, y: 353, w: 95, h: 19},
    ],
    anchors: [
      {id: 'welcome', x: 462, y: 269}, {id: 'barge', x: 1408, y: 253},
      {id: 'boss-left', x: 1980, y: 312}, {id: 'boss-right', x: 2188, y: 289},
    ],
    pickups: [
      {id: 'barge-oil', type: 'oil', x: 1439, y: 316},
      {id: 'berth-battery', type: 'battery', x: 1220, y: 369},
    ],
    hazards: [],
    boss: {type: 'toi', name: 'Tời Kênh', hp: 180, x: 2160, start: 1880},
    lamp: 2323,
  },
  {
    id: 'cong-hai-tang', name: 'Cống hai tầng', subtitle: 'Con nước đổi dòng', width: 2670, ground: 462,
    palette: ['#123d49', '#547a7b', '#f4aa61'],
    checkpoints: {entry: 100, mid: 1145, boss: 2080},
    gates: [
      {id: 'sluice', start: 275, end: 618, enemies: [['xe', 520], ['phao', 583]]},
      {id: 'pumps', start: 735, end: 1090, enemies: [['vit', 960], ['phao', 1000]]},
      {id: 'crown', start: 1470, end: 1940, enemies: [['vit', 1770], ['xe', 1830], ['phao', 1900]]},
    ],
    platforms: [
      {x: 211, y: 377, w: 145, h: 20},
      {x: 433, y: 331, w: 192, h: 20},
      {x: 715, y: 376, w: 135, h: 20},
      {x: 990, y: 331, w: 166, h: 20},
      {x: 1270, y: 380, w: 155, h: 20},
      {x: 1495, y: 323, w: 196, h: 20},
      {x: 1790, y: 373, w: 138, h: 20},
      {x: 2150, y: 370, w: 150, h: 20},
      {x: 2425, y: 348, w: 132, h: 20},
    ],
    anchors: [
      {id: 'sluice', x: 501, y: 272}, {id: 'pumps', x: 1015, y: 268},
      {id: 'crown', x: 1545, y: 257}, {id: 'boss-left', x: 2230, y: 310},
      {id: 'boss-right', x: 2485, y: 286},
    ],
    pickups: [
      {id: 'sluice-oil', type: 'oil', x: 797, y: 376},
      {id: 'crown-battery', type: 'battery', x: 1605, y: 323},
    ],
    hazards: [{x: 1190, w: 215, period: 4.6, offset: 1, damage: 13}],
    boss: {type: 'cong', name: 'Cửa Cống Nổi', hp: 230, x: 2440, start: 2120},
    lamp: 2610,
  },
  {
    id: 'tram-cuoi', name: 'Trạm đèn cuối', subtitle: 'Đưa ánh sáng về kênh', width: 2820, ground: 462,
    palette: ['#17233c', '#5c5882', '#ffd685'],
    checkpoints: {entry: 100, mid: 1235, boss: 2220},
    gates: [
      {id: 'approach', start: 270, end: 675, enemies: [['vit', 537], ['xe', 600]]},
      {id: 'works', start: 780, end: 1180, enemies: [['phao', 995], ['xe', 1040], ['vit', 1115]]},
      {id: 'tower', start: 1540, end: 2100, enemies: [['phao', 1780], ['xe', 1870], ['vit', 1950], ['phao', 2040]]},
    ],
    platforms: [
      {x: 223, y: 372, w: 163, h: 21},
      {x: 471, y: 317, w: 144, h: 21},
      {x: 718, y: 369, w: 156, h: 21},
      {x: 985, y: 321, w: 172, h: 21},
      {x: 1286, y: 371, w: 146, h: 21},
      {x: 1498, y: 316, w: 152, h: 21},
      {x: 1740, y: 355, w: 172, h: 21},
      {x: 2050, y: 376, w: 112, h: 21},
      {x: 2310, y: 371, w: 132, h: 21},
      {x: 2560, y: 340, w: 124, h: 21},
    ],
    anchors: [
      {id: 'approach', x: 522, y: 253}, {id: 'works', x: 1048, y: 258},
      {id: 'tower', x: 1554, y: 251}, {id: 'left-girder', x: 1810, y: 294},
      {id: 'boss-left', x: 2369, y: 308}, {id: 'boss-right', x: 2605, y: 276},
    ],
    pickups: [
      {id: 'tower-oil', type: 'oil', x: 1360, y: 371},
      {id: 'tower-battery', type: 'battery', x: 1590, y: 316},
    ],
    hazards: [{x: 1278, w: 170, period: 4.2, offset: 0.1, damage: 15}],
    boss: {type: 'den', name: 'Đèn Lệch Dòng', hp: 320, x: 2558, start: 2280},
    lamp: 2760,
  },
];

export const ENEMY_TYPES = {
  phao: {name: 'Phao Kẹp', hp: 30, damage: 10, w: 54, h: 44, reach: 112, speed: 94, delay: 0.35, recover: 0.63, active: 0.18},
  vit: {name: 'Vịt Đồng', hp: 42, damage: 9, w: 44, h: 68, reach: 198, speed: 85, delay: 0.55, recover: 0.74, active: 0.22},
  xe: {name: 'Xe Gạt', hp: 70, damage: 16, w: 74, h: 55, reach: 106, speed: 70, delay: 0.48, recover: 0.68, active: 0.19, armor: 2},
};

export const HERO_MOVES = [
  {damage: 10, startup: 0.09, active: 0.08, recover: 0.16, reach: 99},
  {damage: 12, startup: 0.095, active: 0.09, recover: 0.17, reach: 105},
  {damage: 18, startup: 0.14, active: 0.11, recover: 0.25, reach: 125},
];

export const UPGRADES = [
  [{id: 'light_spool', name: 'Cuộn dây nhẹ', text: 'Móc tốn 15 khí.'},
   {id: 'heavy_staff', name: 'Tay gậy nặng', text: 'Đòn thứ ba mạnh thêm 4.'}],
  [{id: 'reserve_cell', name: 'Pin bền', text: 'Bắt đầu mỗi mốc với thêm 10 khí.'},
   {id: 'guard_sole', name: 'Đế chắn', text: 'Thêm 80 ms bảo hộ sau khi trúng đòn.'}],
];
