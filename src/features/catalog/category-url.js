export const CATEGORY_PARAM = 'cat';

export function gameCategoryUrl(category) {
  return `/games/?${new URLSearchParams({ [CATEGORY_PARAM]: category })}#game-library-title`;
}
