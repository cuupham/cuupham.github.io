// Per-catalog entry (L1-P2-16): the article list imports only the
// lightweight article metadata, never the story or game registries and
// never the article bodies (those load per article on the detail page).
import { ARTICLE_META } from '../../../data/article-meta.js?v=20261218-editorial';
import { articleFeedNodes } from './article-card.js?v=20261218-editorial';

import { normalizeArticleCategory } from './article-category.js';

const catalogSource = ARTICLE_META.map(item => {
  const category = normalizeArticleCategory(item.category);
  return category === item.category ? item : { ...item, category };
});

export const ARTICLES_COLLECTION = {
  source: catalogSource, date: item => item.date, renderItems: articleFeedNodes, pageSize: 8,
  list: '.article-feed', label: 'bài viết',
};
