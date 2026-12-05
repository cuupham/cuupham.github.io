// Per-catalog entries live in their own modules (L1-P2-16) so each catalog
// page imports only its own data. This barrel keeps the COLLECTIONS registry
// for the article list page and the catalog tests, which still need every
// collection's synchronous source in one place.
import { STORIES_COLLECTION } from './stories-collection.js';
import { GAMES_COLLECTION } from './games-collection.js';
import { ARTICLES_COLLECTION } from './articles-collection.js';

// A fourth collection needs one entry; the engine never branches on collection type.
export const COLLECTIONS = {
  stories: STORIES_COLLECTION,
  games: GAMES_COLLECTION,
  articles: ARTICLES_COLLECTION,
};
