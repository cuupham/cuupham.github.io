const { readdirSync } = require('node:fs');
const { resolve } = require('node:path');
const { test, expect } = require('@playwright/test');

// Chapter totals move when the story pipeline lands a new volume
// (120 -> 210 -> 300 on 2026-12-01), so the expected total is derived
// from the registry every run instead of hardcoded.
async function totalChapters() {
  const { STORIES } = await import('../data/stories.js');
  const infos = await Promise.all(STORIES.map(({ id }) => import(`../data/${id}/info.js`)));
  const total = infos.reduce((sum, { STORY_INFO }) => sum + Object.values(STORY_INFO)
    .filter(tap => tap && Array.isArray(tap.cacChuong))
    .reduce((s, tap) => s + tap.cacChuong.length, 0), 0);
  return { STORIES, total };
}

test('the story registry matches chapter directories and consistent volume data', async () => {
  const { STORIES } = await import('../data/stories.js');
  const chapterStories = readdirSync(resolve(__dirname, '../data'), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && readdirSync(resolve(__dirname, '../data', entry.name))
      .some(name => /^tap-\d+$/.test(name))).map(entry => entry.name).sort();
  expect(STORIES.map(story => story.id).sort()).toEqual(chapterStories);
  expect(new Set(STORIES.map(story => story.id)).size).toBe(STORIES.length);
  for (const story of STORIES) {
    const { STORY_INFO } = await import(`../data/${story.id}/info.js`);
    const taps = Object.keys(STORY_INFO).filter(key => key.startsWith('tap'))
      .map(key => key.replace(/^tap/, 'tap-'));
    expect(taps.sort()).toEqual([...story.cacTap].sort());
  }
  const { total } = await totalChapters();
  expect(total).toBeGreaterThan(0);
});

test('the home page and overview articles show the current totals', async ({ page }) => {
  const { STORIES, total } = await totalChapters();
  for (const [path, selector] of [
    ['/index.html#ve', '.gateway-card[href="/truyen/"]'],
    ['/index.html#ve', '#ve'],
    ['/bai-viet/bai-viet.html?bai=tobirift-co-gi', 'main'],
    ['/bai-viet/bai-viet.html?bai=9-truyen-tren-tobirift', 'main'],
  ]) {
    await page.goto(path);
    const content = page.locator(selector);
    await expect(content).toBeVisible();
    await expect(content).toContainText(new RegExp(`\\b${STORIES.length} truyện\\b`));
    await expect(content).toContainText(new RegExp(`\\b${total} chương\\b`));
    // A volume breakdown may correctly mention 6 stories; reject stale overall totals only.
    await expect(content).not.toContainText(/(?:hiện có|tổng cộng)\s+(?:6 truyện|30 chương)\b/i);
  }
  await page.goto('/index.html#ve');
  await expect(page.locator('.gateway-card[href="/bai-viet/"] .stat-chip')).toHaveText('107 bài viết');
  await page.goto('/truyen/');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', new RegExp(`${STORIES.length} truyện.*${total} chương`));
});
