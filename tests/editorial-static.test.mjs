import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ARTICLES } from '../data/articles.js';
import { PILOT_IDS, readingHref, readingLinks, readingPage } from '../scripts/article-static.mjs';
import { articleHeadingId } from '../src/features/catalog/article-heading.js';

const pilots = PILOT_IDS.map(id => ARTICLES.find(a => a.id === id));
for (const article of pilots) {
  test(`static reading parity: ${article.id}`, () => {
    const output = readingPage(article);
    assert.equal(readFileSync(new URL(`..${readingHref(article)}`, import.meta.url), 'utf8'), output);
    assert.equal([...output.matchAll(/<h1>/g)].length, 1);
    assert.match(output, /<link rel="canonical" href="https:\/\/cuupham\.github\.io\/bai-viet\/bai-viet\.html\?bai=/);
    assert.ok(output.includes(article.href));
    assert.doesNotMatch(output, /<script|<img|Trong bài này|phút đọc/i);
    for (const match of article.body.join('\n').matchAll(/<h2(?: id="([^"]+)")?>([^<]+)<\/h2>/g)) {
      assert.ok(output.includes(`<h2 id="${match[1] || articleHeadingId(match[2])}">`));
    }
  });
}
test('no-script links resolve from both existing entry points', () => {
  for (const file of ['index.html', 'bai-viet.html']) {
    const html = readFileSync(new URL(`../bai-viet/${file}`, import.meta.url), 'utf8');
    assert.ok(html.includes(readingLinks(pilots)));
  }
});
test('static template escapes metadata and rejects changed permalink or unsupported media', () => {
  const base = pilots[0];
  const title = readingPage({ ...base, title: 'Điều “mới” & < mẫu', excerpt: '" onload="bad' });
  assert.match(title, /Điều “mới” &amp; &lt; mẫu/);
  assert.match(title, /&quot; onload=&quot;bad/);
  assert.throws(() => readingPage({...base,href:'/khac'}), /permalink/);
  assert.throws(() => readingPage({...base,body:['<p>Nội dung</p><img src="/a.png" alt="">']}), /no-image/);
});

test('static crosslinks keep old fragments and point readers directly to the destination', () => {
  const example = {...pilots[0], body: [
    '<p><a href="/bai-viet/bai-viet.html?bai=tin-cong-nghe-giua-thang-12#chien-thuat">Robot</a></p>',
    '<h2 id="thu-nghiem">Thử &amp; nghiệm</h2>',
  ]};
  const html = readingPage(example);
  assert.match(html, /href="\/bai-viet\/doc\/tin-cong-nghe-giua-thang-12\.html#chien-thuat"/);
  assert.match(html, /<h2 id="thu-nghiem">Thử &amp; nghiệm<\/h2>/);
  assert.throws(() => readingPage({...pilots[0],body:['<h2>Thử &amp; nghiệm</h2>']}), /explicit stable id/);
});
