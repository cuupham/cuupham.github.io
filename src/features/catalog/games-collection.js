// The game library imports its own registry, never the story or article data.
import { GAMES } from '../../../data/games.js';
import { gameCard, gameRecord } from './game-card.js';

export function featuredGame(items, now = new Date()) {
  if (!items.length) return undefined;
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
  return items[((day % items.length) + items.length) % items.length];
}

export const GAMES_COLLECTION = {
  source: GAMES, date: item => item.releasedAt, card: gameCard, pageSize: 12,
  list: '.game-list', label: 'trò chơi',
  prepare: items => {
    const featured = featuredGame(items);
    return items.map(item => ({ ...item, featured: item === featured }));
  },
  searchText: item => `${item.description} ${item.category}`,
  compare: {
    lastPlayed: (a, b) => gameRecord(b.id).lastPlayed - gameRecord(a.id).lastPlayed,
    score: (a, b) => gameRecord(b.id).score - gameRecord(a.id).score || 0,
  },
};
