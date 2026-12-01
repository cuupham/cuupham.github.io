// Agent-only: node tools/illustrations/freeze.mjs EXTERNAL_ART_DIR
// Freeze checks hashes of chapter TEXT, not illustration metadata appended later.
import assert from 'node:assert/strict';
import { readFile, writeFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { STORIES } from '../../data/stories.js';
import { layCacTap } from '../../src/features/novel/story-data.js';
const output=process.argv[2]; assert(output,'external artifact directory required');
const sha=s=>createHash('sha256').update(s).digest('hex');
const ids=['nguoi-vay-trong-luong','hoc-vien-muoi-den','doi-tuan-hanh-so-khong'];
const expectedChapters=Number(process.env.STORY_EXPECTED_CHAPTERS || 30);
const freeze={format:'agent-only',commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),stories:[]};
for(const id of ids){
 assert(STORIES.some(s=>s.id===id));
 const {STORY_INFO:info}=await import(`../../data/${id}/info.js`);
 await access(`data/${id}/BIBLE.md`);
 const chapters=[];
 for(const tap of layCacTap(info))for(const meta of tap.cacChuong){
  const {CHUONG:c}=await import(`../../data/${id}/${tap.id}/${meta.id}.js`);
  assert.equal(c.id,meta.id);assert.equal(c.soChuong,meta.soChuong);assert.equal(c.tieuDe,meta.tieuDe);
  assert(c.noiDung.length>=5&&c.noiDung.every(p=>typeof p==='string'&&p.trim()));
  assert(!chapters.some(x=>x.key===`${tap.id}/${c.id}`));
  chapters.push({key:`${tap.id}/${c.id}`,textHash:sha(JSON.stringify({id:c.id,soChuong:c.soChuong,tieuDe:c.tieuDe,arc:c.arc,noiDung:c.noiDung})),paragraphHashes:c.noiDung.map(sha)});
 }
 assert.equal(chapters.length,expectedChapters);freeze.stories.push({id,chapters});
}
const dest=path.join(output,'text-freeze.json');
try{
 const old=JSON.parse(await readFile(dest,'utf8'));
 assert.deepEqual(freeze.stories,old.stories,'STALE: chapter text/anchor changed; invalidate illustration and re-review');
 console.log(`freeze OK: ${ids.length*expectedChapters} chapters unchanged`);
}catch(e){if(e.code!=='ENOENT')throw e;await writeFile(dest,JSON.stringify(freeze,null,2)+'\n');console.log(`frozen: ${ids.length*expectedChapters} chapters`);}
