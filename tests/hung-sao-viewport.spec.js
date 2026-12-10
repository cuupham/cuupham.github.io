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
const basketRim = page => page.locator('#sky').evaluate(el => {
  // Read the actual top silhouette (not its paint color). No falling objects
  // have spawned when the native-coordinate movement fixtures sample this.
  const {data}=el.getContext('2d').getImageData(0,336,el.width,1);
  const points = [];
  for(let i=0; i<data.length; i+=4)if(data[i+3]>=128)points.push(i/4);
  return { left: points[0], right: points.at(-1), width: points.length };
});
for (const [w,h] of [[320,700],[390,844],[568,320],[640,360],[844,390],[1067,815],[1560,918]]) {
 for (const colorScheme of ['light','dark']) {
  const touch = w < 1000;
  test.describe(w+'×'+h+' '+colorScheme,()=>{
    test.use({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,colorScheme,reducedMotion:'reduce'});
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
      expect(await basketRim(page)).toEqual({left:174,right:245,width:72});
      if(w===390 || w===640) {
        await page.evaluate(y=>window.scrollTo(0,y),w===390?52:40);
        expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(0);
      }
      await raw(page,'#start',touch);
      await expect(page.locator('#sky')).toBeFocused();
      await expect(page.locator('#timer')).toHaveText('60 giây');
      const r=await ensureDeck(page,w);
      const visibleGuide=await page.locator('#game-hint').evaluate(el=>{
        const text=document.createRange();
        text.selectNodeContents(el);
        return [...text.getClientRects()].filter(box=>box.width && box.height)
          .every(box=>box.bottom<=innerHeight+.5 && box.right<=innerWidth+.5);
      });
      expect(visibleGuide, 'the complete guide copy stays in the first viewport').toBe(true);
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
      await expect(page.locator('#round-status')).toHaveText('Hết giờ! Tổng điểm 10. Kỷ lục 10 điểm.');
      await expect(page.getByRole('button',{name:'Chơi lại',exact:true})).toHaveCount(1);
      await expect(page.getByRole('link',{name:'Về thư viện',exact:true})).toHaveCount(1);
      await expect(page.locator('.game-end-record')).toBeHidden();
      await expect(page.locator('#restart')).toBeFocused();
      await inView(page,'.game-fullscreen');
      const resultLinks=await page.locator('.game-end-links > a').evaluateAll(links=>links.map(el=>{
        const r=el.getBoundingClientRect();
        return {width:r.width,height:r.height,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.bottom-2))};
      }));
      expect(resultLinks).toHaveLength(2);
      expect(resultLinks[0]).toEqual(resultLinks[1]);
      expect(resultLinks[0]).toMatchObject({height:44,hit:true});
      await raw(page,'#restart',touch);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('10');
      await expect(page.locator('#timer')).toHaveText('60 giây');
      await expect(page.locator('.game-toolbar-library')).toBeVisible();
      await expect(page.locator('.game-toolbar [data-game-restart]')).toBeVisible();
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
      const before=await basketRim(page);
      expect(before.width).toBe(72);
      expect((before.left+before.right+1)/2).toBeGreaterThan(287);
      expect((before.left+before.right+1)/2).toBeLessThan(305);
      await page.setViewportSize({width:640,height:360});
      await page.clock.runFor(32);
      expect(await basketRim(page)).toEqual(before);
    });
  });
 }
}

for (const [position, points] of [[158, 10], [160, 0]]) {
  test(`the visible rim keeps its native hit boundary near x${position} even with optional sky blocked`, async ({page})=>{
    await page.setViewportSize({width:1067,height:815});
    await page.clock.install({time:0}); await page.clock.pauseAt(1000);
    let release;
    const held=new Promise(resolve=>{ release=resolve; });
    const art=/\/assets\/images\/games\/hung-sao\/sky\.svg(?:\?.*)?$/;
    const seen=page.waitForRequest(art);
    await page.route(art,async route=>{ await held; await route.abort('failed'); });
    try {
      await page.addInitScript(()=>{
        let index=0;
        const sequence=[.9,.25,.99,0,.5,0]; // The first star is at logical x111 with radius 12.
        const random=Math.random;
        Math.random=()=>document.querySelector('#play-area[data-phase="playing"]')?(sequence[index++]??.99):random();
      });
      await page.goto('/games/hung-sao.html',{waitUntil:'domcontentloaded'});
      await seen;
      await raw(page,'#start',false);
      const r=await ensureDeck(page,1067);
      const aim = async value => {
        await page.mouse.click(r.x+r.width*value/420,r.y+r.height*.66);
        await page.clock.runFor(16);
      };
      expect(await basketRim(page)).toEqual({left:174,right:245,width:72});
      await aim(.4);
      expect(await basketRim(page)).toEqual({left:0,right:71,width:72});
      await aim(419.6);
      expect(await basketRim(page)).toEqual({left:348,right:419,width:72});
      await aim(position);
      const rim=await basketRim(page);
      expect(rim.width).toBe(72);
      expect(Math.abs((rim.left+rim.right+1)/2-position)).toBeLessThanOrEqual(1);
      await page.clock.runFor(3700);
      await expect(page.locator('#score')).toHaveText(String(points));
      await expect(page.locator('#timer')).toHaveText('57 giây');
      await expect(page.locator('#lives')).toHaveText('3');
    } finally { release(); }
  });
}

test('three real rocks end the round without changing a stored best; fullscreen and replay remain usable',async({page})=>{
  await page.setViewportSize({width:640,height:360});
  await page.clock.install({time:0});await page.clock.pauseAt(1000);
  await page.addInitScript(key=>{
    localStorage.setItem(key,'27');
    const values=[.1,.5,.99,0,.5,0];
    let index=0;
    const random=Math.random;
    Math.random=()=>document.querySelector('#play-area[data-phase="playing"]')?values[index++%values.length]:random();
  },key);
  await page.goto('/games/hung-sao.html');
  await raw(page,'#start',false);
  await raw(page,'.game-fullscreen',false);
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','true');
  await page.clock.runFor(5100);
  await expect(page.locator('#game-status')).toHaveText('Hết mạng!');
  await expect(page.locator('#lives')).toHaveText('0');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#round-status')).toHaveText('Hết mạng! Tổng điểm 0. Kỷ lục 27 điểm.');
  await expect(page.locator('#restart')).toBeFocused();
  await expect(page.locator('.game-fullscreen')).toBeInViewport({ratio:1});
  await page.locator('.game-fullscreen').click();
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','false');
  await raw(page,'#restart',false);
  await expect(page.locator('#lives')).toHaveText('3');
  await expect(page.locator('#timer')).toHaveText('60 giây');
  expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe('27');
});
