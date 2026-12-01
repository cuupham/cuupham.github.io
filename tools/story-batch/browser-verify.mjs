// Agent-only browser QA. Args: external node_modules directory, evidence directory.
// Requires playwright + @axe-core/playwright installed outside the static site.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {STORIES} from '../../data/stories.js';
import {urlTruyen} from '../../src/features/novel/story-data.js';
const [modules,out] = process.argv.slice(2);
assert(modules&&out,'node browser-verify.mjs NODE_MODULES EVIDENCE_DIR');
const {chromium}=await import(pathToFileURL(path.join(modules,'playwright/index.mjs')));
const {default:AxeBuilder}=await import(pathToFileURL(path.join(modules,'@axe-core/playwright/dist/index.mjs')));
const root=(process.env.TOBIRIFT_QA_ROOT||fileURLToPath(new URL('../../',import.meta.url))).replace(/[/\\]$/,'');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{try{let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(name.endsWith('/'))name+='index.html';const p=path.resolve(root,'.'+name);assert(p.startsWith(root+path.sep));res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');res.end(await readFile(p));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/`;
const expected=Number(process.env.STORY_EXPECTED_CHAPTERS||150);
const firstNew=Number(process.env.STORY_NEW_FIRST||121);
const firstRendered=Number(process.env.STORY_RENDER_FIRST||1);
assert(Number.isInteger(firstRendered)&&firstRendered>=1&&firstRendered<=firstNew);
const chapterCounts=JSON.parse(process.env.STORY_CHAPTER_COUNTS||'{}');
const countFor=id=>chapterCounts[id]??expected;
const ids=['nguoi-vay-trong-luong','hoc-vien-muoi-den','doi-tuan-hanh-so-khong'];
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
await mkdir(out,{recursive:true});
const result={format:'agent-only',browser:browser.version(),firstRenderedChapter:firstRendered,variants:[],runtime:[],pageErrors:[],badResponses:[],linksChecked:0,navigationRetries:[]};
const localLinks=new Set();
async function collect(page){for(const u of await page.locator('a[href]').evaluateAll(as=>as.map(a=>a.href))){if(u.startsWith(base))localLinks.add(u);}}
async function ready(page){await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(70);}
// Rapid navigation may be cancelled by Chromium while the previous document settles.
// Retry only ERR_ABORTED; preserve all final URL/content/HTTP/runtime assertions.
async function navigate(page,url,options){
 for(let attempt=0;attempt<3;attempt++){
  try{return await page.goto(url,options);}
  catch(error){
   if(!String(error).includes('net::ERR_ABORTED')||attempt===2)throw error;
   result.navigationRetries.push({url,attempt:attempt+1,error:'net::ERR_ABORTED'});
   await page.waitForTimeout(100);
  }
 }
}
try {
 await Promise.all(['light','dark'].flatMap(theme=>[390,1440].map(async width=>{
  const context=await browser.newContext({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce'});
  await context.addInitScript(t=>{localStorage.setItem('tobirift-theme',t);localStorage.setItem('tobirift:settings',JSON.stringify({theme:t==='dark'?'den':'trang',fontSize:18,lineHeight:1.8,fontFamily:'sans'}));},theme);
  const page=await context.newPage();
  page.on('pageerror',e=>result.pageErrors.push({theme,width,url:page.url(),error:e.message}));
  page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)result.badResponses.push({url:r.url(),status:r.status()});});
  const variants={theme,width,chapters:0,axePages:0,violations:[],screenshots:[],overflow:[]};
  const shots=[['stories','stories.html'],...ids.flatMap(id=>[[id+'-story',urlTruyen(id)],[id+'-read',`read.html?story=${id}&tap=tap-${Math.ceil((Math.min(firstNew,countFor(id)))/30)}&chuong=chuong-${Math.min(firstNew,countFor(id))}`]])];
  for(const [label,url] of shots){
   await navigate(page,base+url,{waitUntil:'networkidle'});
   if(label==='stories')await page.waitForSelector('.story-card:nth-child(9)');
   else if(label.endsWith('-story'))await page.waitForFunction(n=>document.querySelectorAll('.chapter-list li').length===n,countFor(label.slice(0,-6)));
   else await page.waitForSelector('#chapter-body p');
   await ready(page);await collect(page);
   assert.equal(await page.locator('footer nav a[aria-current="page"]').textContent(),'Truyện');
   const overflow=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
   if(overflow.scroll>overflow.client+1)variants.overflow.push({url,...overflow});
   if(label==='stories'||label.endsWith('-story')){
    const images=page.locator('.story-cover img');
    for(const im of await images.all()){await im.scrollIntoViewIfNeeded();assert(await im.evaluate(i=>i.complete&&i.naturalWidth>0));}
    await page.evaluate(()=>scrollTo(0,0));
   }
   const a=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
   variants.axePages++;variants.violations.push(...a.violations.map(v=>({url,id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})));
   const filename=`${label}-${width}-${theme}.png`;
   await page.screenshot({path:path.join(out,filename),fullPage:false});variants.screenshots.push(filename);
   // Full page evidence for one detail and reader per variant.
   if(label===ids[0]+'-story'||label===ids[0]+'-read')await page.screenshot({path:path.join(out,'full-'+filename),fullPage:true});
  }
  for(const id of ids){
   const {STORY_INFO:info}=await import(new URL(`../../data/${id}/info.js`,import.meta.url));
   await navigate(page,`${base}characters.html?story=${id}`,{waitUntil:'networkidle'});await collect(page);
   assert((await page.textContent('body')).includes(info.nhanVat[0].ten));
   for(let n=firstRendered;n<=countFor(id);n++){
    await navigate(page,`${base}read.html?story=${id}&tap=tap-${Math.ceil((n)/30)}&chuong=chuong-${n}`,{waitUntil:'load'});
    await page.waitForFunction(()=>document.querySelector('#chapter-body p'));
    const {CHUONG:c}=await import(new URL(`../../data/${id}/tap-${Math.ceil(n/30)}/chuong-${n}.js`,import.meta.url));
    assert.equal(await page.locator('#chapter-title').textContent(),`Chương ${n}: ${c.tieuDe}`);
    assert.deepEqual(await page.locator('#chapter-body p').allTextContents(),c.noiDung);
    const bottom=await page.locator('#chapter-nav-bottom a').evaluateAll(as=>as.map(a=>a.href));
    if(n>1)assert(bottom.some(u=>new URL(u).searchParams.get('chuong')===`chuong-${n-1}`));
    if(n<countFor(id))assert(bottom.some(u=>new URL(u).searchParams.get('chuong')===`chuong-${n+1}`));
    assert(!bottom.some(u=>new URL(u).searchParams.get('chuong')===`chuong-${countFor(id)+1}`));
    if(n===firstNew-1||n===firstNew||n===countFor(id)){
     assert.equal(await page.locator('footer nav a[aria-current="page"]').textContent(),'Truyện');
     assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)));
     const a=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
     variants.axePages++;variants.violations.push(...a.violations.map(v=>({url:page.url(),id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})));
     const filename=`${id}-ch${n}-${width}-${theme}.png`;
     await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
     await page.screenshot({path:path.join(out,filename)});variants.screenshots.push(filename);
    }
    await collect(page);variants.chapters++;
   }
  }
  // TOC at end of serial and return to index.
  await page.locator('#toc-open').click();await page.waitForSelector('#toc-sheet:not([hidden])');
  assert.equal(await page.locator('#toc-list .toc-chapters a').count(),countFor(ids.at(-1)));
  await page.locator('#toc-close').click();
  const toc=await page.locator('#ve-muc-luc').getAttribute('href');assert.equal(toc,urlTruyen(ids.at(-1)));
  result.variants.push(variants);console.log(`variant ${width}/${theme}: ${variants.chapters} chapters, ${variants.violations.length} axe issues, ${variants.overflow.length} overflow`);
  await context.close();
 })));
 // Query-aware routes checked in-browser above; request each unique gateway/chapter link too.
 const api=await browser.newContext();
 for(const u of localLinks){const r=await api.request.get(u);assert(r.ok(),`broken ${u}`);result.linksChecked++;}
 await api.close();
 assert.equal(result.badResponses.length,0);assert.equal(result.pageErrors.length,0);
 assert(result.variants.every(v=>v.overflow.length===0));
 result.status=result.variants.every(v=>v.violations.length===0)?'OK':'AXE_REVIEW_REQUIRED';
 await writeFile(path.join(out,'browser-verification.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({status:result.status,variants:result.variants.length,chapters:result.variants.reduce((s,v)=>s+v.chapters,0),axePages:result.variants.reduce((s,v)=>s+v.axePages,0),links:result.linksChecked,errors:result.pageErrors.length,badResponses:result.badResponses.length}));
}finally{await browser.close();await new Promise(r=>server.close(r));}
