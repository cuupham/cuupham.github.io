// Agent-only data audit. node tools/story-batch/verify.mjs
import assert from 'node:assert/strict';
import { readdir, readFile, access } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { STORIES, TRANG_THAI } from '../../data/stories.js';
import { layCacTap, urlTruyen, urlNhanVat, urlDocChuong } from '../../src/features/novel/story-data.js';
const root = fileURLToPath(new URL('../../', import.meta.url));
const expectedChapters = Number(process.env.STORY_EXPECTED_CHAPTERS || 150);
const firstNewChapter = Number(process.env.STORY_NEW_FIRST || 121);
const expectedTarget = Number(process.env.STORY_EXPECTED_TARGET || 300);
const expectedArcs = Number(process.env.STORY_EXPECTED_ARCS || expectedTarget / 30);
// Explicit partial-progress audit; omitted mapping keeps strict full-batch defaults.
const chapterCounts = JSON.parse(process.env.STORY_CHAPTER_COUNTS || '{}');
const chapterWordCounts = [];
const newIds = ['nguoi-vay-trong-luong','hoc-vien-muoi-den','doi-tuan-hanh-so-khong'];
const seen = new Set(), paragraphs = new Set(), rows = [], links = [];
assert.equal(STORIES.length, 9);
for (const story of STORIES) {
  assert(!seen.has(story.id)); seen.add(story.id);
  assert(Object.values(TRANG_THAI).includes(story.trangThai));
  await access(path.join(root, story.bia));
  const { STORY_INFO: info } = await import(pathToFileURL(path.join(root, 'data', story.id, 'info.js')));
  assert.equal(info.id, story.id); assert.equal(info.tieuDe, story.tieuDe);
  const episodes = layCacTap(info);
  assert.deepEqual(episodes.map(t=>t.id), story.cacTap);
  links.push(urlTruyen(story.id), urlNhanVat(story.id));
  let addedWords = 0, addedCount = 0;
  let words = 0, count = 0, smallest = Infinity, largest = 0;
  for (const episode of episodes) {
    for (const [index, meta] of episode.cacChuong.entries()) {
      const { CHUONG: c } = await import(pathToFileURL(path.join(root, 'data', story.id, episode.id, `chuong-${meta.soChuong}.js`)));
      for (const key of ['id','soChuong','tieuDe']) assert.equal(c[key], meta[key]);
      assert.equal(c.soChuong, count + 1);
      assert(c.noiDung.length > 0 && c.noiDung.every(p=>typeof p==='string' && p.trim()));
      links.push(urlDocChuong(story.id, episode.id, meta.id));
      const wc = c.noiDung.join(' ').trim().split(/\s+/u).length;
      words += wc; count++; if(c.soChuong>=firstNewChapter){addedWords+=wc;addedCount++;if(newIds.includes(story.id)){assert(wc>=700 && wc<=800,`${story.id}/${c.id}: ${wc} words`);chapterWordCounts.push({story:story.id,chapter:c.soChuong,words:wc});}} smallest=Math.min(smallest,wc);largest=Math.max(largest,wc);
      if(newIds.includes(story.id)) {
        assert(c.noiDung.length >= 5); assert.equal(c.arc, meta.arc); assert.equal(c.arc,`arc-${String(Math.floor((c.soChuong-1)/30)+1).padStart(2,'0')}`);
        for(const p of c.noiDung){assert(!paragraphs.has(p),'duplicate paragraph');paragraphs.add(p);}
        assert(!/(?:TODO|TBD|PLACEHOLDER|Codex|ChatGPT|AI-generated)/i.test(c.noiDung.join(' ')));
      }
    }
    const disk = (await readdir(path.join(root,'data',story.id,episode.id))).filter(n=>/^chuong-\d+\.js$/.test(n));
    assert.equal(disk.length, episode.cacChuong.length);
  }
  if(newIds.includes(story.id)) {
    assert.equal(count,chapterCounts[story.id] ?? expectedChapters);assert.equal(info.mucTieuChuong,expectedTarget);
    assert.equal(info.cacArc.length,expectedArcs);
    for(const [i,a] of info.cacArc.entries()) {
      assert.equal(a.tuChuong,i*30+1);assert.equal(a.denChuong,(i+1)*30);
      assert(a.suKien && a.tienTrien);
    }
    await access(path.join(root,'data',story.id,'BIBLE.md'));
    rows.push({id:story.id,title:story.tieuDe,chapters:count,words,addedChapters:addedCount,addedWords,chapterMin:smallest,chapterMax:largest,cover:story.bia,target:expectedTarget});
  }
}
let staticRefs = 0;
async function walk(dir){
 for(const d of await readdir(dir,{withFileTypes:true})){
  if(['.git','node_modules','_site','docs'].includes(d.name))continue;
  const p=path.join(dir,d.name);
  if(d.isDirectory()){await walk(p);continue;}
  if(!/\.(?:html|js|css)$/.test(p))continue;
  const s=await readFile(p,'utf8');
  const refs=p.endsWith('.html')?[...s.matchAll(/(?:href|src|poster)="([^"]+)"/g)].map(m=>m[1]) :p.endsWith('.css')?[...s.matchAll(/url\(["']?([^\s"')]+)/g)].map(m=>m[1]):[...s.matchAll(/(?:from\s*|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)/g)].map(m=>m[1]);
  for(const ref of refs){
    if(/^(?:https?:|data:|mailto:|tel:|#|\/\/)/.test(ref)||ref.includes('${'))continue;
    const clean=decodeURIComponent(ref.split(/[?#]/)[0]);if(!clean)continue;
    await access(path.resolve(ref.startsWith('/')?root:path.dirname(p),clean.replace(/^\//,'')));staticRefs++;
  }
 }
}
await walk(root);
console.log(JSON.stringify({format:'agent-only',wordCountMethod:'noiDung only; Unicode whitespace-separated tokens (Vietnamese syllabic word count)',stories:rows,newChapterWordCounts:chapterWordCounts,registryStories:STORIES.length,registryChapterLinks:links.filter(u=>u.startsWith('read')).length,staticRefs,status:'OK'},null,2));
