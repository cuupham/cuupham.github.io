// Per-catalog entry (L1-P2-16): the game library imports only the game
// registry, never the story registry or article metadata.
import { GAMES } from '../../../data/games.js';
import { gameCard, gameRecord } from './game-card.js';

export const GAMES_COLLECTION = {
  source: GAMES, date: item => item.releasedAt, card: gameCard, pageSize: 12,
  list: '.game-list', label: 'trò chơi',
  prepare: items => {
    const now = new Date();
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
    return items.map((item, index) => ({ ...item, featured: index === day % items.length }));
  },
  compare: {
    lastPlayed: (a, b) => gameRecord(b.id).lastPlayed - gameRecord(a.id).lastPlayed,
    score: (a, b) => gameRecord(b.id).score - gameRecord(a.id).score || 0,
  },
};
