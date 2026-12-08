const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const bestKey = 'tobirift:doan-hinh:best';
const answer = index => `.doan-hinh-answers button:nth-child(${index + 1})`;

async function open(browser, baseURL, width, height, colorScheme, best) {
  const touch = width < 1000;
  const context = await browser.newContext({ baseURL, viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme, reducedMotion: 'reduce' });
  await context.addInitScript(({ key, best }) => {
    Math.random = () => .99999;
    if (best !== undefined) localStorage.setItem(key, String(best));
  }, { key: bestKey, best });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/games/doan-hinh.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { context, page, touch, errors };
}

async function measure(page) {
  return page.evaluate(() => {
    const sticky = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const box = el => {
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const range = document.createRange();
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      const css = getComputedStyle(el);
      return {
        x, y, top:r.top, h:r.height, w:r.width, text:el.textContent.trim(), result:el.dataset.result,
        fit:r.top >= sticky - .25 && r.bottom <= innerHeight + .25 && r.left >= -.25 && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        textFit:!t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit:el.contains(document.elementFromPoint(x,y)),
        border:[css.borderLeftWidth,css.borderTopWidth],
      };
    };
    const one = s => box(document.querySelector(s));
    const all = s => [...document.querySelectorAll(s)].map(box);
    const canvas = document.querySelector('#picture'), ctx = canvas.getContext('2d');
    const raster = ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const mask = Array.from({length:12}, (_,i) => {
      const x = 59 + i % 4 * 52, y = 29 + Math.floor(i / 4) * 52;
      const offset = (y * canvas.width + x) * 4;
      return raster[offset] === 39 && raster[offset+1] === 73 && raster[offset+2] === 81;
    });
    return {
      center:innerWidth/2, scroll:scrollY, gameScroll:document.querySelector('.doan-hinh-game').scrollTop,
      overflow:document.documentElement.scrollWidth > innerWidth, phase:document.querySelector('#board').dataset.phase,
      native:[canvas.width,canvas.height], mask, board:one('#board'), picture:one('#picture'),
      start:one('#start'), restart:one('#restart'), verdict:one('#round-status'), summary:one('#game-summary'), finish:one('#finish-answer'),
      guide:one('#game-hint'), seconds:one('#seconds'), progress:one('#timer'),
      answers:all('.doan-hinh-answers button'), tools:all('.game-toolbar > *'), stats:all('.doan-hinh-hud > *'),
      links:all('.game-end-links > a'),
    };
  });
}

function check(s, phase, fresh = true) {
  expect(s.phase).toBe(phase);
  if (fresh) expect(s.scroll).toBe(0);
  expect(s.gameScroll).toBe(0);
  expect(s.overflow).toBe(false);
  expect(s.board.x).toBeCloseTo(s.center,1);
  for (const key of ['board','picture','guide','seconds','progress']) expect(s[key].fit,key+' '+JSON.stringify(s[key])).toBe(true);
  expect(s.picture.hit).toBe(true);
  expect(s.picture.h).toBeCloseTo(s.picture.w*.65,1);
  expect(s.native).toEqual([320,208]);
  expect(s.picture.border).toEqual(['0px','0px']);
  expect(s.guide.textFit).toBe(true);
  expect(s.seconds.textFit).toBe(true);
  for (const key of ['tools','stats','answers']) {
    const group=s[key];
    for (const [i,item] of group.entries()) {
      expect(item.fit && item.textFit, key+i+' '+JSON.stringify(item)).toBe(true);
      if (key !== 'answers' || phase === 'playing' || phase === 'feedback') expect(item.hit,key).toBe(true);
      expect(item.w).toBeCloseTo(group[0].w,1);
      expect(item.h).toBeCloseTo(group[0].h,1);
      if (key !== 'stats') expect(Math.min(item.w,item.h)).toBeGreaterThanOrEqual(44);
      if (key === 'answers') {
        expect(item.x).toBeCloseTo(group[i%2].x,1);
        expect(item.y).toBeCloseTo(group[i<2?0:2].y,1);
      }
    }
  }
  if (phase === 'ready' || phase === 'ended') {
    const control=phase === 'ready' ? s.start : s.restart;
    expect(control.fit && control.hit && Math.min(control.w,control.h)>=44).toBe(true);
    expect(s.summary.fit && s.summary.textFit).toBe(true);
  } else {
    expect(s.verdict.fit && s.verdict.textFit).toBe(true);
  }
  if (phase === 'ended') {
    expect(s.finish.fit && s.finish.textFit && s.finish.text.length>0).toBe(true);
    for (const link of s.links) expect(link.fit && link.hit && Math.min(link.w,link.h)>=44).toBe(true);
  }
}

function stable(reference, measured) {
  const geometry = ({x,y,w,h}) => [x,y,w,h];
  for (const key of ['board','picture','verdict','guide','progress']) {
    for (const [i, value] of geometry(reference[key]).entries()) expect(geometry(measured[key])[i],key).toBeCloseTo(value,1);
  }
  for (const [i, button] of reference.answers.entries()) {
    for (const [j,value] of geometry(button).entries()) expect(geometry(measured.answers[i])[j]).toBeCloseTo(value,1);
  }
}

