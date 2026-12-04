const { test, expect } = require('@playwright/test');
const serial = 'ho-khau-cua-nguoi-chua-sinh';
const url = (n, tap = Math.ceil(n / 30)) => `/truyen/read.html?story=${serial}&tap=tap-${tap}&chuong=chuong-${n}`;

test('typed DOM preserves Unicode/whitespace/literal markup, alias/repeat/debut/reset', async ({ page }) => {
  await page.goto('/truyen/read.html');
  const result = await page.evaluate(async () => {
    const { createChapterHighlighter, appendHighlightedText } = await import('/src/features/novel/proper-names.js');
    const info = { kyThuat: [{ id: 'doc', ten: 'Đọc Chồng', aliases: ['Chồng Bản'], firstNamedChapter: 2 }], highlightTechniques: { fromChapter: 3, mode: 'first-per-chapter' } };
    const paragraphs = ['<img src=x onerror=alert(1)> Đọc\tChồng & Lê Miên.', 'Chồng Bản Đọc Chồng Lê Miên. <strong>x</strong>'];
    const render = chapter => {
      const highlighter = createChapterHighlighter(paragraphs, { info, chapter, knownNames: ['Đọc Chồng', 'Chồng Bản', 'Lê Miên'] });
      const div = document.createElement('div');
      for (const text of paragraphs) { const p = document.createElement('p'); appendHighlightedText(p, text, highlighter(text)); div.append(p); }
      return { texts: [...div.children].map(p => p.textContent), techniques: [...div.querySelectorAll('.reader-technique')].map(n => n.textContent), names: [...div.querySelectorAll('strong')].map(n => n.textContent), injection: div.querySelectorAll('img,script,strong strong,.reader-technique strong').length };
    };
    return { paragraphs, before: render(2), at: render(3), reset: render(4) };
  });
  for (const r of [result.before, result.at, result.reset]) { expect(r.texts).toEqual(result.paragraphs); expect(r.injection).toBe(0); }
  expect(result.before.techniques).toEqual([]);
  expect(result.before.names).toEqual(['Đọc\tChồng', 'Lê Miên', 'Chồng Bản', 'Đọc Chồng', 'Lê Miên']);
  expect(result.at.techniques).toEqual(['Đọc\tChồng']);
  expect(result.at.names).toEqual(['Lê Miên', 'Lê Miên']);
  expect(result.reset).toEqual(result.at);
});

for (const width of [390, 1440]) for (const theme of ['light', 'dark']) {
  test(`gate/reset fixture + historical/completed controls ${width}/${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript(theme => { localStorage.setItem('tobirift-theme', theme); localStorage.setItem('tobirift:settings', JSON.stringify({theme: theme === 'dark' ? 'den' : 'trang'})); }, theme);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const { STORY_INFO } = await import(`../data/${serial}/info.js`);
    const gate = STORY_INFO.highlightTechniques.fromChapter;
    await page.route(`**/data/${serial}/info.js`, async route => {
      const response = await route.fetch();
      const fixture = [gate, gate + 1].map(n => `STORY_INFO.tap${Math.ceil(n / 30)}={id:'tap-${Math.ceil(n / 30)}',tenTap:'Fixture',cacChuong:[{id:'chuong-${n}',soChuong:${n},tieuDe:'Fixture'}]};`).join('\n');
      // Both fixture chapters must coexist when sharing a volume.
      const n = gate, m = gate + 1, tap = Math.ceil(n / 30);
      const extra = Math.ceil(m / 30) === tap ? `STORY_INFO.tap${tap}.cacChuong.push({id:'chuong-${n}',soChuong:${n},tieuDe:'Fixture'});` : '';
      await route.fulfill({ response, body: await response.text() + '\n' + fixture + '\n' + extra });
    });
    const paragraphs = ['Đọc Chồng. Lê Miên thử Đọc Chồng.', 'Lê Miên gọi Đọc Chồng.'];
    for (const n of [gate, gate + 1]) {
      await page.route(`**/data/${serial}/tap-${Math.ceil(n / 30)}/chuong-${n}.js`, route => route.fulfill({ contentType: 'text/javascript', body: `export const CHUONG=${JSON.stringify({ soChuong: n, tieuDe: 'Fixture', noiDung: paragraphs })};` }));
      await page.goto(url(n));
      await expect(page.locator('.reader-content')).toHaveAttribute('aria-busy', 'false');
      expect(await page.locator('#chapter-body > p').allTextContents()).toEqual(paragraphs);
      await expect(page.locator('.reader-technique')).toHaveText(['Đọc Chồng']);
      await expect(page.locator('#chapter-body strong')).toHaveText(['Lê Miên', 'Lê Miên']);
      const style = await page.locator('.reader-technique').evaluate(n => { const t = getComputedStyle(n), p = getComputedStyle(n.parentElement), s = getComputedStyle(n.parentElement.querySelector('strong')); return [t.fontWeight, s.fontWeight, t.color, p.color]; });
      expect(style[0]).toBe(style[1]); expect(style[2]).toBe(style[3]);
      expect(await page.locator('#chapter-title .reader-technique, #toc-list .reader-technique, strong .reader-technique').count()).toBe(0);
      expect(await page.locator('html').getAttribute('data-theme')).toBe(theme);
      expect(await page.locator('#reader').getAttribute('data-reader-theme')).toBe(theme === 'dark' ? 'den' : 'trang');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      console.log(JSON.stringify({ fixture: n, width, theme, technique: 1, strong: 2 }));
    }
    await page.unroute(`**/data/${serial}/info.js`);
    for (const [story, n, tap] of [[serial, 17, 1], ['muoi-nam-giu-kiem-ben-song', 420, 14]]) {
      const { CHUONG } = await import(`../data/${story}/tap-${tap}/chuong-${n}.js`);
      await page.goto(`/truyen/read.html?story=${story}&tap=tap-${tap}&chuong=chuong-${n}`);
      await expect(page.locator('.reader-content')).toHaveAttribute('aria-busy', 'false');
      expect(await page.locator('#chapter-body > p').allTextContents()).toEqual(CHUONG.noiDung);
      expect(await page.locator('.reader-technique').count()).toBe(0);
      if (story === serial) expect(await page.locator('#chapter-body strong').allTextContents()).toContain('Đọc Chồng');
    }
    expect(errors).toEqual([]);
  });
}
