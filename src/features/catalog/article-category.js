// Use one category for the catalog, article detail and old category URLs.
export const articleCategoryAliases = new Map([['Bài hướng dẫn dùng web', 'Hướng dẫn dùng web']]);

export function normalizeArticleCategory(category) {
  return articleCategoryAliases.get(category) ?? category;
}