async function raw(page, touch, selector, allowDisabled = false) {
  const pos=await page.locator(selector).evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return {x,y,hit:el.contains(document.elementFromPoint(x,y)) && !el.closest('[inert]'), disabled:el.matches(':disabled,[aria-disabled="true"]')};
  });
  expect(pos.hit,selector).toBe(true);
  if(!allowDisabled)expect(pos.disabled,selector).toBe(false);
  if(touch) await page.touchscreen.tap(pos.x,pos.y);
  else await page.mouse.click(pos.x,pos.y);
}

for (const [width,height] of sizes) for (const theme of ['dark','light']) {
  test(`picture pixels, A–D, timer and result fit through 10 questions at ${width}×${height} (${theme})`,async ({browser,baseURL})=>{
    const {context,page,touch,errors}=await open(browser,baseURL,width,height,theme);
    try {
      const ready=await measure(page);
      check(ready,'ready');
      expect(ready.mask.filter(Boolean)).toHaveLength(12);
      await raw(page,touch,'#start');
      const initial=await measure(page);
      check(initial,'playing');
      stable(ready,initial);
      expect(initial.mask.flatMap((hidden,i)=>hidden?[]:[i])).toEqual([0,6]);
      expect(initial.seconds.text).toBe('15 giây');
      await page.clock.runFor(1399);
      expect((await measure(page)).mask.filter(Boolean)).toHaveLength(10);
      await page.clock.runFor(17);
      expect((await measure(page)).mask.flatMap((hidden,i)=>hidden?[]:[i])).toEqual([0,1,6]);
      await page.clock.runFor(3583);
      await raw(page,touch,answer(0));
      const correct=await measure(page);
      check(correct,'feedback');
      stable(initial,correct);
      expect(correct.answers[0].result).toBe('correct');
      expect(correct.mask.filter(Boolean)).toHaveLength(0);
      expect(correct.verdict.text).toBe('Đúng! Cái ô · +100 điểm.');
      await raw(page,touch,answer(1),true);
      await expect(page.locator('#score')).toHaveText('100');
      await page.clock.runFor(1399);
      await expect(page.locator('#question')).toHaveText('1/10');
      await page.clock.runFor(1);
      await expect(page.locator('#question')).toHaveText('2/10');
      await raw(page,touch,answer(3));
      const wrong=await measure(page);
      check(wrong,'feedback');
      stable(initial,wrong);
      expect(wrong.verdict.text).toBe('Sai! Đáp án là Quả táo.');
      expect(wrong.answers[3].result).toBe('wrong');
      await expect(page.locator('#lives')).toHaveText('2');
      await page.clock.runFor(1400);
      await page.clock.fastForward(14999);
      expect((await measure(page)).seconds.text).toBe('1 giây');
      await page.clock.fastForward(33);
      const timeout=await measure(page);
      check(timeout,'feedback');
      stable(initial,timeout);
      expect(timeout.seconds.text).toBe('0 giây');
      expect(timeout.verdict.text).toBe('Hết giờ! Đáp án là Con cá.');
      await expect(page.locator('#lives')).toHaveText('2');
      for(let round=4;round<=10;round++){
        // The delayed RAF at the timeout boundary may be one frame late.
        await page.clock.fastForward(1400);
        const active=await measure(page);
        check(active,'playing');
        stable(initial,active);
        await expect(page.locator('#question')).toHaveText(`${round}/10`);
        if(round===9) await expect(page.locator(answer(0))).toHaveAccessibleName('Cây xương rồng');
        await raw(page,touch,answer(0));
      }
      const result=await measure(page);
      check(result,'ended');
      stable(initial,result);
      expect(result.mask.filter(Boolean)).toHaveLength(0);
      expect(result.finish.text).toBe('Đúng! Đèn bàn · +100 điểm.');
      await expect(page.locator('#score')).toHaveText('800');
      await expect(page.locator('#restart')).toBeFocused();
      expect(await page.evaluate(key=>localStorage.getItem(key),bestKey)).toBe('800');
      await raw(page,touch,'#restart');
      const replay=await measure(page);
      check(replay,'playing');
      stable(initial,replay);
      expect(replay.mask.filter(Boolean)).toHaveLength(10);
      await expect(page.locator('#best')).toHaveText('800');
      await expect(page.locator('#lives')).toHaveText('3');
      await expect(page.locator('#score')).toHaveText('0');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('direct hit scoring respects both sides of 5000, 10000 and 15000 ms',async ({browser,baseURL})=>{
  const {context,page,touch}=await open(browser,baseURL,640,360,'light');
  try {
    await raw(page,touch,'#start');
    const boundaries=[[4999,100],[5000,60],[9999,60],[10000,30],[14999,30],[15000,0]];
    let sum=0;
    for(const [elapsed,points] of boundaries) {
      await page.clock.fastForward(elapsed);
      if(points===0&&await page.locator('#board').getAttribute('data-phase')==='feedback') {
        await expect(page.locator('#round-status')).toContainText('Hết giờ');
      } else {
        await raw(page,touch,answer(0));
      }
      sum+=points;
      await expect(page.locator('#score'),`at ${elapsed}ms`).toHaveText(String(sum));
      await expect(page.locator('#lives')).toHaveText('3');
      if(points===0) await expect(page.locator('#round-status')).toContainText('Hết giờ');
      else await expect(page.locator('#round-status')).toContainText(`+${points} điểm`);
      await page.clock.runFor(1400);
    }
  } finally { await context.close(); }
});

test('keyboard answer, outside focus and three wrong choices use the original record rules',async ({browser,baseURL})=>{
  const {context,page,touch}=await open(browser,baseURL,640,360,'dark',950);
  try {
    await raw(page,touch,'#start');
    await expect(page.locator('#board')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator(answer(0))).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator(answer(1))).toBeFocused();
    await expect(page.locator('#lives')).toHaveText('2');
    await page.keyboard.press('Enter');
    await page.keyboard.press('2');
    await expect(page.locator('#lives')).toHaveText('2');
    await page.clock.runFor(1400);
    await page.keyboard.press('2');
    await expect(page.locator('#lives')).toHaveText('1');
    await page.clock.runFor(1400);
    // A physical key directed at related navigation must not consume a life.
    for(let i=0;i<6;i++)await page.keyboard.press('Tab');
    const related=page.locator('.game-related .game-card').first();
    await expect(related).toBeFocused();
    const y=await page.evaluate(()=>scrollY);
    expect(y).toBeGreaterThan(0);
    await page.keyboard.press('2');
    await expect(page.locator('#board')).toHaveAttribute('data-phase','playing');
    await page.clock.fastForward(15020);
    await expect(page.locator('#round-status')).toContainText('Hết giờ');
    await page.clock.runFor(1400);
    await expect(related).toBeFocused();
    expect(await page.evaluate(()=>scrollY)).toBe(y);
    await expect(page.locator('#lives')).toHaveText('1');
    await page.mouse.move(600,180);
    await page.mouse.wheel(0,-1000);
    await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);
    await raw(page,touch,answer(1));
    await expect(page.locator('#game-status')).toHaveText('Đã hết lượt sai!');
    await expect(page.locator('#finish-answer')).toHaveText('Sai! Đáp án là Ngôi nhà.');
    check(await measure(page),'ended');
    expect(await page.evaluate(key=>localStorage.getItem(key),bestKey)).toBe('950');
    await raw(page,touch,'#restart');
    check(await measure(page),'playing');
    await expect(page.locator('#best')).toHaveText('950');
  } finally { await context.close(); }
});

for(const [width,height] of [[640,360],[844,390]]){
  test(`native fullscreen shows solved pixels and replay after exit at ${width}×${height}`,async ({browser,baseURL})=>{
    const {context,page,touch}=await open(browser,baseURL,width,height,'light');
    try {
      await raw(page,touch,'#start');
      await raw(page,touch,'.game-fullscreen');
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','true');
      await page.clock.runFor(17);
      check(await measure(page),'playing',false);
      for(let round=0;round<3;round++){
        await raw(page,touch,answer(3));
        if(round<2) await page.clock.runFor(1400);
      }
      const result=await measure(page);
      check(result,'ended',false);
      expect(result.mask.filter(Boolean)).toHaveLength(0);
      await page.evaluate(async ()=>{
        const event=new Promise(resolve=>document.addEventListener('fullscreenchange',resolve,{once:true}));
        await document.exitFullscreen(); await event;
      });
      await page.clock.runFor(17);
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','false');
      check(await measure(page),'ended',false);
      await raw(page,touch,'#restart');
      check(await measure(page),'playing',false);
    } finally { await context.close(); }
  });
}

test('an outside-focused final timeout leaves the related link and scroll intact',async ({browser,baseURL})=>{
  const {context,page,touch}=await open(browser,baseURL,844,390,'light',975);
  try {
    await raw(page,touch,'#start');
    for(let round=1;round<10;round++) {
      await raw(page,touch,answer(0));
      await page.clock.runFor(1400);
    }
    await expect(page.locator('#question')).toHaveText('10/10');
    await expect(page.locator(answer(0))).toBeFocused();
    for(let i=0;i<7;i++)await page.keyboard.press('Tab');
    const related=page.locator('.game-related .game-card').first();
    await expect(related).toBeFocused();
    const scroll=await page.evaluate(()=>scrollY);
    expect(scroll).toBeGreaterThan(0);
    await page.clock.fastForward(15020);
    await expect(page.locator('#board')).toHaveAttribute('data-phase','ended');
    await expect(related).toBeFocused();
    expect(await page.evaluate(()=>scrollY)).toBe(scroll);
    await expect(page.locator('#finish-answer')).toHaveText('Hết giờ! Đáp án là Đèn bàn.');
    await expect(page.locator('#lives')).toHaveText('3');
    expect(await page.evaluate(key=>localStorage.getItem(key),bestKey)).toBe('975');
  } finally { await context.close(); }
});
