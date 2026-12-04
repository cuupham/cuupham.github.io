import { ARTICLES } from './articles.js';
// Compatibility projection, never a second hand-maintained registry.
export const ARTICLE_META = ARTICLES.map(({ id, title, date, category, excerpt, href }) =>
  ({ id, title, date, category, excerpt, href }));
