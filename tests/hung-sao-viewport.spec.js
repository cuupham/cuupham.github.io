const { test, expect } = require('@playwright/test');
const key = 'tobirift:hung-sao:best';
async function inView(page, selector) {
  const el = page.locator(selector);
  await expect(el).toBeInViewport({ ratio: 1 });
  const rect = await el.boundingBox();
  const header = await page.locator('.site-header').boundingBox();
  expect(rect.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
  return rect;
}
async function ensureDeck(page, width) {
  const rect = await inView(page,'#sky');
  for (const el of ['#score','#timer','#lives','#best']) await inView(page,el);
  expect(Math.abs(rect.x + rect.width/2 - width/2)).toBeLessThan(1);
  expect(Math.abs(rect.width/rect.height - 420/380)).toBeLessThan(.003);
  await expect(page.locator('#sky')).toHaveAttribute('width','420');
  await expect(page.locator('#sky')).toHaveAttribute('height','380');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  return rect;
}
async function raw(page, selector, touch) {
  const b=await inView(page,selector);
  expect(Math.min(b.width,b.height)).toBeGreaterThanOrEqual(44);
  const x=b.x+b.width/2,y=b.y+b.height/2;
  expect(await page.locator(selector).evaluate((e,{x,y})=>e.contains(document.elementFromPoint(x,y)),{x,y})).toBe(true);
  if(touch) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
}
const basketX = page => page.locator('#sky').evaluate(el => {
  const {data}=el.getContext('2d').getImageData(0,338,el.width,1);
  const points = [];
  for(let i=0; i<data.length; i+=4)if(data[i]===183&&data[i+1]===231&&data[i+2]===255&&data[i+3]===255)points.push(i/4);
  return points.length ? (points[0]+points.at(-1))/2 : -1;
});
for (const [w,h] of [[320,700],[390,844],[640,360],[844,390],[1560,918]]) {
  test.describe(w+'×'+h,()=>{
    test.use({viewport:{width:w,height:h},isMobile:w!==1560,hasTouch:w!==1560,colorScheme:w%3?'dark':'light',reducedMotion:'reduce'});
    test('whole sky, exact catch and rock, deadline, replay with best', async ({page})=>{
      await page.clock.install({ time: 0 }); await page.clock.pauseAt(1000);
      await page.addInitScript(() => {
        let index = 0;
        const values=[.9,.25,.99,0,.5,0,.1,.25,.99,0,.5,0];
        const original=Math.random;Math.random=()=>document.querySelector('#play-area[data-phase="playing"]')?(values[index++]??.99):original();
      });
      await page.goto('/games/hung-sao.html');
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await ensureDeck(page,w);
      const touch=w!==1560;
      if(w===390 || w===640) {
        await page.evaluate(y=>window.scrollTo(0,y),w===390?52:40);
        expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(0);
      }
      await raw(page,'#start',touch);
      await expect(page.locator('#sky')).toBeFocused();
      await expect(page.locator('#timer')).toHaveText('60 giây');
      const r=await ensureDeck(page,w);
      // Both test objects spawn at ~111 native px; aim using actual input.
      if(touch) await page.touchscreen.tap(r.x+r.width*111/420,r.y+r.height*.65);
      else { await page.keyboard.down('ArrowLeft'); await page.clock.runFor(245); await page.keyboard.up('ArrowLeft'); }
      await page.clock.runFor(touch?3950:3705);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#lives')).toHaveText('2');
      await expect(page.locator('#best')).toHaveText('10');
      expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe('10');
      await page.clock.fastForward(58000);
      await expect(page.locator('#timer')).toHaveText('0 giây');
      await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
      await raw(page,'#restart',touch);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('10');
      await expect(page.locator('#timer')).toHaveText('60 giây');
      await ensureDeck(page,w);
    });
    if(w===390) test('drag and resize keep native basket position',async({page,context})=>{
      await page.clock.install({ time: 0 });await page.clock.pauseAt(1000);
      await page.goto('/games/hung-sao.html');
      await raw(page,'#start',true);const r=await ensureDeck(page,390);
      const c=await context.newCDPSession(page); const y=r.y+r.height*.45;
      await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*.43,y}]});
      await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:r.x+r.width*.71,y}]});
      await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.clock.runFor(32);
      const before=await basketX(page);
      expect(before).toBeGreaterThan(287);expect(before).toBeLessThan(305);
      await page.setViewportSize({width:640,height:360});
      await page.clock.runFor(32);
      expect(await basketX(page)).toBe(before);
    });
  });
}
