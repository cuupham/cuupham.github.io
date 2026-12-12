// The game library imports its own registry, never the story or article data.
import { GAME_CATEGORIES, gameCategoryLabel, gameMatchesCategory, selectGameCategory } from '../../../data/game-categories.js?v=92c7901d6709';
import { LISTED_GAMES } from '../../../data/games.js?v=031953be9668';
import { gameCard, gameRecord } from './game-card.js?v=c81695067b26';

export function featuredGame(items, now = new Date()) {
  if (!items.length) return undefined;
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
  return items[((day % items.length) + items.length) % items.length];
}

function createRecordSnapshot() {
  const records = new Map();
  return id => {
    if (!records.has(id)) records.set(id, gameRecord(id));
    return records.get(id);
  };
}

export const GAMES_COLLECTION = {
  source: LISTED_GAMES, date: item => item.releasedAt, card: gameCard, pageSize: 12,
  list: '.game-list', label: 'trò chơi',
  prepare: items => {
    const featured = featuredGame(items);
    return items.map(item => ({ ...item, featured: item === featured }));
  },
  categoryOptions: GAME_CATEGORIES,
  selectCategory: id => selectGameCategory(id, LISTED_GAMES),
  matchesCategory: gameMatchesCategory,
  searchText: item => `${item.description} ${gameCategoryLabel(item.category)}`,
  createRenderContext: createRecordSnapshot,
  // Older cached engines omit the render context. Both compare modes still work.
  compare: {
    lastPlayed: (a, b, record = gameRecord) => record(b.id).lastPlayed - record(a.id).lastPlayed,
    // Retain sort=score in old links; records with unlike units are not comparable.
    score: (a, b, record = gameRecord) => {
      const first = record(a.id);
      const second = record(b.id);
      return Number(second.hasBest) - Number(first.hasBest) || second.lastPlayed - first.lastPlayed;
    },
  },
};
