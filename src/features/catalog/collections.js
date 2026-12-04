import { STORIES } from '../../../data/stories.js';
import { STORY_CHAPTERS } from '../../../data/story-meta.js';
import { GAMES } from '../../../data/games.js';
import { ARTICLE_META } from '../../../data/article-meta.js';
import { storyCard } from './story-card.js';
import { gameCard, gameRecord } from './game-card.js';
import { articleCard } from './article-card.js';

// A fourth collection needs one entry; the engine never branches on collection type.
export const COLLECTIONS = {
  stories: {
    source: STORIES, date: item => item.releasedAt, card: storyCard, pageSize: 6,
    list: '#story-grid', label: 'truyện',
    // Chapter counts come from the generated story meta (L1-P1-4), not from
    // loading every info.js: the library only needs the count per story.
    prepare: items => items.map(item => ({ ...item,
      soChuong: STORY_CHAPTERS[item.id] ?? 0,
    })),
  },
  games: {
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
  },
  articles: {
    source: ARTICLE_META, date: item => item.date, card: articleCard, pageSize: 8,
    list: '.article-list', label: 'bài viết',
  },
};
