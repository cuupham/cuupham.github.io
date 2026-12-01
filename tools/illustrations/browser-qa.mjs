// Agent-only browser evidence; self-contained static preview server.
// node tools/illustrations/browser-qa.mjs EXTERNAL_NODE_MODULES EXTERNAL_EVIDENCE_DIR
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {STORIES} from '../../data/stories.js';
import {layCacTap,urlTruyen,urlDocChuong} from '../../src/features/novel/story-data.js';
const [modules,out]=process.argv.slice(2);assert(modules&&out);
const root=fileURLToPath(new URL('../../',import.meta.url));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{try{let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(name.endsWith('/'))name+='index.html';const p=path.resolve(root,'.'+name);if(!p.startsWith(root))throw Error();res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');res.end(await readFile(p));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/`;
const {chromium}=await import(pathToFileURL(path.join(modules,'playwright/index.mjs')));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const expectedChapters=Number(process.env.STORY_EXPECTED_CHAPTERS || 30);
const firstArtChapter=Number(process.env.ART_FIRST_CHAPTER || 1);
const resumeChapter=Number(process.env.ART_RESUME_CHAPTER || 15);
const ids=STORIES.filter(s=>s.trangChiTiet && (!process.env.ART_STORY_FILTER || s.id===process.env.ART_STORY_FILTER));const evidence={format:'agent-only',pages:0,illustrations:0,headers:0,errors:[],badResponses:[],budgets:[],fallback:[],scrollResume:[]};
await mkdir(out,{recursive:true});
try{
 for(const width of (process.env.ART_QA_FAILURE_ONLY ? [] : [390,1440])){
  const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:Number(process.env.ART_DPR || 1),colorScheme:width===390?'dark':'light'});const page=await context.newPage();
  page.on('pageerror',e=>evidence.errors.push(e.message));page.on('response',r=>{if(r.status()>=400)evidence.badResponses.push({url:r.url(),status:r.status()});});
  for(const story of ids){
   await page.goto(base+urlTruyen(story.id));await page.waitForSelector(`.chapter-list li:nth-child(${expectedChapters})`);await page.evaluate(()=>document.fonts.ready);
   assert.equal(await page.title(),story.tieuDe+' — Tobirift');
   const meta=await page.content();assert(meta.includes('rel="canonical"'));assert(meta.includes(story.bia));
   if(story.anhDauTrang){await page.waitForFunction(()=>document.querySelector('.novel-artwork img')?.naturalWidth>0);evidence.headers++;}
   const sizes=await page.locator('#story-content img').evaluateAll(imgs=>imgs.map(i=>({src:i.currentSrc,width:i.width,height:i.height})));
   let bytes=0;for(const i of sizes){assert(i.width>0&&i.height>0);bytes+=(await stat(path.join(root,new URL(i.src).pathname))).size;}
   evidence.budgets.push({story:story.id,width,storyBytes:bytes});assert(bytes<=350000,'story page image budget');
   await page.screenshot({path:path.join(out,`${story.id}-story-${width}.png`),fullPage:false});
   const {STORY_INFO:info}=await import(`../../data/${story.id}/info.js`);
   for(const tap of layCacTap(info))for(const meta of tap.cacChuong){
    const {CHUONG:c}=await import(`../../data/${story.id}/${tap.id}/${meta.id}.js`);
    if(!c.minhHoa || c.soChuong<firstArtChapter || process.env.ART_QA_PAGE_ONLY) continue;
    await page.goto(base+urlDocChuong(story.id,tap.id,c.id));await page.waitForSelector('#chapter-body p');
    assert.deepEqual(await page.locator('#chapter-body > p').allTextContents(),c.noiDung);evidence.pages++;
    if(c.minhHoa){const frame=page.locator('#chapter-body .novel-artwork');assert.equal(await frame.count(),1);await frame.scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('#chapter-body .novel-artwork img')?.naturalWidth>0);const im=frame.locator('img');assert.equal(await im.getAttribute('alt'),c.minhHoa.alt);assert(await im.getAttribute('srcset'));assert.equal(await im.getAttribute('width'),String(c.minhHoa.width));evidence.illustrations++;}
    assert(await page.locator('#ve-muc-luc').getAttribute('href')===urlTruyen(story.id));
    if(c.minhHoa?.sauDoan>0){
     assert.equal(await page.locator('#chapter-body .novel-artwork').evaluate(el=>el.previousElementSibling?.textContent),c.noiDung[c.minhHoa.sauDoan-1],'scene placement anchor');
    }
    const links=await page.locator('#chapter-nav-bottom a').evaluateAll(as=>as.map(a=>a.getAttribute('href')));
    const ordered=layCacTap(info).flatMap(t=>t.cacChuong.map(ch=>({tap:t.id,id:ch.id})));
    const at=ordered.findIndex(ch=>ch.tap===tap.id&&ch.id===c.id);
    const expectedNav=[ordered[at-1],ordered[at+1]].filter(Boolean).map(ch=>urlDocChuong(story.id,ch.tap,ch.id));
    assert.deepEqual(links,expectedNav,'previous/next chapter boundaries');
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1);assert(!overflow,'mobile overflow');
   }
  }
  await page.goto(base+'stories.html');await page.waitForSelector('.story-card:nth-child(9)');let bytes=0;
  for(const im of await page.locator('.story-cover img').all()){await im.scrollIntoViewIfNeeded();await im.evaluate(i=>i.decode());const src=await im.evaluate(i=>i.currentSrc);bytes+=(await stat(path.join(root,new URL(src).pathname))).size;}
  assert(bytes<=300000,'nine small covers budget');evidence.budgets.push({listingWidth:width,bytes});
  await context.close();
 }
 evidence.loading=[];
 for(const story of ids)for(const height of [300,1400]){
  const context=await browser.newContext({viewport:{width:390,height}});const page=await context.newPage();
  await page.goto(base+urlDocChuong(story.id,'tap-1',`chuong-${firstArtChapter}`));
  const state=await page.locator('#chapter-body .novel-artwork').evaluate(el=>({top:el.getBoundingClientRect().top,loading:el.querySelector('img').loading}));
  assert.equal(state.loading,state.top<height?'eager':'lazy','initial viewport loading policy');
  evidence.loading.push({story:story.id,height,...state});await context.close();
 }
 // Delayed and failed image requests must reserve identical layout and resume position.
 for(const mode of ['delayed','failure']){
  const context=await browser.newContext({viewport:{width:390,height:900}});
  await context.addInitScript(n=>localStorage.setItem('tobirift:progress:nguoi-vay-trong-luong',JSON.stringify({tap:'tap-1',chuong:`chuong-${n}`,scrollY:300})),firstArtChapter);
  const page=await context.newPage();let release;const gate=new Promise(r=>release=r);
  await page.route('**/assets/images/illustrations/**',async route=>{await gate;mode==='failure'?await route.abort():await route.continue();});
  await page.goto(base+urlDocChuong('nguoi-vay-trong-luong','tap-1',`chuong-${firstArtChapter}`),{waitUntil:'domcontentloaded'});await page.waitForSelector('.novel-artwork');await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(150);
  const before=await page.locator('.novel-artwork').boundingBox();const y0=await page.evaluate(()=>scrollY);release();
  if(mode==='failure')await page.waitForSelector('.novel-artwork-fallback:not([hidden])');else await page.waitForFunction(()=>document.querySelector('.novel-artwork img').naturalWidth>0);
  const after=await page.locator('.novel-artwork').boundingBox();const y1=await page.evaluate(()=>scrollY);
  console.log(JSON.stringify({mode,before,after,y0,y1}));
  assert(Math.abs(before.height-after.height)<1);assert(Math.abs(y1-y0)<1);assert(Math.abs(y0-300)<2,'resume target');
  evidence.fallback.push({mode,heightBefore:before.height,heightAfter:after.height,imageLayoutShift:0});evidence.scrollResume.push({mode,before:y0,after:y1});
  await page.screenshot({path:path.join(out,`${mode}-mobile.png`)});await context.close();
 }
 if(process.env.ART_QA_EXTENDED){
  evidence.extended=[];
  for(const story of ids)for(const theme of ['trang','sepia','den']){
   const context=await browser.newContext({viewport:{width:390,height:900},deviceScaleFactor:3});
   await context.addInitScript(({theme})=>localStorage.setItem('tobirift:settings',JSON.stringify({theme,fontSize:22,lineHeight:1.9,fontFamily:'serif'})),{theme});
   const page=await context.newPage();
   await page.route('**/assets/images/illustrations/**',async route=>{await new Promise(r=>setTimeout(r,200));await route.continue();});
   await page.goto(base+urlDocChuong(story.id,'tap-1',`chuong-${resumeChapter}`));await page.evaluate(()=>document.fonts.ready);
   await page.waitForSelector('.novel-artwork');
   assert.equal(await page.locator('#reader').getAttribute('data-reader-theme'),theme);
   assert.equal(await page.locator('#reader').evaluate(e=>getComputedStyle(e).getPropertyValue('--reader-font-size').trim()),'22px');
   const max=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
   for(const [position,target] of [['start',0],['middle',Math.round(max/2)],['end',max-5]]){
    await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),target);await page.waitForTimeout(450);
    const y0=await page.evaluate(()=>scrollY);await page.reload({waitUntil:'domcontentloaded'});await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
    const y1=await page.evaluate(()=>scrollY);assert(Math.abs(y1-y0)<2,`${story.id}/${theme}/${position} resume ${y0}->${y1}`);
    evidence.extended.push({story:story.id,theme,font:22,position,before:y0,after:y1});
   }
   await page.locator('#toc-open').click();assert.equal(await page.locator('#toc-list .toc-chapters a').count(),expectedChapters);await page.locator('#toc-close').click();
   const nav=page.locator('#chapter-nav-bottom a');const hrefs=await nav.evaluateAll(as=>as.map(a=>a.getAttribute('href')));
   assert(hrefs.some(h=>h.includes(`chuong-${resumeChapter-1}`))&&hrefs.some(h=>h.includes(`chuong-${resumeChapter+1}`)));
   await page.goto(base+urlTruyen(story.id));await page.waitForSelector('#resume-tiep');assert((await page.locator('#resume-tiep').getAttribute('href')).includes(`chuong-${resumeChapter}`));
   const chapterRequests=[];page.on('request',r=>{if(r.url().includes('/illustrations/'))chapterRequests.push(r.url());});await page.reload();assert.equal(chapterRequests.length,0,'story index must not request chapter images');
   await context.close();
  }
  evidence.failedStoryArtwork=[];
  for(const story of ids){
   const context=await browser.newContext({viewport:{width:390,height:900}});const page=await context.newPage();let release;const gate=new Promise(r=>release=r);
   await page.route(/\/assets\/images\/(covers|headers)\//,async route=>{await gate;await route.abort();});
   await page.goto(base+urlTruyen(story.id),{waitUntil:'domcontentloaded'});await page.waitForSelector('.novel-artwork');await page.evaluate(()=>document.fonts.ready);
   const before=await page.locator('.novel-artwork').boundingBox();release();await page.waitForSelector('.novel-artwork-fallback:not([hidden])');await page.waitForSelector('.story-cover [role="img"]');
   const after=await page.locator('.novel-artwork').boundingBox();assert(Math.abs(before.height-after.height)<1);assert(await page.locator('.story-cover').evaluate(e=>e.getBoundingClientRect().height)>0);
   evidence.failedStoryArtwork.push({story:story.id,headerBefore:before.height,headerAfter:after.height,coverFallback:true});await context.close();
  }
 }
 assert.equal(evidence.errors.length,0);assert.equal(evidence.badResponses.length,0);evidence.status='OK';
 await writeFile(path.join(out,'browser-qa.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));
}finally{await browser.close();await new Promise(r=>server.close(r));}
