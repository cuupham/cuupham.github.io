// Angles are relative to down, and the first three rounds are deliberately
// hand arranged. These are new layouts, not imported level data.
export const WORLD = Object.freeze({ width: 800, height: 520, pivotX: 400, pivotY: 124 });
export const ROUND_SECONDS = 60;
export const MAX_ANGLE = 68 * Math.PI / 180;

const item = (family, name, radius, weight, value) => Object.freeze({ family, name, radius, weight, value });
export const ITEM_TYPES = Object.freeze({
  goldSmall: item('gold', 'Vàng nhỏ', 13, 1, 50),
  goldMedium: item('gold', 'Vàng vừa', 21, 2.2, 100),
  goldLarge: item('gold', 'Vàng lớn', 31, 4.1, 250),
  goldGiant: item('gold', 'Vàng khổng lồ', 41, 6.4, 500),
  rockSmall: item('rock', 'Đá nhỏ', 20, 4.7, 11),
  rockLarge: item('rock', 'Đá lớn', 37, 8.2, 20),
  diamond: item('diamond', 'Kim cương', 13, .7, 600),
  bag: item('bag', 'Túi bí ẩn', 19, 1.6, 0),
  mole: item('mole', 'Chuột chũi mang ngọc', 15, 1.1, 550),
});

const offer = (name, description, min, max) => Object.freeze({ name, description, min, max });
export const SHOP_ITEMS = Object.freeze({
  dynamite: offer('Thuốc nổ', 'Bỏ vật đang kéo để thu móc về nhanh.', 60, 145),
  strength: offer('Nước tăng lực', 'Kéo vật nặng nhanh hơn trong màn kế.', 115, 245),
  clover: offer('Cỏ bốn lá', 'Tăng cơ hội nhận tiền và quà từ túi bí ẩn trong màn kế.', 65, 150),
  rockBook: offer('Sách sưu tầm đá', 'Đá đáng giá gấp ba trong màn kế.', 35, 100),
  polish: offer('Nước đánh bóng', 'Kim cương đáng giá hơn trong màn kế.', 95, 220),
});

const OPENING = [
  [
    ['goldSmall', 298, 212], ['goldMedium', 519, 224], ['goldSmall', 228, 283],
    ['goldMedium', 397, 248], ['goldSmall', 596, 293], ['rockSmall', 475, 299],
    ['goldLarge', 193, 378], ['rockLarge', 328, 374], ['goldGiant', 541, 383],
    ['goldSmall', 338, 452], ['goldLarge', 648, 431], ['bag', 410, 460],
  ],
  [
    ['goldMedium', 301, 209], ['goldSmall', 476, 222], ['goldSmall', 209, 278],
    ['rockLarge', 394, 281], ['goldLarge', 548, 306], ['rockSmall', 646, 345],
    ['goldGiant', 227, 430], ['rockSmall', 307, 393], ['goldMedium', 431, 423],
    ['bag', 521, 455], ['diamond', 691, 457], ['goldLarge', 599, 416],
  ],
  [
    ['goldSmall', 437, 205], ['bag', 308, 224], ['goldMedium', 533, 248],
    ['rockSmall', 405, 287], ['goldMedium', 232, 301], ['rockLarge', 609, 312],
    ['diamond', 148, 354], ['goldGiant', 342, 414], ['rockLarge', 485, 366],
    ['goldLarge', 555, 436], ['diamond', 651, 459], ['goldSmall', 441, 476],
  ],
];

const LATE_GRIDS = [
  ['goldMedium', 'goldSmall', 'goldLarge', 'rockLarge', 'goldMedium', 'rockSmall', 'diamond', 'goldGiant', 'bag', 'goldLarge', 'diamond', 'goldMedium', 'goldGiant', 'bag', 'diamond'],
  ['goldSmall', 'goldLarge', 'goldMedium', 'rockSmall', 'diamond', 'rockLarge', 'goldGiant', 'bag', 'rockSmall', 'diamond', 'bag', 'goldMedium', 'goldGiant', 'diamond', 'goldLarge'],
  ['goldMedium', 'goldLarge', 'bag', 'goldMedium', 'rockLarge', 'diamond', 'goldGiant', 'rockSmall', 'goldLarge', 'diamond', 'rockSmall', 'diamond', 'bag', 'goldGiant', 'goldMedium'],
];

const lateGrid = types => types.map((type, i) => {
  const row = Math.floor(i / 5);
  const col = i % 5;
  const lanes = row === 0 ? [215, 307, 400, 493, 585] : [125, 263, 400, 537, 675];
  return [type, lanes[col], 226 + row * 109];
});

