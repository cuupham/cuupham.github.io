const { expect, test } = require('@playwright/test');

const sizes = [[320,700],[390,844],[640,360],[844,390],[1560,918]];
const recordKey = 'tobirift:doan-chu:best';
const keyButton = key => `#keyboard [data-key="${key}"]`;
const expectedRows = ['QWERTYUIOP','ASDFGHJKL','EnterZXCVBNMBackspace'];

async function open(browser, baseURL, [width,height], theme) {
  const touch=width<1000;
  const context = await browser.newContext({
    baseURL, viewport:{width,height}, colorScheme:theme, reducedMotion:'reduce', isMobile:touch, hasTouch:touch,
  });
  await context.addInitScript(key=>{
    Math.random=()=>0;
    if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({best:5,streak:2}));
  },recordKey);
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/games/doan-chu.html');
  await page.evaluate(()=>document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  return {context,page,touch,errors};
}

async function measure(page) {
  return page.evaluate(()=>{
    const sticky=document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const box = el=>{
      const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      const range=document.createRange();
      range.selectNodeContents(el);
      const t=range.getBoundingClientRect();
      return {
        x,y,w:r.width,h:r.height,text:el.textContent.trim(),key:el.dataset.key,mark:el.dataset.mark,
        fit:r.width>0 && r.height>0 && r.left>=-.25 && r.right<=innerWidth+.25 && r.top>=sticky-.25 && r.bottom<=innerHeight+.25,
        textFit:!t.width || (t.left>=r.left-.25 && t.right<=r.right+.25 && t.top>=r.top-.25 && t.bottom<=r.bottom+.25),
        textVisible:!t.width || (t.left>=-.25 && t.right<=innerWidth+.25 && t.top>=sticky-.25 && t.bottom<=innerHeight+.25),
        hit:el.contains(document.elementFromPoint(x,y)),
        edges:[[x,r.top+2],[x,r.bottom-2],[r.left+2,y],[r.right-2,y]]
          .every(([edgeX,edgeY])=>el.contains(document.elementFromPoint(edgeX,edgeY))),
      };
    };
    const one=s=>box(document.querySelector(s));
    const all=s=>[...document.querySelectorAll(s)].map(box);
    return {
      phase:document.querySelector('.doan-chu-area').dataset.phase, center:innerWidth/2, vw:innerWidth,
      scroll:scrollY, gameScroll:document.querySelector('.doan-chu').scrollTop, overflow:document.documentElement.scrollWidth>innerWidth,
      area:one('.doan-chu-area'), board:one('#board'), keyboard:one('#keyboard'), message:one('#message'),
      start:one('#start'), meaning:one('#meaning'), hint:one('#hint'), legend:one('.doan-chu-legend'), guide:one('#game-hint'),
      tiles:all('.doan-chu-tile'), rows:[...document.querySelectorAll('.doan-chu-key-row')].map(r=>[...r.children].map(box)),
      tools:all('.game-toolbar > *'), stats:all('.doan-chu-hud > *'), links:all('.game-end-links > a'),
    };
  });
}

function fit(s, phase, fresh=true) {
  expect(s.phase).toBe(phase);
  if(fresh) expect(s.scroll).toBe(0);
  expect(s.gameScroll).toBe(0);
  expect(s.overflow).toBe(false);
  expect(s.area.x).toBeCloseTo(s.center,1);
  if (s.vw>=896 || (s.vw>352 && s.vw<560)) expect(s.board.x).toBeCloseTo(s.center,1);
  for(const name of ['area','board','keyboard','legend','guide','message']) {
    expect(s[name].fit, `${name} ${JSON.stringify(s[name])}`).toBe(true);
  }
  expect(s.message.textFit).toBe(true);
  expect(s.guide.textFit).toBe(true);
  expect(s.tiles).toHaveLength(30);
  for(const tile of s.tiles) {
    expect(tile.fit && tile.textFit && tile.hit,JSON.stringify(tile)).toBe(true);
    expect(tile.w).toBeCloseTo(tile.h,1);
    expect(tile.w).toBeCloseTo(s.tiles[0].w,1);
  }
  expect(s.rows.map(row=>row.map(b=>b.key).join(''))).toEqual(expectedRows);
  const keys=s.rows.flat();
  const visualRows=[...new Set(keys.map(key=>key.y))].sort((a,b)=>a-b);
  expect(visualRows).toHaveLength(({320:5,390:4,640:3,844:3,1560:3})[s.vw]);
  expect(visualRows.flatMap(y=>keys.filter(key=>key.y===y).sort((a,b)=>a.x-b.x).map(key=>key.key)))
    .toEqual(keys.map(key=>key.key));
  for(const button of keys) {
    expect(button.fit && button.textFit, JSON.stringify(button)).toBe(true);
    if(phase==='playing') expect(button.hit && button.edges, JSON.stringify(button)).toBe(true);
    expect(button.h).toBeGreaterThanOrEqual(44);
    expect(button.w).toBeGreaterThanOrEqual(44);
  }
  for(const tool of s.tools) {
    expect(tool.fit && tool.textFit && tool.hit && tool.edges, JSON.stringify(tool)).toBe(true);
    expect(Math.min(tool.w,tool.h)).toBeGreaterThanOrEqual(44);
  }
  expect(s.stats.every(x=>x.fit&&x.textFit&&x.hit)).toBe(true);
  if(phase!=='playing') {
    expect(s.start.fit && s.start.hit && s.start.edges).toBe(true);
    expect(Math.min(s.start.w,s.start.h)).toBeGreaterThanOrEqual(44);
  }
  if(phase==='finished') {
    expect(s.hint.fit && s.hint.hit && s.hint.edges,JSON.stringify(s.hint)).toBe(true);
    for(const link of s.links) expect(link.fit && link.hit && link.edges && Math.min(link.w,link.h)>=44).toBe(true);
  }
}

