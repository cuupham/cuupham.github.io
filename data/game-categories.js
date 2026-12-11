// The order, labels and stable IDs follow the Vietnamese Y8 category navigator.
export const GAME_CATEGORIES = [
  { id: 'driving_racing', label: 'Lái xe' },
  { id: 'shooting', label: 'Bắn Nhau' },
  { id: 'girls', label: 'Cho Con Gái' },
  { id: 'thinking', label: 'Cân Não' },
  { id: 'sports', label: 'Thể thao' },
  { id: 'adventure_rpg', label: 'Phiêu lưu và RPG' },
  { id: 'skill', label: 'Kỹ Năng' },
  { id: 'action_fighting', label: 'Hành động và đối kháng' },
  { id: 'strategy_defense', label: 'Chiến thuật và Phòng thủ' },
  { id: 'management', label: 'Quản lý & Sim' },
  { id: 'fun', label: 'Vui Vẻ & Điên Rồ' },
  { id: 'arcade_classic', label: 'Arcade & Cổ Điển' },
  { id: 'kids_educational', label: 'Trẻ em và giáo dục' },
];

const categories = new Map(GAME_CATEGORIES.map(({ id, label }) => [id, label]));
export const gameCategoryLabel = id => categories.get(id);

export function selectGameCategory(category, listedGames) {
  const id = category?.normalize('NFC') ?? '';
  return categories.has(id) || listedGames.some(game => game.legacyCategory === id) ? id : '';
}

export function gameMatchesCategory(game, category) {
  return !category || category === game.category || category === game.legacyCategory;
}

export function nextGameInCategory(game, listedGames, fallback) {
  const position = listedGames.findIndex(item => item.id === game.id);
  const ordered = [...listedGames.slice(position + 1), ...listedGames.slice(0, position < 0 ? 0 : position)];
  const next = ordered.find(item => item.id !== game.id && item.category === game.category);
  if (next) return next;
  return listedGames.find(item => item.id !== game.id && item.href === fallback);
}