const LATE_LAYOUTS = [
  ...LATE_GRIDS.map(lateGrid),
  [
    // Cửa đá: a heavy gate covers the inner seam; the opposite flank stays open.
    ['rockLarge', 347, 225], ['diamond', 314, 294], ['goldLarge', 252, 414],
    ['goldSmall', 180, 225], ['diamond', 181, 261], ['goldMedium', 174, 398],
    ['rockSmall', 391, 434], ['goldMedium', 403, 265], ['goldMedium', 500, 203],
    ['goldLarge', 531, 287], ['diamond', 466, 344], ['goldGiant', 510, 457],
    ['goldGiant', 103, 274], ['bag', 721, 328], ['bag', 749, 455],
  ],
  [
    // Hai mạch: the shallow spread is fast to clear; bigger pulls sit deeper on the other side.
    ['goldMedium', 224, 220], ['goldLarge', 287, 231], ['goldMedium', 350, 250],
    ['goldSmall', 385, 212], ['rockSmall', 218, 307], ['diamond', 183, 368],
    ['bag', 121, 433], ['goldLarge', 272, 390], ['rockLarge', 352, 386],
    ['goldGiant', 505, 445], ['diamond', 490, 338], ['goldGiant', 582, 386],
    ['diamond', 577, 313], ['goldMedium', 559, 218], ['bag', 725, 337],
  ],
];

export function randomUnit(rng) {
  const n = rng();
  return Number.isFinite(n) ? Math.max(0, Math.min(1 - Number.EPSILON, n)) : .5;
}

export function targetForLevel(level) {
  if (level === 1) return 650;
  if (level === 2) return 1195;
  if (level === 3) return 2010;
  // Bounded per-level growth; the cumulative goal never plateaus.
  const growth = level - 3;
  const ramp = Math.min(growth, 9);
  return 2010 + 815 * ramp + 35 * ramp * (ramp + 1) + Math.max(0, growth - ramp) * 1445;
}

function fits(candidate, items) {
  const { x, y, type } = candidate;
  const r = ITEM_TYPES[type].radius;
  const withinField = x - r >= 12 && WORLD.width - x - r >= 12 &&
    y - r > WORLD.pivotY + 22 && WORLD.height - y - r >= 8;
  if (!withinField || Math.abs(Math.atan2(x - WORLD.pivotX, y - WORLD.pivotY)) > MAX_ANGLE - .03) return false;
  return items.every(other => Math.hypot(x - other.x, y - other.y) >= r + ITEM_TYPES[other.type].radius + 8);
}

function scatter(base, rng, spreadX, spreadY) {
  const flip = randomUnit(rng) >= .5;
  const anchors = base.map(obj => ({ ...obj, x: flip ? WORLD.width - obj.x : obj.x }));
  const placed = [];
  for (const [i, anchor] of anchors.entries()) {
    const protectedItems = [...placed, ...anchors.slice(i + 1)];
    for (let tries = 0; tries < 12; tries++) {
      const shifted = {
        ...anchor,
        x: anchor.x + Math.round((randomUnit(rng) * 2 - 1) * spreadX),
        y: anchor.y + Math.round((randomUnit(rng) * 2 - 1) * spreadY),
      };
      if (!fits(shifted, protectedItems)) continue;
      placed.push(shifted);
      break;
    }
    if (placed.length === i) placed.push(anchor);
  }
  return placed;
}

function addMole(items, rng, level) {
  // A narrow horizontal lane is chosen only if its whole path clears all
  // planted items. Testing the nearest X in the segment covers the continuum.
  const centers = [193, 332, 468, 607, 223, 577];
  const offset = Math.floor(randomUnit(rng) * centers.length);
  for (let i = 0; i < centers.length; i++) {
    const center = centers[(i + offset) % centers.length];
    const minX = center - 17;
    const maxX = center + 17;
    for (const y of [490, 480, 470]) {
      const clear = items.every(item => {
        const closestX = Math.max(minX, Math.min(maxX, item.x));
        return Math.hypot(item.x - closestX, item.y - y) >= ITEM_TYPES.mole.radius + ITEM_TYPES[item.type].radius + 8;
      });
      if (!clear || !fits({ type: 'mole', x: minX, y }, []) || !fits({ type: 'mole', x: maxX, y }, [])) continue;
      items.push({
        type: 'mole', x: minX + randomUnit(rng) * (maxX - minX), y,
        minX, maxX, speed: Math.min(95, 57 + level * 3), facing: randomUnit(rng) >= .5 ? 1 : -1,
      });
      return;
    }
  }
}

export function layoutForLevel(level, rng) {
  let items;
  if (level <= OPENING.length) {
    const anchors = OPENING[level - 1].map(([type, x, y]) => ({ type, x, y }));
    items = scatter(anchors, rng, 16, 12);
  } else {
    const slots = LATE_LAYOUTS[Math.floor(randomUnit(rng) * LATE_LAYOUTS.length)];
    const anchors = slots.map(([type, x, y]) => ({ type, x, y }));
    items = scatter(anchors, rng, 14, 10);
  }
  if (level >= 3) addMole(items, rng, level);
  return items;
}