function stable(before,after) {
  for(const name of ['board','keyboard','message','area']) {
    for(const axis of ['x','y','w','h']) expect(after[name][axis],name+axis).toBeCloseTo(before[name][axis],1);
  }
}

async function raw(page,touch,selector) {
  const p=await page.locator(selector).evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return {x,y,hit:el.contains(document.elementFromPoint(x,y)) && !el.closest('[inert], :disabled, [aria-disabled="true"]')};
  });
  expect(p.hit,selector).toBe(true);
  if(touch) await page.touchscreen.tap(p.x,p.y);
  else await page.mouse.click(p.x,p.y);
}

async function typeOnScreen(page,touch,word) {
  for(const letter of word) await raw(page,touch,keyButton(letter));
}
async function record(page) { return page.evaluate(key=>JSON.parse(localStorage.getItem(key)),recordKey); }

for(const size of sizes) for(const theme of ['dark','light']) {
  test(`board + physical QWERTY controls, verdict and win/loss at ${size.join('×')} (${theme})`,async({browser,baseURL})=>{
    const {context,page,touch,errors}=await open(browser,baseURL,size,theme);
    try {
      const ready=await measure(page);
      fit(ready,'ready');
      await raw(page,touch,'#start');
      const first=await measure(page);
      fit(first,'playing'); stable(ready,first);
      await expect(page.locator('#board')).toBeFocused();
      await expect(page.locator('#meaning')).toBeHidden();
      await expect(page.locator('#answer')).toBeEmpty();
      await raw(page,touch,keyButton('N'));
      await raw(page,touch,keyButton('Enter'));
      await expect(page.locator('#message')).toHaveText('Hãy nhập đủ 5 chữ cái.');
      await expect(page.locator('#attempts')).toHaveText('0/6');
      await raw(page,touch,keyButton('Backspace'));
      await expect(page.locator('.doan-chu-tile').first()).toBeEmpty();

      await typeOnScreen(page,touch,'QQQQQ');
      await page.keyboard.press('Backspace');
      await expect(page.locator('.doan-chu-tile').nth(4)).toBeEmpty();
      for(let i=0;i<4;i++) await page.keyboard.press('Backspace');
      await typeOnScreen(page,touch,'ANNNA');
      await raw(page,touch,keyButton('Enter'));
      const wrong=await measure(page);
      fit(wrong,'playing'); stable(first,wrong);
      expect(wrong.tiles.slice(0,5).map(x=>x.mark)).toEqual(['present','present','present','absent','absent']);
      expect(wrong.message.text).toBe('Lượt 1. A, sai vị trí; N, sai vị trí; N, sai vị trí; N, không có; A, không có. Còn 5 lượt.');
      await expect(page.locator(keyButton('N'))).toHaveAttribute('data-mark','present');
      await expect(page.locator('#attempts')).toHaveText('1/6');

      await page.keyboard.type('NGOAN');
      await page.keyboard.press('Enter');
      const won=await measure(page);
      fit(won,'finished'); stable(first,won);
      expect(won.tiles.slice(5,10).map(x=>x.mark)).toEqual(Array(5).fill('correct'));
      await expect(page.locator('#game-status')).toHaveText('Bạn thắng sau 2 lượt!');
      await expect(page.locator('#answer')).toHaveText('Đáp án là NGOAN.');
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.locator('#meaning')).toBeHidden();
      expect(await record(page)).toEqual({best:2,streak:3});
      await raw(page,touch,'#hint');
      const meaning=await measure(page);
      fit(meaning,'finished'); stable(first,meaning);
      expect(meaning.meaning.fit && meaning.meaning.textFit && meaning.meaning.hit,JSON.stringify(meaning.meaning)).toBe(true);
      expect(meaning.meaning.text).toBe('Biết nghe lời và cư xử lễ phép.');
      await expect(page.locator('#hint')).toHaveAttribute('aria-expanded','true');
      await raw(page,touch,'#hint');
      await expect(page.locator('#meaning')).toBeHidden();

      await raw(page,touch,'#start');
      const replay=await measure(page);
      fit(replay,'playing'); stable(first,replay);
      expect(replay.tiles.every(t=>!t.text&&!t.mark)).toBe(true);
      expect(replay.rows.flat().every(k=>!k.mark)).toBe(true);
      await expect(page.locator('#meaning')).toBeEmpty();
      await expect(page.locator('#attempts')).toHaveText('0/6');
      await expect(page.locator('#best')).toHaveText('2');
      await expect(page.locator('#streak')).toHaveText('3');
      const distinctWrong = ['QQQQQ', 'ZZZZZ', 'XXXXX', 'VVVVV', 'JJJJJ', 'MMMMM'];
      for (const [index, guess] of distinctWrong.entries()) {
        await page.keyboard.type(guess);
        await page.keyboard.press('Enter');
        await expect(page.locator('#attempts')).toHaveText(`${index + 1}/6`);
      }
      const lost=await measure(page);
      fit(lost,'finished'); stable(first,lost);
      expect(lost.tiles.slice(25).map(x=>x.mark)).toEqual(Array(5).fill('absent'));
      await expect(page.locator('#game-status')).toHaveText('Bạn đã hết 6 lượt.');
      await expect(page.locator('#answer')).toHaveText('Đáp án là KHOAI.');
      expect(await record(page)).toEqual({best:2,streak:0});
      await raw(page,touch,'#hint');
      const long=await measure(page);
      fit(long,'finished'); stable(first,long);
      expect(long.meaning.fit && long.meaning.textFit && long.meaning.hit,JSON.stringify(long.meaning)).toBe(true);
      expect(long.meaning.text).toBe('Tên gọi chung của một số loại củ ăn được như khoai lang, khoai tây.');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('unrelated focused navigation keeps its input, focus and scroll',async({browser,baseURL})=>{
  const {context,page,touch}=await open(browser,baseURL,[640,360],'dark');
  try {
    await raw(page,touch,'#start');
    await page.keyboard.type('NG');
    const related=page.locator('.game-related .game-card').first();
    for(let i=0;i<35&&!(await related.evaluate(el=>el===document.activeElement));i++) await page.keyboard.press('Tab');
    await expect(related).toBeFocused();
    const scroll=await page.evaluate(()=>scrollY);
    expect(scroll).toBeGreaterThan(0);
    await page.keyboard.type('OAN');
    await expect(related).toBeFocused();
    expect(await page.evaluate(()=>scrollY)).toBe(scroll);
    await expect(page.locator('#attempts')).toHaveText('0/6');
    const cells=await page.locator('.doan-chu-tile').allTextContents();
    expect(cells.slice(0,5)).toEqual(['N','G','','','']);
  } finally { await context.close(); }
});

for (const size of [[320, 700], [390, 844], [568, 320], [640, 360], [1067, 815], [1560, 918]]) {
  for (const theme of ['dark', 'light']) {
    test(`Đoán chữ keeps a duplicate editable, free and fully visible at ${size.join('×')} ${theme}`, async ({ browser, baseURL }) => {
      const { context, page, touch, errors } = await open(browser, baseURL, size, theme);
      try {
        const message = page.locator('#message'), attempts = page.locator('#attempts'), board = page.locator('#board');
        const type = word => touch ? typeOnScreen(page, true, word) : page.keyboard.type(word);
        const submit = () => touch ? raw(page, true, keyButton('Enter')) : page.keyboard.press('Enter');
        await raw(page, touch, '#start');
        await type('KHOAI');
        await submit();
        await expect(attempts).toHaveText('1/6');
        const scored = await measure(page);
        expect(scored.tiles.slice(0, 5).map(tile => tile.mark)).toEqual(['absent', 'absent', 'correct', 'correct', 'absent']);
        await type('ANNNA');
        await submit();
        await expect(attempts).toHaveText('2/6');
        const known = await measure(page);
        expect(known.tiles.slice(5, 10).map(tile => tile.mark)).toEqual(['present', 'present', 'present', 'absent', 'absent']);

        // Compare raw touch uppercase keys to lowercase physical input on the
        // same round; the match must still refer to the first scored row.
        if (touch) await page.keyboard.type('khOai');
        else await typeOnScreen(page, false, 'KHOAI');
        const draft = await measure(page);
        expect(draft.tiles.slice(10, 15).map(tile => tile.text).join('')).toBe('KHOAI');
        await submit();
        await expect(attempts).toHaveText('2/6');
        await expect(message).toHaveText('Đã đoán KHOAI ở lượt 1. Không mất lượt.');
        await expect(message).toHaveAttribute('role', 'status');
        await expect(message).toHaveAttribute('aria-atomic', 'true');
        await expect(board).toBeFocused();
        const rejected = await measure(page);
        stable(draft, rejected);
        expect(rejected.scroll).toBe(draft.scroll);
        expect(rejected.gameScroll).toBe(draft.gameScroll);
        expect(rejected.overflow).toBe(false);
        // Short landscape may put empty lines of the existing reserved status
        // box below the fold; the full rendered correction itself must fit.
        expect(rejected.message.textVisible && rejected.message.textFit, JSON.stringify(rejected.message)).toBe(true);
        expect(rejected.keyboard.fit && rejected.board.fit).toBe(true);
        expect(rejected.tiles).toEqual(draft.tiles);
        expect(rejected.rows).toEqual(draft.rows);
        await submit();
        await expect(attempts).toHaveText('2/6');
        await expect(message).toHaveText('Đã đoán KHOAI ở lượt 1. Không mất lượt.');
        expect(await record(page)).toEqual({ best: 5, streak: 2 });

        if (touch) await raw(page, true, keyButton('Backspace'));
        else await page.keyboard.press('Backspace');
        await type('Z');
        await expect(message).toBeEmpty();
        await submit();
        await expect(attempts).toHaveText('3/6');
        const edited = await measure(page);
        expect(edited.tiles.slice(10, 15).map(tile => tile.text).join('')).toBe('KHOAZ');
        expect(edited.tiles.slice(10, 15).map(tile => tile.mark)).toEqual(['absent', 'absent', 'correct', 'correct', 'absent']);
        stable(rejected, edited);

        await type('NGOAN');
        await submit();
        await expect(page.locator('#game-status')).toHaveText('Bạn thắng sau 4 lượt!');
        await expect(page.locator('#start')).toBeFocused();
        expect(await record(page)).toEqual({ best: 4, streak: 3 });
        await raw(page, touch, '#start');
        await expect(attempts).toHaveText('0/6');
        await expect(board).toBeFocused();
        await type('KHOAI'); // This replay's solution appeared in the prior round.
        await submit();
        await expect(page.locator('#game-status')).toHaveText('Bạn thắng sau 1 lượt!');
        expect(await record(page)).toEqual({ best: 1, streak: 4 });
        expect(errors).toEqual([]);
      } finally { await context.close(); }
    });
  }
}

for (const size of [[640,360],[844,390]]) {
  test(`native fullscreen preserves board + keyboard and returns to a hittable result at ${size.join('×')}`,async({browser,baseURL})=>{
    const {context,page,touch}=await open(browser,baseURL,size,'light');
    try {
      await raw(page,touch,'#start');
      await raw(page,touch,'.game-fullscreen');
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','true');
      fit(await measure(page),'playing',false);
      await typeOnScreen(page,touch,'NGOAN');
      await raw(page,touch,keyButton('Enter'));
      fit(await measure(page),'finished',false);
      await page.evaluate(async()=>{
        const change=new Promise(resolve=>document.addEventListener('fullscreenchange',resolve,{once:true}));
        await document.exitFullscreen();
        await change;
        await new Promise(requestAnimationFrame);
      });
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','false');
      fit(await measure(page),'finished');
      await raw(page,touch,'#start');
      fit(await measure(page),'playing');
      await expect(page.locator('#best')).toHaveText('1');
    } finally { await context.close(); }
  });
}
