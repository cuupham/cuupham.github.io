const { test, expect } = require('@playwright/test');

const url = '/bai-viet/bai-viet.html?bai=lam-viec-tap-trung';
const small = '/data/articles/body-lam-viec-tap-trung.js';
const broad = '/data/articles/articles-dec-02.js';
const articleRendered = async page => {
  await expect(page.locator('#article-title')).toBeVisible();
  await expect(page.locator('.article-body > p').first()).not.toBeEmpty();
  await expect(page.locator('#article-error')).toBeHidden();
};

test('static article loads one small body instead of its full date batch', async ({ page }) => {
  const paths = [];
  page.on('request', request => paths.push(new URL(request.url()).pathname));
  await page.goto(url);
  await articleRendered(page);
  expect(paths.filter(path => path === small)).toHaveLength(1);
  expect(paths).not.toContain(broad);
});

test('missing small article asset falls back to the date batch', async ({ page }) => {
  await page.route('**' + small, route => route.abort());
  const batchRequest = page.waitForRequest(req => new URL(req.url()).pathname === broad);
  await page.goto(url);
  await batchRequest;
  await articleRendered(page);
});

test('article keeps its error when both body paths are unavailable', async ({ page }) => {
  await page.route('**' + small, route => route.abort());
  await page.route('**' + broad, route => route.abort());
  await page.goto(url);
  await expect(page.locator('#article-error')).toBeVisible();
  await expect(page.locator('#article-content')).toBeHidden();
});
