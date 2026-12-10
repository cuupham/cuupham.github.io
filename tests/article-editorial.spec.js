const { test, expect } = require('@playwright/test');

test('Bài viết shows the active category in the mobile rail for direct links', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/bai-viet/?cat=Ghi+ch%C3%A9p');
  const rail = page.getByRole('group', { name: 'Chuyên mục' });
  const selected = rail.getByRole('button', { name: 'Ghi chép (1)' });
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Chuyên mục', { exact: true })).toBeVisible();
  await expect.poll(() => selected.evaluate(button => {
    const bounds = button.getBoundingClientRect();
    const rail = button.parentElement.getBoundingClientRect();
    return bounds.left >= rail.left - 1 && bounds.right <= rail.right + 1;
  })).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(page.getByRole('link', { name: 'Tobirift hoạt động thế nào với các tệp tĩnh?', exact: true })).toBeVisible();
});

const sources = [
  ['tin-cong-nghe-cuoi-thang-12', 'https://mistral.ai'],
  ['tin-cong-nghe-giua-thang-12', 'https://www.aboutamazon.com'],
  ['tin-cong-nghe', 'https://darioamodei.com'],
  ['cham-soc-giay-da', 'https://www.crockettandjones.com'],
  ['che-do-toi-dien-thoai', 'https://support.apple.com'],
];

for (const [id, source] of sources) {
  test(`Bài ${id} có nguồn chính đọc được`, async ({ page }) => {
    await page.goto(`/bai-viet/bai-viet.html?bai=${id}`);
    await expect(page.locator(`.article-body a[href^="${source}"]`).first()).toBeVisible();
  });
}

for (const id of ['cham-soc-giay-da', 'che-do-toi-dien-thoai']) {
  test(`Bài ${id} có ảnh đúng ở thẻ và trong bài`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/bai-viet/');
    const card = page.locator(`[data-item-id="${id}"] .article-card`);
    const thumb = card.locator('.article-card-image');
    await expect(thumb).toHaveAttribute('src', `/assets/images/articles/${id}-640.webp`);
    await thumb.scrollIntoViewIfNeeded();
    await expect.poll(() => thumb.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    expect(await card.locator('.article-card-title').evaluate(el => getComputedStyle(el).fontWeight)).toBe('400');
    await card.click();
    const body = page.locator('.article-body');
    await expect(body.locator('figure[data-image-topic]')).toHaveCount(0);
    const figure = body.locator('.article-editorial-figure');
    const image = figure.getByRole('img');
    await expect(image).toHaveAttribute('alt', /\S/);
    await expect(figure.locator('figcaption')).toContainText('Minh họa AI');
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth ? new URL(img.currentSrc).pathname : '')).toBe(`/assets/images/articles/${id}-640.webp`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}
