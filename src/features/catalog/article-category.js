// Use one category for the catalog, article detail and old category URLs.
export const articleCategoryAliases = new Map([['Bài hướng dẫn dùng web', 'Hướng dẫn dùng web']]);

export function normalizeArticleCategory(category) {
  return articleCategoryAliases.get(category) ?? category;
}

const categoryTones = new Map([
  ['Thời trang & phong cách', 'rose'],
  ['Văn hóa & giải trí', 'violet'],
  ['Đời sống', 'teal'],
  ['Công nghệ', 'blue'],
  ['Hướng dẫn dùng web', 'teal'],
  ['Tin tức & xu hướng', 'violet'],
  ['Tin Tobirift', 'blue'],
  ['Giới thiệu truyện', 'rose'],
]);
export function articleCategoryTone(category) {
  return categoryTones.get(normalizeArticleCategory(category)) ?? 'blue';
}
