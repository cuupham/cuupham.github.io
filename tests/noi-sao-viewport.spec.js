const { expect, test } = require('@playwright/test');

async function evidence(page, label) {
  if (process.env.TOBI_NOI_SAO_EVIDENCE) {
    await page.screenshot({ path: `${process.env.TOBI_NOI_SAO_EVIDENCE}/${label}.png` });
  }
}

const sizes = [[320,700],[390,844],[568,320],[640,360],[844,390],[1067,815],[1560,918]];
const bestKey = 'tobirift:noi-sao:best';

async function open(browser, baseURL, width, height, colorScheme, reducedMotion = 'reduce') {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: {width,height}, isMobile: touch, hasTouch: touch, colorScheme,
    reducedMotion, serviceWorkers: 'block',
  });
  await context.addInitScript(() => {
    let samples = 0;
    Math.random = () => ++samples === 394 ? .999 : 0;
    const drawLabel = CanvasRenderingContext2D.prototype.fillText;
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    window.testStarLabels = {};
    CanvasRenderingContext2D.prototype.drawImage = function(...args) {
      if (this.canvas.id === 'sky') window.testStarLabels = {};
      return drawImage.apply(this,args);
    };
    CanvasRenderingContext2D.prototype.fillText = function(text,x,y,...args) {
      if (this.canvas.id === 'sky' && /^[1-8]$/.test(text)) window.testStarLabels[text] = [x,y];
      return drawLabel.call(this,text,x,y,...args);
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/games/noi-sao.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await expect(page.locator('main')).toHaveCSS('transform', 'none');
  await page.clock.install({time:0});
  await page.clock.pauseAt(1000);
  return {context,page,touch,errors};
}

async function measure(page) {
  return page.evaluate(() => {
    const sticky = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const box = el => {
      const r = el.getBoundingClientRect();
      const textRange = document.createRange();
      textRange.selectNodeContents(el);
      const t = textRange.getBoundingClientRect();
      return {
        x:r.x, y:r.y, w:r.width, h:r.height, text:el.textContent.trim(),
        fit:r.top >= sticky - .25 && r.bottom <= innerHeight + .25 && r.left >= -.25 && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        textFit:!t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
      };
    };
    const one = s => box(document.querySelector(s));
    const all = s => [...document.querySelectorAll(s)].filter(el => getComputedStyle(el).visibility !== 'hidden').map(box).filter(p => p.w && p.h);
    const canvas = document.querySelector('#sky');
    const r = canvas.getBoundingClientRect();
    const styles = getComputedStyle(canvas);
    const [sx,sy] = [r.width/canvas.width,r.height/canvas.height];
    const stars = Object.entries(window.testStarLabels).map(([number,[nativeX,nativeY]]) => {
      const x = r.left + nativeX*sx, y = r.top + nativeY*sy;
      return {
        number:Number(number), nativeX,nativeY,x,y,
        hit:document.elementFromPoint(x,y) === canvas,
        fit:y-44*sy >= sticky && y+44*sy <= innerHeight && x-44*sx >= 0 && x+44*sx <= innerWidth,
      };
    });
    return {
      center:innerWidth/2, scroll:scrollY, overflow:document.documentElement.scrollWidth > innerWidth,
      phase:document.querySelector('#play-area').dataset.phase,
      board:box(canvas), size:[canvas.width,canvas.height], border:[styles.borderLeftWidth,styles.borderTopWidth],
      stars, status:one('#round-status'), guide:one('#game-hint'),
      stats:all('.noi-sao-hud > *'), tools:all('.game-toolbar > *'), start:one('#start'), replay:one('#restart'),
      links:all('.game-end-links > a'),
    };
  });
}

function assertFit(state, phase, before, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  expect(state.overflow).toBe(false);
  if (phase !== 'playing') {
    const action = phase === 'ready' ? state.start : state.replay;
    expect(action.fit && action.hit, 'Start and Replay physically in the viewport').toBe(true);
    expect(Math.min(action.w,action.h)).toBeGreaterThanOrEqual(44);
  }
  for (const part of ['board','status','guide']) expect(state[part].fit, part).toBe(true);
  expect(state.status.textFit).toBe(true);
  expect(state.board.x + state.board.w/2).toBeCloseTo(state.center,1);
  expect(state.board.h).toBeCloseTo(state.board.w*.75,1);
  expect(state.size).toEqual([640,480]);
  expect(state.border).toEqual(['0px','0px']);
  if (before) for (const part of ['board','status']) {
    for (const axis of ['x','y','w','h']) expect(state[part][axis]).toBeCloseTo(before[part][axis],1);
  }
  if (phase === 'playing') {
    expect(state.stars).toHaveLength(5);
    expect(state.stars.every(star => star.fit && star.hit), 'all actual star hit radii within view and centers hit-testable').toBe(true);
  }
  for (const group of [state.stats,state.tools]) for (const item of group) {
    expect(item.fit && item.hit && item.textFit).toBe(true);
    expect(item.w).toBeCloseTo(group[0].w,1);
    expect(item.h).toBeCloseTo(group[0].h,1);
    if (group === state.tools) expect(Math.min(item.h,item.w)).toBeGreaterThanOrEqual(44);
  }
  if (phase === 'finished') for (const link of state.links) {
    expect(link.fit && link.hit && link.h >= 44).toBe(true);
    expect(link.w).toBeCloseTo(state.links[0].w,1);
  }
}

async function pointer(page, touch, x, y) {
  if (touch) await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
}

async function raw(page,touch,selector) {
  const p = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x+r.width/2, y = r.y+r.height/2;
    return {x,y,hit:el.contains(document.elementFromPoint(x,y)) && !el.matches(':disabled')};
  });
  expect(p.hit,`physical tap on ${selector}`).toBe(true);
  await pointer(page,touch,p.x,p.y);
}

