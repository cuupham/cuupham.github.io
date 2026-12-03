const { test, expect } = require('@playwright/test');

test('DOM construction preserves exact text, literal markup, whitespace, no injection', async ({ page }) => {
  await page.goto('/truyen/read.html');
  const result = await page.evaluate(async () => {
    const { createNameHighlighter, appendHighlightedText } = await import('/src/features/novel/proper-names.js');
    const text = '<img src=x onerror=alert(1)> & “Tạ  Lưu”,\nTạ Lưu <script>alert(2)</script>.';
    const p = document.createElement('p');
    appendHighlightedText(p, text, createNameHighlighter([text], ['Tạ Lưu'])(text));
    return { text: p.textContent, strong: [...p.querySelectorAll('strong')].map(n => n.textContent), dangerous: p.querySelectorAll('img,script').length };
  });
  expect(result.text).toBe('<img src=x onerror=alert(1)> & “Tạ  Lưu”,\nTạ Lưu <script>alert(2)</script>.');
  expect(result.strong).toEqual(['Tạ  Lưu', 'Tạ Lưu']);
  expect(result.dangerous).toBe(0);
});

test('only the opted-in serial highlights names; all nine previous serials preserve text and DOM', async ({ page }) => {
  const { STORIES } = await import('../data/stories.js');
  expect(STORIES).toHaveLength(10);
  expect(STORIES.filter(s => s.highlightProperNames).map(s => s.id)).toEqual(['muoi-nam-giu-kiem-ben-song']);
  const { PROPER_NAME_SEEDS } = await import('../src/features/novel/proper-name-seeds.js');
  expect(Object.keys(PROPER_NAME_SEEDS)).toEqual(['muoi-nam-giu-kiem-ben-song']);
  for (const story of STORIES) {
    const { STORY_INFO } = await import(`../data/${story.id}/info.js`);
    const tap = Object.values(STORY_INFO).find(v => v?.cacChuong?.length);
    const chapter = tap.cacChuong[0];
    const { CHUONG } = await import(`../data/${story.id}/${tap.id}/chuong-${chapter.soChuong}.js`);
    await page.goto(`/truyen/read.html?story=${story.id}&tap=${tap.id}&chuong=${chapter.id}`);
    await expect(page.locator('.reader-content')).toHaveAttribute('aria-busy', 'false');
    expect(await page.locator('#chapter-body > p').allTextContents()).toEqual(CHUONG.noiDung);
    const count = await page.locator('#chapter-body > p > strong').count();
    if (story.highlightProperNames === true) expect(count, story.id).toBeGreaterThan(0);
    else expect(count, story.id).toBe(0);
    expect(await page.locator('#chapter-title strong, #chapter-eyebrow strong, #toc-list strong, nav strong').count()).toBe(0);
  }
  await page.route('**/data/muoi-nam-giu-kiem-ben-song/tap-1/chuong-1.js', route => route.fulfill({
    contentType: 'text/javascript', body: 'export const CHUONG = {soChuong:1,tieuDe:"Fixture",noiDung:["Quỳnh tới. Tôi gọi Quỳnh. “Mai con sang.”"]};',
  }));
  await page.goto('/truyen/read.html?story=muoi-nam-giu-kiem-ben-song&tap=tap-1&chuong=chuong-1');
  await expect(page.locator('#chapter-body > p > strong')).toHaveText(['Quỳnh', 'Quỳnh']);
});

// A newly published module inherits the registry opt-in, without chapter edits.
test('future chapter 420 inherits serial flag', async ({ page }) => {
  await page.route('**/data/muoi-nam-giu-kiem-ben-song/info.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + '\nSTORY_INFO.tap14={id:"tap-14",tenTap:"Tập 14",cacChuong:[{id:"chuong-420",soChuong:420,tieuDe:"Fixture"}]};' });
  });
  await page.route('**/data/muoi-nam-giu-kiem-ben-song/tap-14/chuong-420.js', route => route.fulfill({
    contentType: 'text/javascript', body: 'export const CHUONG={soChuong:420,tieuDe:"Fixture",noiDung:["Lưu gặp Nghiêm. Tôi gọi Quỳnh. Quỳnh quay lại."]};',
  }));
  await page.goto('/truyen/read.html?story=muoi-nam-giu-kiem-ben-song&tap=tap-14&chuong=chuong-420');
  await expect(page.locator('#chapter-body > p > strong')).toHaveText(['Lưu', 'Nghiêm', 'Quỳnh', 'Quỳnh']);
});
