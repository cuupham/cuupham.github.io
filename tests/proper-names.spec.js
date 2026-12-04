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

test('opted-in serials highlight names; nine legacy serials preserve text and DOM', async ({ page }) => {
  test.setTimeout(120000);
  const { STORIES } = await import('../data/stories.js');
  expect(STORIES.filter(s => s.highlightProperNames !== true)).toHaveLength(9);
  expect(STORIES.filter(s => s.highlightProperNames).map(s => s.id)).toEqual(expect.arrayContaining(['ho-khau-cua-nguoi-chua-sinh', 'muoi-nam-giu-kiem-ben-song']));
  const { PROPER_NAME_SEEDS } = await import('../src/features/novel/proper-name-seeds.js');
  expect(Object.keys(PROPER_NAME_SEEDS).sort()).toEqual(STORIES.filter(s => s.highlightProperNames === true).map(s => s.id).sort());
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

for (const width of [1280, 390]) {
  test(`ho-khau first/latest canon names render at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const { STORY_INFO } = await import('../data/ho-khau-cua-nguoi-chua-sinh/info.js');
    const chapters = Object.values(STORY_INFO).filter(v => v?.cacChuong?.length)
      .flatMap(tap => tap.cacChuong.map(chapter => ({ tap: tap.id, ...chapter })))
      .sort((a, b) => a.soChuong - b.soChuong);
    for (const chapter of [chapters[0], chapters.at(-1)]) {
      await page.goto(`/truyen/read.html?story=ho-khau-cua-nguoi-chua-sinh&tap=${chapter.tap}&chuong=${chapter.id}`);
      await expect(page.locator('.reader-content')).toHaveAttribute('aria-busy', 'false');
      const names = await page.locator('#chapter-body > p > strong').allTextContents();
      expect(names.length).toBeGreaterThan(0);
      const text = await page.locator('#chapter-body').textContent();
      for (const name of ['Lê Miên', 'Túc']) {
        if (chapter.soChuong === 1 || text.includes(name)) expect(names).toContain(name);
      }
      console.log(JSON.stringify({ width, chapter: chapter.soChuong, strong: names.length }));
    }
  });
}
