const { test, expect } = require('@playwright/test');

test('the story registry has 9 stories and 120 chapters', async () => {
  const { STORIES } = await import('../data/stories.js');
  const infos = await Promise.all(STORIES.map(({ id }) => import(`../data/${id}/info.js`)));
  expect(STORIES).toHaveLength(9);
  expect(infos.reduce((total, { STORY_INFO }) => total + STORY_INFO.tap1.cacChuong.length, 0)).toBe(120);
});

test('the home page and overview articles show the current totals', async ({ page }) => {
  for (const [path, selector] of [
    ['/index.html#ve', '.gateway-card[href="/truyen/"]'],
    ['/index.html#ve', '#ve'],
    ['/bai-viet/bai-viet.html?bai=tobirift-co-gi', 'main'],
    ['/bai-viet/bai-viet.html?bai=9-truyen-tren-tobirift', 'main'],
  ]) {
    await page.goto(path);
    const content = page.locator(selector);
    await expect(content).toBeVisible();
    await expect(content).toContainText(/\b9 truyện\b/);
    await expect(content).toContainText(/\b120 chương\b/);
    await expect(content).not.toContainText(/\b(?:6 truyện|30 chương)\b/i);
  }
  await page.goto('/index.html#ve');
  await expect(page.locator('.gateway-card[href="/bai-viet/"] .stat-chip')).toHaveText('7 bài viết');
  await page.goto('/truyen/');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /9 truyện.*120 chương/);
});
