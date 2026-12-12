import { gameCategoryLabel } from '../../../data/game-categories.js?v=92c7901d6709';
import { releaseTime } from './dates.js';

function createSpan(className, text = '') {
  const span = document.createElement('span');
  if (className) span.className = className;
  span.textContent = text;
  return span;
}

export function gameThumb(game) {
  const thumb = createSpan('game-thumb');
  thumb.setAttribute('aria-hidden', 'true');
  thumb.dataset.coverId = game.id;
  // Cover markup is authored in the local game registry.
  thumb.innerHTML = game.cover;
  return thumb;
}

export function gameCard(game) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'card game-card';
  link.href = game.href;

  const meta = createSpan('game-card-meta');
  meta.append(createSpan('game-card-genre', gameCategoryLabel(game.category)));

  const body = createSpan('game-card-body');
  body.append(
    createSpan('game-card-title', game.title),
    createSpan('game-card-desc', game.description),
    releaseTime(game.releasedAt),
    meta,
  );
  if (game.featured) {
    const badge = createSpan('game-card-featured', 'Nổi bật hôm nay');
    link.prepend(badge);
  }
  link.append(gameThumb(game), body);
  item.append(link);

  return item;
}

// Old cached homepage and library modules may still import this symbol.
const noPlayHistory = Object.freeze({ score: -Infinity, hasBest: false, lastPlayed: 0, played: false, label: '' });
export const gameRecord = () => noPlayHistory;
