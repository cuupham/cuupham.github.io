import { ARTICLES_DEC_03 } from './articles/articles-dec-03.js';
import { ARTICLES_DEC_02 } from './articles/articles-dec-02.js';
import { ARTICLES_NOV_30_DEC_01 } from './articles/articles-nov-30-dec-01.js';

// bai-viet/index.html is the source of truth for the list available without JavaScript.
// The Playwright suite checks the static cards against this article content registry.
// Article form follows ARTICLE-STANDARD.md v1.0.0: lede first, one image slot,
// H2 sections (max 7 words), short paragraphs (2-4 sentences), lists for 3+
// items, at most one callout, closing section with links. No bold fake headings.
export async function loadArticleBody(article) {
  return article.loadLede ? [await article.loadLede(), ...article.body] : article.body;
}

export const ARTICLES = [
  ...ARTICLES_DEC_03,
  ...ARTICLES_DEC_02,
  ...ARTICLES_NOV_30_DEC_01,
];
