const { test, expect } = require('@playwright/test');

const modulePath = '../src/features/novel/proper-names.js';
async function marked(paragraphs, names = []) {
  const { createNameHighlighter } = await import(modulePath);
  const highlight = createNameHighlighter(paragraphs, names);
  return paragraphs.map(p => highlight(p).map(s => p.slice(s.start, s.end)));
}

test('screenshot paragraph: all Lưu/Nghiêm; ordinary sentence and dialogue starts excluded', async () => {
  const { CHUONG } = await import('../data/muoi-nam-giu-kiem-ben-song/tap-1/chuong-1.js');
  const { PROPER_NAME_SEEDS } = await import('../src/features/novel/proper-name-seeds.js');
  const result = await marked(CHUONG.noiDung, PROPER_NAME_SEEDS['muoi-nam-giu-kiem-ben-song']);
  expect(result.at(-1)).toEqual(['Lưu', 'Nghiêm', 'Lưu', 'Lưu']);
  expect(result[0]).toContain('Tạ Lưu');
  expect(result[0]).toContain('Bến Vạc');
  expect(result[2]).toContain('Vũ Nghiêm');
});

test('known names and given-name suffixes work at sentence and quotation starts', async () => {
  const { namesFromInfo } = await import(modulePath);
  const names = namesFromInfo({ nhanVat: [{ ten: 'Vũ Nghiêm' }, { ten: 'Từ Cát' }, { ten: 'Người kể' }] });
  expect(await marked(['“Nghiêm!” Vũ Nghiêm đáp. Từ Cát đến. Từ bờ bên kia. Người kể.'], names))
    .toEqual([['Nghiêm', 'Vũ Nghiêm', 'Từ Cát']]);
});

test('unknown sentence starts need mid-sentence evidence; dialogue starts and ellipses reset', async () => {
  expect(await marked(['Chiều xuống. “Mai con sang.” — Không đi! Chỉ hỏi… Cậu về. Đến bờ. Từ xa. Dưới đèn.']))
    .toEqual([[]]);
  expect(await marked(['Vẹn đứng đó. “Vẹn?” Tôi gọi Vẹn.', '“Lạ tên.” Quỳnh ra cửa.']))
    .toEqual([['Vẹn', 'Vẹn', 'Vẹn'], []]);
  expect(await marked(['Trần Vỹ đứng đó. Người gọi Trần Vỹ.']))
    .toEqual([['Trần Vỹ', 'Trần Vỹ']]);
  expect(await marked(['“Quỳnh ra cửa.”', 'NASA xuất hiện.'])) .toEqual([[], []]);
  expect(await marked(['Bến mở cửa. Tôi tới Bến Vạc.'])).toEqual([['Bến Vạc']]);
});

test('punctuation, repeated names, acronyms, digits and multiword entities preserve boundaries', async () => {
  expect(await marked(['Tôi gặp (Tạ Lưu), Tạ Lưu… rồi Tạ Lưu! Ở Thanh Huyền Tông, ông mở WHO lúc 12:30, mã 10A3.', 'WHO gọi.'], ['Tạ Lưu']))
    .toEqual([['Tạ Lưu', 'Tạ Lưu', 'Tạ Lưu', 'Thanh Huyền Tông', 'WHO'], ['WHO']]);
  expect(await marked(['Tôi gặp Jean-Luc ở Hà Nội. Jean-Luc về.'], ['Hà Nội']))
    .toEqual([['Jean-Luc', 'Hà Nội', 'Jean-Luc']]);
  const text = 'Tôi gặp Ta\u0323 Lu\u031bu. Ta\u0323 Lu\u031bu về.';
  expect((await marked([text], ['Tạ Lưu']))[0]).toHaveLength(2);
});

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
