export const FIELD = Object.freeze({ width: 640, height: 480, x: 320, y: 77, rest: 32, sweep: Math.PI / 3 });
export const TICKS = 60;
export const ROUND_TICKS = 60 * TICKS;
export const BANK_TICKS = 9; // 150 ms; brief feedback without holding the controls for a full beat.
export const MAX_DYNAMITE = 5;
export const ITEMS = Object.freeze(Object.fromEntries(Object.entries({
  fleck: [10, 3, 50], nugget: [15, 7, 100], gold: [22, 8, 250], boulder: [28, 9, 500],
  stone: [18, 8, 11], rock: [25, 9, 20], diamond: [12, 2, 600],
  mole: [14, 3, 602], bag: [15, 0, 0], barrel: [16, 0, 0],
}).map(([id, [radius, weight, value]]) => [id, Object.freeze({ radius, weight, value })])));

export function targetFor(level) {
  return 5 * (27 * level ** 2 + 28 * level + 75);
}

export function groupFor(level) {
  return level <= 10 ? level : (level - 6) % 10 + 1;
}

// Independent random streams: changing a shop purchase or bag never reshuffles the next mine.
export function randomStream(seed, level, stream) {
  let state = (seed ^ Math.imul(level, 0x9e3779b1) ^ Math.imul(stream, 0x85ebca77)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 0x100000000;
  };
}

const roll = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
export function drawBag(rng, clover, stock) {
  const weight = roll(rng, 2, 8);
  const face = roll(rng, 0, 5);
  if (clover) {
    if (face < 2) return { weight, bonus: 'strength', amount: 5 };
    if (face < 4) return stock <= 3
      ? { weight, bonus: 'dynamite', amount: 1 } : { weight, bonus: 'cash', amount: roll(rng, 300, 599) };
    return { weight, bonus: 'cash', amount: 700 };
  }
  if (face < 3) return { weight, bonus: 'cash', amount: roll(rng, 1, 600) };
  if (face === 3) return { weight, bonus: 'strength', amount: 5 };
  if (face === 4) return stock <= 3
    ? { weight, bonus: 'dynamite', amount: 1 } : { weight, bonus: 'cash', amount: roll(rng, 100, 199) };
  return { weight, bonus: 'cash', amount: 800 };
}

export const SHOP_ITEMS = Object.freeze({
  dynamite: { icon: '✹', name: 'Thuốc nổ', note: 'Bỏ vật đang kéo để thu móc nhanh hơn. Giữ qua các màn.' },
  strength: { icon: '↑', name: 'Nước tăng lực', note: 'Kéo nhanh hơn trong màn tiếp theo.' },
  clover: { icon: '✤', name: 'Cỏ bốn lá', note: 'Đổi phần thưởng trong túi bí ẩn ở màn sau.' },
  book: { icon: '▤', name: 'Sách đá', note: 'Đá bán được gấp ba trong màn sau.' },
  polish: { icon: '◆', name: 'Nước đánh bóng', note: 'Mỗi viên kim cương thêm $300 trong màn sau.' },
});

export function makeOffers(level, stock, rng) {
  const result = [];
  const offer = (id, show, low, high) => {
    const price = roll(rng, low, high);
    if (show) result.push({ id, price, bought: false });
  };
  offer('dynamite', stock < MAX_DYNAMITE, 1 + 2 * level, 300 + 2 * level);
  offer('strength', rng() < .4, 100, 399);
  offer('clover', rng() < .4, 1 + 2 * level, 52 * level);
  offer('book', rng() < .6, 1, 150);
  offer('polish', rng() < .5, 201, 200 + 100 * level);
  return result;
}

// Original Tobirift mine templates (rows correspond to five depths). No reference coordinates.
const GEOLOGY = [
  ['.nf.', '.ngfn.', 'G.g.n..', '.gG.n..', '..?g...'],
  ['.rfn', 'gn.fg.', '.G.r.G.', 'g.?..g.', '...G...'],
  ['.fnr', 'Gd.g.r', '.G.?ng.', 'g.rG.d.', '.G.n.g.'],
  ['rfd.', 'gG.Rnr', 'G.nG?dG', '.rGg.G.', 'G.n.g.d'],
  ['.gdr', 'GnrGgd', 'rG.gGnd', '?G.r.nG', '.ngGrG.'],
  ['d.rg', 'nGdGgG', 'grR?dgn', 'G.gnr.G', 'dGrg.Gn'],
  ['dG.r', 'Grg!gG', 'rGdnGgG', 'G!?dr.G', 'nGgdrGn'],
  ['dng.', 'gdGrGd', 'G?gG!rn', 'nGgdG?G', 'GrdngdG'],
  ['d.rd', 'nGgrdd', 'GngG!dG', 'nG?rgGr', 'GrgGddG'],
  ['dGnr', 'gd.Gnd', 'GgGr!dG', 'dG?GnrG', 'GdrdgGG'],
];
const SYMBOLS = { f: 'fleck', n: 'nugget', g: 'gold', G: 'boulder', r: 'stone', R: 'rock', d: 'diamond', '?': 'bag', '!': 'barrel' };
const DEPTH = [147, 212, 282, 354, 427];
const GAP = [52, 84, 82, 83, 84];

export function makeLayout(group, variant) {
  return GEOLOGY[group - 1].flatMap((row, r) => [...row].flatMap((symbol, c) => {
    const kind = SYMBOLS[symbol];
    if (!kind) return [];
    const column = variant === 1 ? row.length - 1 - c : c;
    const x = 320 + (column - (row.length - 1) / 2) * GAP[r] + (variant === 2 ? (r % 2 ? 16 : -15) : 0);
    const y = DEPTH[r] + (variant === 2 ? ((c * 3 + r * 2) % 5 - 2) * 3 : 0);
    return [{ id: r * 10 + c, kind, x, y, ...ITEMS[kind] }];
  }));
}
