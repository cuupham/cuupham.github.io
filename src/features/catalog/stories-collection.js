// Per-catalog entry (L1-P2-16): the story library imports only the story
// registry + story meta, never the game registry or article metadata.
import { STORIES } from '../../../data/stories.js';
import { STORY_CHAPTERS } from '../../../data/story-meta.js';
import { storyCard } from './story-card.js';

export const STORIES_COLLECTION = {
  source: STORIES, date: item => item.releasedAt, card: storyCard, pageSize: 6,
  list: '#story-grid', label: 'truyện',
  // Chapter counts come from the generated story meta (L1-P1-4), not from
  // loading every info.js: the library only needs the count per story.
  prepare: items => items.map(item => ({ ...item,
    soChuong: STORY_CHAPTERS[item.id] ?? 0,
  })),
};
