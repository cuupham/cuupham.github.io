const { test, expect } = require('@playwright/test');

const canonical = 'Hướng dẫn dùng web';
const legacy = 'Bài hướng dẫn dùng web';
const guideIds = [
  'choi-game-khong-ton-buoi-toi', 'choi-game-tren-tobirift', 'choi-sudoku-tren-tobirift',
  'huong-dan-doc-truyen', 'tim-truyen-da-doc-do', 'tim-truyen-theo-the-loai', 'tobirift-co-gi',
];
const listURL = (cat, extra = {}) => `/bai-viet/?${new URLSearchParams({ cat, ...extra })}`;
const chip = page => page.getByRole('button', { name: 'Hướng dẫn dùng web (7)', exact: true });
const items = page => page.locator('.article-list > [data-item-id]');

for (const category of [legacy, canonical]) {
  test(`article catalog groups all seven web guides from ${category}`, async ({ page }) => {
    await page.goto(listURL(category));
    await expect(chip(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /^Bài hướng dẫn dùng web/ })).toHaveCount(0);
    await expect(items(page)).toHaveCount(7);
    expect((await items(page).evaluateAll(records => records.map(el => el.dataset.itemId))).sort()).toEqual(guideIds);
    await expect(page).toHaveURL(url => url.searchParams.get('cat') === canonical);
    await expect(page.locator('.catalog-pagination')).toBeHidden();
    await page.getByRole('button', { name: 'Tất cả (108)', exact: true }).click();
    await expect(page).toHaveURL(url => !url.searchParams.has('cat'));
    await page.goBack();
    await expect(chip(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(items(page)).toHaveCount(7);
    await page.goForward();
    await expect(page.getByRole('button', { name: 'Tất cả (108)', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });
}

test('legacy article category keeps search, sort and unrelated URL state', async ({ page }) => {
  const q = 'tim truyen da doc do';
  await page.goto(listURL(legacy, { q, sort: 'oldest', page: '99', keep: 'yes' }) + '#top');
  await expect(chip(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#article-search')).toHaveValue(q);
  await expect(page.locator('#article-sort')).toHaveValue('oldest');
  await expect(items(page)).toHaveCount(1);
  await expect(items(page).first()).toHaveAttribute('data-item-id', 'tim-truyen-da-doc-do');
  await expect(page).toHaveURL(url => url.searchParams.get('cat') === canonical &&
    url.searchParams.get('page') === '1' && url.searchParams.get('keep') === 'yes' && url.hash === '#top');
});

const detailURL = bai => `/bai-viet/bai-viet.html?${new URLSearchParams({ bai })}`;
const related = page => page.getByRole('region', { name: 'Bài viết liên quan' });
const relatedIds = page => related(page).locator('[data-item-id]').evaluateAll(cards =>
  cards.map(card => card.dataset.itemId));

test('legacy guide labels and related articles use the catalog category', async ({ page }) => {
  await page.goto(detailURL('huong-dan-doc-truyen'));
  await expect(page.locator('#article-category')).toHaveText(canonical);
  await expect(related(page).getByRole('link')).toHaveCount(3);
  expect(await relatedIds(page)).toEqual([
    'choi-sudoku-tren-tobirift', 'tim-truyen-da-doc-do', 'tim-truyen-theo-the-loai',
  ]);
  await expect(related(page).locator('.article-card-category')).toHaveText(Array(3).fill(canonical));
});

test('related articles fill a short category after its peers and exclude the current article', async ({ page }) => {
  await page.goto(detailURL('tin-cong-nghe'));
  await expect(related(page).getByRole('link')).toHaveCount(3);
  expect(await relatedIds(page)).toEqual([
    'tin-cong-nghe-cuoi-thang-12', 'tin-cong-nghe-giua-thang-12', 'chon-o-di-mua',
  ]);
});
