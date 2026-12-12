// The game library imports its own registry, never the story or article data.
import { GAME_CATEGORIES, gameCategoryLabel, gameMatchesCategory, selectGameCategory } from '../../../data/game-categories.js?v=92c7901d6709';
import { LISTED_GAMES } from '../../../data/games.js?v=c5c887fc3ae1';
import { gameCard } from './game-card.js?v=47ef7bf8a44c';

export function featuredGame(items, now = new Date()) {
  if (!items.length) return undefined;
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
  return items[((day % items.length) + items.length) % items.length];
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
};
