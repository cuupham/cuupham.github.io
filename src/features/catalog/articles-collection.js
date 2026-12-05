// Per-catalog entry (L1-P2-16): the article list imports only the
// lightweight article metadata, never the story or game registries and
// never the article bodies (those load per article on the detail page).
import { ARTICLE_META } from '../../../data/article-meta.js';
import { articleCard } from './article-card.js';

export const ARTICLES_COLLECTION = {
  source: ARTICLE_META, date: item => item.date, card: articleCard, pageSize: 8,
  list: '.article-list', label: 'bài viết',
};
