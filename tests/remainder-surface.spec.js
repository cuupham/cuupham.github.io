const { test, expect } = require('@playwright/test');
const { readFileSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const surfaces=[['detail','/truyen/doi-chong.html','#tap-list > li'],['reader','/truyen/read.html?story=doi-chong&tap=tap-1&chuong=chuong-1','#chapter-body p'],['characters','/truyen/characters.html?story=doi-chong','.spoiler-toggle'],['404','/404.html','.recovery-links']];
for(const [name,path,ready] of surfaces) for(const width of [1440,390]) for(const theme of ['light','dark']) {
 test(`remainder ${name} ${width} ${theme}: navigation, quiet chrome and AA`,async({page,request})=>{
  await page.setViewportSize({width,height:width===390?844:1000});
  await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
  await page.addInitScript(t=>localStorage.setItem('tobirift-theme',t),theme);
  await page.goto(path);await expect(page.locator(ready).first()).toBeVisible();await page.evaluate(()=>document.fonts.ready);
  await expect(page.locator('.site-header').getByRole('link',{name:'Trang chủ',exact:true})).toHaveCount(0);
  await expect(page.locator('.site-header').getByRole('link',{name:'Tobirift',exact:true})).toHaveAttribute('href','/');
  for(const h of await page.locator('h1:visible,h2:visible').all()) await expect(h).not.toHaveText(/\.$/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
  await page.addScriptTag({content:axe});
  expect(await page.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})))).toEqual([]);
  if(process.env.SURFACE_EVIDENCE) {
   mkdirSync(process.env.SURFACE_EVIDENCE,{recursive:true});
   await page.screenshot({path:resolve(process.env.SURFACE_EVIDENCE,`after-${name}-${width}-${theme}.png`),fullPage:name!=='reader'});
  }
  if(name==='detail' && width===390) {
   expect((await page.locator('#story-title').boundingBox()).y).toBeLessThan(260);
   const art = page.locator('#story-content > .novel-artwork');
   if (await art.count()) {
    await expect(art).toBeVisible();
    expect((await art.boundingBox()).y).toBeGreaterThan((await page.locator('#link-doc-dau').boundingBox()).y);
   }
   await expect(page.locator('#link-doc-dau')).toBeInViewport();
   await expect(page.locator('#story-hero .story-cover')).toBeVisible();
  }
  if(name==='characters') {
   const toggle=page.locator('.spoiler-toggle');await expect(toggle).toHaveAttribute('aria-expanded','false');
   await toggle.focus();await page.keyboard.press('Enter');await expect(toggle).toHaveAttribute('aria-expanded','true');
   await expect(page.locator('.character-card').first()).toBeVisible();
  }
  if(name==='404') {
   await expect(page.locator('.recovery-links a')).toHaveCount(3);
   for(const a of await page.locator('.recovery-links a').all()) expect((await request.get(await a.getAttribute('href'))).status()).toBe(200);
   await page.locator('.theme-toggle').click();await expect(page.locator('html')).toHaveAttribute('data-theme',theme==='light'?'dark':'light');
  }
 });
}