async function hit(page,touch,number,offset=0) {
  const p = await page.evaluate(({number,offset}) => {
    const sky = document.querySelector('#sky'), rect = sky.getBoundingClientRect();
    const [nx,ny] = window.testStarLabels[number];
    const x = rect.x+(nx+offset)*rect.width/sky.width, y = rect.y+ny*rect.height/sky.height;
    return {x,y,hit:document.elementFromPoint(x,y) === sky};
  },{number,offset});
  expect(p.hit,`physical target ${number} (offset ${offset})`).toBe(true);
  await pointer(page,touch,p.x,p.y);
}

const connect = async (page,touch,first=1) => {
  for (let n=first;n<=5;n++) await hit(page,touch,n);
};

for (const [width,height] of sizes) for (const theme of ['dark','light']) {
  test(`seeded first row, live feedback and actual win/bonus fit at ${width}×${height} (${theme})`, async ({browser,baseURL}) => {
    const motion = theme === 'light' ? 'reduce' : 'no-preference';
    const {context,page,touch,errors} = await open(browser,baseURL,width,height,theme,motion);
    const stamp = `${width}x${height}-${theme}`;
    try {
      const ready = await measure(page);
      expect(ready.start.fit && ready.start.hit).toBe(true);
      assertFit(ready,'ready');
      await evidence(page, `${stamp}-ready`);
      await raw(page,touch,'#start');
      const first = await measure(page);
      assertFit(first,'playing',ready);
      expect(first.stars.map(s => s.nativeY)).toEqual([65,65,65,65,357]);
      await expect(page.locator('#time-left')).toHaveText('90 giây');
      await evidence(page, `${stamp}-playing`);
      await hit(page,touch,2);
      await expect(page.locator('#round-status')).toHaveText('Sao 2 sai thứ tự. Hãy nối sao số 1.');
      assertFit(await measure(page),'playing',ready);
      await evidence(page, `${stamp}-wrong`);
      await hit(page,touch,1,45);
      await expect(page.locator('#round-status')).toHaveText('Sao 2 sai thứ tự. Hãy nối sao số 1.');
      await hit(page,touch,1,43);
      await expect(page.locator('#round-status')).toContainText('Đã nối sao 1');
      await connect(page,touch,2);
      await expect(page.locator('#round-status')).toContainText('Thêm 100 điểm');
      await expect(page.locator('#score')).toHaveText('100');
      assertFit(await measure(page),'playing',ready);
      await evidence(page, `${stamp}-connected`);

      await page.clock.runFor(419);
      await expect(page.locator('#round-status')).toContainText('Thêm 100 điểm');
      await hit(page,touch,1); // Still gated against clicking through the prior group.
      await expect(page.locator('#constellations')).toHaveText('1/5');
      await page.clock.runFor(13);
      await expect(page.locator('#round-status')).toHaveText('Chòm sao 2. Hãy nối sao số 1.');
      for (let group=2;group<=5;group++) {
        await connect(page,touch);
        await expect(page.locator('#constellations')).toHaveText(`${group}/5`);
        if (group < 5) await page.clock.runFor(432);
      }
      assertFit(await measure(page),'finished',ready);
      await expect(page.locator('#score')).toHaveText('940');
      await expect(page.locator('#game-summary')).toContainText('440 điểm thưởng thời gian');
      await expect(page.locator('#time-left')).toHaveText('88 giây');
      await expect(page.locator('#restart')).toBeFocused();
      await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(page.getByRole('link', { name: /thư viện/i })).toHaveCount(1);
      await expect(page.locator('.game-end-record')).toBeHidden();
      expect(await page.evaluate(key => localStorage.getItem(key),bestKey)).toBe('940');
      await evidence(page, `${stamp}-result`);
      await raw(page,touch,'#restart');
      assertFit(await measure(page),'playing',ready);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('940');
      await evidence(page, `${stamp}-replay`);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('keyboard arrows and Enter retain actual focus and the 90-second input boundary', async ({browser,baseURL}) => {
  const {context,page,touch} = await open(browser,baseURL,640,360,'dark');
  try {
    await raw(page,touch,'#start');
    const sky = page.locator('#sky');
    await expect(sky).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#round-status')).toContainText('Đang chọn sao 2');
    await page.keyboard.press('Enter');
    await expect(page.locator('#round-status')).toContainText('Sao 2 sai thứ tự');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(page.locator('#round-status')).toContainText('Đã nối sao 1');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#round-status')).toContainText('Đang chọn sao 5');
    await page.keyboard.press('ArrowUp');
    await connect(page,touch,2);
    await expect(page.locator('#score')).toHaveText('100');
    await page.clock.runFor(89_999);
    assertFit(await measure(page),'playing');
    await expect(page.locator('#time-left')).toHaveText('1 giây');
    await page.clock.runFor(1);
    await hit(page,touch,1);
    assertFit(await measure(page),'finished');
    await expect(page.locator('#time-left')).toHaveText('0 giây');
    await expect(page.locator('#score')).toHaveText('100');
    await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
  } finally { await context.close(); }
});

test('exact timeout preserves the deliberate external Tab destination and scroll', async ({browser,baseURL}) => {
  const {context,page,touch} = await open(browser,baseURL,640,360,'light');
  try {
    await raw(page,touch,'#start');
    await connect(page,touch);
    for (let index=0;index<4;index++) await page.keyboard.press('Tab');
    const related = page.locator('.game-related .game-card').first();
    await expect(related).toBeFocused();
    const scroll = await related.evaluate(el => {
      window.scrollBy({top:el.getBoundingClientRect().top-innerHeight*.3,behavior:'instant'});
      return scrollY;
    });
    expect(scroll).toBeGreaterThan(100);
    await page.clock.runFor(90_016);
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase','finished');
    await expect(related).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
    expect(await page.evaluate(key => localStorage.getItem(key),bestKey)).toBe('100');
  } finally { await context.close(); }
});

for (const [width,height] of [[640,360],[844,390]]) {
  test(`manual scroll and native fullscreen exit during play and after real win at ${width}×${height}`, async ({browser,baseURL}) => {
    const {context,page,touch} = await open(browser,baseURL,width,height,'dark');
    try {
      async function scrollFor(selector,amount) {
        await page.locator(selector).evaluate((el,limit) => {
          const sticky = document.querySelector('.site-header').getBoundingClientRect().bottom;
          window.scrollBy({top:Math.min(limit,el.getBoundingClientRect().top-sticky-4),behavior:'instant'});
        },amount);
        expect((await measure(page)).scroll).toBeGreaterThan(0);
      }
      async function enter() {
        await raw(page,touch,'.game-fullscreen');
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','true');
        await page.clock.runFor(17);
      }
      async function exit() {
        await page.evaluate(async () => {
          const event = new Promise(resolve => document.addEventListener('fullscreenchange',resolve,{once:true}));
          await document.exitFullscreen();
          await event;
        });
        await page.clock.runFor(17);
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','false');
      }
      await scrollFor('#start',80);
      await raw(page,touch,'#start');
      assertFit(await measure(page),'playing',null,false);
      await scrollFor('.game-fullscreen',70);
      await enter();
      await hit(page,touch,1);
      await exit();
      assertFit(await measure(page),'playing',null,false);
      await expect(page.locator('#sky')).toBeFocused();
      await scrollFor('.game-fullscreen',70);
      await enter();
      await connect(page,touch,2);
      for (let group=2;group<=5;group++) {
        await page.clock.runFor(432);
        await connect(page,touch);
      }
      assertFit(await measure(page),'finished',null,false);
      await exit();
      assertFit(await measure(page),'finished',null,false);
      await expect(page.locator('#restart')).toBeFocused();
      await raw(page,touch,'#restart');
      assertFit(await measure(page),'playing',null,false);
    } finally { await context.close(); }
  });
}

async function paintFingerprint(page, rgb) {
  return page.locator('#sky').evaluate((sky, [r,g,b]) => {
    const { data } = sky.getContext('2d').getImageData(0, 0, sky.width, sky.height);
    let pixels = 0, sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === r && data[i + 1] === g && data[i + 2] === b && data[i + 3] === 255) {
        pixels++;
        sum += (i / 4) % sky.width;
      }
    }
    return { pixels, x: pixels ? sum / pixels : null };
  }, rgb);
}

for (const motion of ['reduce', 'no-preference']) {
  test(`Nối sao has a true accepted-link cue and non-blinking wrong cue (${motion})`, async ({ browser, baseURL }) => {
    const { context, page, touch } = await open(browser,baseURL,640,360,'dark',motion);
    try {
      const wrong = [255,158,175], pulse = [248,255,235];
      await raw(page,touch,'#start');
      expect((await paintFingerprint(page,pulse)).pixels).toBe(0);
      expect((await paintFingerprint(page,wrong)).pixels).toBe(0);
      await hit(page,touch,2);
      const initialWrong = await paintFingerprint(page,wrong);
      expect(initialWrong.pixels).toBeGreaterThan(25);
      expect((await paintFingerprint(page,pulse)).pixels).toBe(0);
      await page.clock.runFor(470);
      expect(await paintFingerprint(page,wrong)).toEqual(initialWrong);
      await page.clock.runFor(26);
      expect((await paintFingerprint(page,wrong)).pixels).toBe(0);
      await expect(page.locator('#constellations')).toHaveText('0/5');
      await hit(page,touch,1);
      await hit(page,touch,2);
      const initial = await paintFingerprint(page,pulse);
      expect(initial.pixels).toBeGreaterThan(8);
      await page.clock.runFor(64);
      const later = await paintFingerprint(page,pulse);
      expect(later.pixels).toBeGreaterThan(8);
      if (motion === 'reduce') expect(later).toEqual(initial);
      else expect(later.x).toBeGreaterThan(initial.x + 35);
      await evidence(page, `640x360-${motion}-pulse`);
      await page.clock.runFor(104);
      expect((await paintFingerprint(page,pulse)).pixels).toBe(0);
      await expect(page.locator('#round-status')).toContainText('Đã nối sao 2');
      await expect(page.locator('#score')).toHaveText('0');
    } finally { await context.close(); }
  });
}

test('Nối sao single result library link restores the exact live catalog state', async ({browser,baseURL}) => {
  const {context,page,touch}=await open(browser,baseURL,640,360,'dark');
  try {
    await page.goto('/games/?cat=Tr%C3%AD+tu%E1%BB%87&q=n%E1%BB%91i+sao&sort=score');
    await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted','true');
    await expect(page).toHaveURL(url=>url.searchParams.get('page')==='1');
    const catalog=page.url();
    await page.locator('.game-list a[href="/games/noi-sao.html"]').tap();
    await expect(page.locator('.game-toolbar-library')).toHaveAttribute('href',catalog);
    await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening','');
    await raw(page,touch,'#start');
    await connect(page,touch);
    await page.clock.fastForward(90_032);
    await expect(page.locator('#restart')).toBeFocused();
    const back=page.getByRole('link',{name:'Về thư viện',exact:true});
    await expect(back).toHaveCount(1);
    await expect(back).toHaveAttribute('href',catalog);
    await raw(page,touch,'.noi-sao-return');
    await expect(page).toHaveURL(catalog);
    await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted','true');
    await expect(page.locator('#game-search')).toHaveValue('nối sao');
  } finally { await context.close(); }
});
