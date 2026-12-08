const { test, expect } = require('@playwright/test');

const oldStory = 'doi-chong';
const newStory = 'muoi-nam-giu-kiem-ben-song';
const oldInfo = '/data/doi-chong/info.js';

async function seedReading(page) {
  await page.addInitScript(story => {
    localStorage.setItem('tobirift:progress:' + story, JSON.stringify({
      tap: 'tap-1', chuong: 'chuong-1', updatedAt: '2026-12-08T00:00:00Z',
    }));
  }, oldStory);
}

test('restoring Home hides a reading shortcut after progress is cleared', async ({ page }) => {
  await seedReading(page);
  await page.goto('/#library');
  await expect(page.locator('#resume-tiep')).toBeVisible();
  await expect(page.locator('#resume-tiep')).toHaveAttribute('href', /story=doi-chong&/);
  await page.evaluate(story => {
    localStorage.removeItem('tobirift:progress:' + story);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  }, oldStory);
  await expect(page.locator('#resume-banner')).toBeHidden();
  await expect(page.locator('#resume-tiep')).not.toHaveAttribute('href', /./);
});

test('a slow older refresh cannot replace the latest reading shortcut', async ({ page }) => {
  await seedReading(page);
  let release, requested;
  const gate = new Promise(resolve => { release = resolve; });
  const pending = new Promise(resolve => { requested = resolve; });
  await page.route('**' + oldInfo, async route => {
    requested();
    await gate;
    await route.continue();
  });
  try {
    await page.goto('/#library', { waitUntil: 'commit' });
    await pending;
    await page.evaluate(({ oldStory, newStory }) => {
      localStorage.removeItem('tobirift:progress:' + oldStory);
      localStorage.setItem('tobirift:progress:' + newStory, JSON.stringify({
        tap: 'tap-1', chuong: 'chuong-1', updatedAt: '2026-12-08T00:01:00Z',
      }));
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    }, { oldStory, newStory });
    await expect(page.locator('#resume-tiep')).toHaveAttribute('href', /story=muoi-nam-giu-kiem-ben-song&/);
  } finally {
    release();
  }
  // Share the previous import and let the earlier refresh finish before checking.
  await page.evaluate(async path => {
    await import(path);
    await new Promise(resolve => requestAnimationFrame(resolve));
  }, oldInfo);
  await expect(page.locator('#resume-tiep')).toBeVisible();
  await expect(page.locator('#resume-tiep')).toHaveAttribute('href', /story=muoi-nam-giu-kiem-ben-song&/);
});
