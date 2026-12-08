const { test, expect } = require('@playwright/test');

const articleURL = '/bai-viet/bai-viet.html?bai=theo-doi-truyen-dang-ra';
const bodyChunk = '**/data/articles/articles-dec-02.js';

test('article clears the watchdog error when a slow body arrives', async ({ page }) => {
  await page.clock.install();
  let releaseBody;
  const heldBody = new Promise(resolve => { releaseBody = resolve; });
  let bodyRequested;
  const requestStarted = new Promise(resolve => { bodyRequested = resolve; });
  await page.route(bodyChunk, async route => {
    bodyRequested();
    await heldBody;
    await route.continue();
  });
  const error = page.locator('#article-error');
  const article = page.locator('#article-content');
  try {
    await page.goto(articleURL, { waitUntil: 'commit' });
    await requestStarted;
    await expect(page.locator('#article-loading')).toBeVisible();
    await page.clock.fastForward(10_001);
    await expect(error).toBeVisible();
    await expect(article).toBeHidden();
  } finally {
    releaseBody();
  }
  await expect(page.getByRole('heading', { name: 'Cách theo dõi truyện đang ra trên Tobirift' })).toBeVisible();
  await expect(error).toBeHidden();
  await expect(page.locator('#article-loading')).toBeHidden();
});

test('article keeps the error when the body cannot load', async ({ page }) => {
  await page.route(bodyChunk, route => route.abort());
  await page.goto(articleURL);
  await expect(page.locator('#article-error')).toBeVisible();
  await expect(page.locator('#article-content')).toBeHidden();
  await expect(page.locator('#article-loading')).toBeHidden();
});
