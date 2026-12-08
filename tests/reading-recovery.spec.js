const { test, expect } = require('@playwright/test');

test('story details distinguish failed index downloads from an empty story', async ({ page }) => {
  const index = '**/data/doi-chong/info.js';
  await page.route(index, route => route.abort(), { times: 1 });
  await page.goto('/truyen/doi-chong.html');
  await expect(page.getByRole('link', { name: '← Kho truyện' })).toBeVisible();
  await expect(page.locator('#tap-list')).toContainText('Không tải được mục lục');
  await expect(page.getByText('Chưa có tập nào', { exact: false })).toHaveCount(0);
  await expect(page.locator('#link-doc-dau')).toBeHidden();
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.locator('#tap-list .chapter-list a').first()).toBeVisible();
  await expect(page.locator('#link-doc-dau')).toBeVisible();

  await page.route(index, route => route.fulfill({
    contentType: 'text/javascript',
    body: 'export const STORY_INFO = {};',
  }), { times: 1 });
  await page.reload();
  await expect(page.locator('#tap-list')).toContainText('Chưa có tập nào');
  await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0);
});

for (const width of [390, 1440]) {
  test(`article search offers recovery and preserves history at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/bai-viet/');
    const search = page.getByRole('searchbox', { name: 'Tìm bài viết' });
    const sort = page.locator('#article-sort');
    await sort.selectOption('title');
    await search.fill('zz-khong-co-bai');
    await expect(page.getByRole('heading', { name: 'Không tìm thấy bài viết' })).toBeVisible();
    await expect(page.locator('.catalog-results')).toContainText('0 bài viết');
    await expect(page.locator('.catalog-pagination')).toBeHidden();
    await page.getByRole('button', { name: 'Xem tất cả bài viết' }).click();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
    await expect(sort).toHaveValue('newest');
    await expect(page.locator('.article-card')).toHaveCount(8);
    await page.goBack();
    await expect(search).toHaveValue('zz-khong-co-bai');
    await expect(sort).toHaveValue('title');
    await expect(page.getByRole('heading', { name: 'Không tìm thấy bài viết' })).toBeVisible();
    await search.fill('choi sudoku');
    await expect(page.getByText('Chơi Sudoku trên Tobirift: mẹo cho người mới', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
    await expect(sort).toHaveValue('newest');
  });

  test(`chapter is complete at the last paragraph, not the footer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 680 });
    await page.goto('/truyen/read.html?story=doi-chong&tap=tap-1&chuong=chuong-1');
    await expect(page.locator('#chapter-body > p').first()).toBeVisible();
    const key = 'tobirift:read:doi-chong';
    const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    const scroll = margin => page.evaluate(({ width, margin }) => {
      const body = document.querySelector('#chapter-body');
      const nav = document.querySelector('#chapter-nav-bottom');
      const pane = innerHeight - (width < 768 ? nav.getBoundingClientRect().height : 0);
      scrollTo({ top: Math.ceil(scrollY + body.getBoundingClientRect().bottom - pane - margin),
        behavior: 'instant' });
    }, { width, margin });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const space = document.createElement('div');
      space.style.height = '600px';
      space.setAttribute('aria-hidden', 'true');
      document.querySelector('#chapter-nav-bottom').before(space);
    });
    await scroll(180);
    await expect.poll(() => page.evaluate(() => parseFloat(document.querySelector('#reader-progress').style.width)))
      .toBeLessThan(100);
    expect(await read()).toBeNull();
    await scroll(0);
    await expect.poll(read).toEqual(['tap-1/chuong-1']);
    expect(await page.evaluate(() => document.body.scrollHeight - scrollY - innerHeight)).toBeGreaterThan(120);
  });
}
