const { expect, test } = require('@playwright/test');

const sizes = [[320,700],[390,844],[640,360],[844,390],[1560,918]];
const key = 'tobirift:doan-mau:best';
const buttons = '.doan-mau-choices button';
const option = index => `${buttons}:nth-child(${index + 1})`;
const format = new Intl.NumberFormat('vi', { maximumFractionDigits: 1 });
const seconds = time => `${format.format(time / 1000)} giây`;

async function open(browser, baseURL, [width,height], theme, best) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport:{width,height}, colorScheme:theme, reducedMotion:'reduce', isMobile:touch, hasTouch:touch,
  });
  await context.addInitScript(({key,best}) => {
    Math.random = () => .99999;
    if (best !== undefined) localStorage.setItem(key, String(best));
  }, {key,best});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/games/doan-mau.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({time:0});
  await page.clock.pauseAt(1000);
  return {context,page,touch,errors};
}

async function measure(page) {
  return page.evaluate(() => {
    const sticky = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const box = el => {
      const r = el.getBoundingClientRect(), x = r.x+r.width/2, y = r.y+r.height/2;
      const range = document.createRange();
      range.selectNodeContents(el);
      const txt = range.getBoundingClientRect();
      return {
        x,y,w:r.width,h:r.height,text:el.textContent.trim(),
        fit:r.top>=sticky-.25 && r.bottom<=innerHeight+.25 && r.left>=-.25 && r.right<=innerWidth+.25 && r.width>0 && r.height>0,
        hit:el.contains(document.elementFromPoint(x,y)),
        edges:[[x,r.top+2],[x,r.bottom-2],[r.left+2,y],[r.right-2,y]]
          .every(([edgeX,edgeY]) => el.contains(document.elementFromPoint(edgeX,edgeY))),
        textFit:!txt.width || (txt.left>=r.left-.25 && txt.right<=r.right+.25 && txt.top>=r.top-.25 && txt.bottom<=r.bottom+.25),
      };
    };
    const one = sel => box(document.querySelector(sel));
    const all = sel => [...document.querySelectorAll(sel)].map(box);
    return {
      phase:document.querySelector('#play-area').dataset.phase, center:innerWidth/2, scroll:scrollY,
      gameScroll:document.querySelector('.doan-mau-game').scrollTop, overflow:document.documentElement.scrollWidth>innerWidth,
      area:one('#play-area'), word:one('#color-word'), time:one('#time'), status:one('#round-status'),
      guide:one('#game-hint'), start:one('#start'), summary:one('#game-summary'),
      answers:all('.doan-mau-choices button'), tools:all('.game-toolbar > *'), stats:all('.doan-mau-hud > *'), links:all('.game-end-links > a'),
    };
  });
}

function fit(state, phase, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  expect(state.gameScroll).toBe(0);
  expect(state.overflow).toBe(false);
  expect(state.area.x).toBeCloseTo(state.center,1);
  for (const name of ['area','word','time','status','guide']) {
    const el = state[name];
    expect(el.fit && el.textFit, `${name} ${JSON.stringify(el)}`).toBe(true);
  }
  for (const name of ['answers','stats','tools']) {
    const group = state[name];
    for (const [index,el] of group.entries()) {
      expect(el.fit && el.textFit, `${name}[${index}] ${JSON.stringify(el)}`).toBe(true);
      if (name !== 'answers' || phase === 'playing') expect(el.hit).toBe(true);
      expect(el.w).toBeCloseTo(group[0].w,1);
      expect(el.h).toBeCloseTo(group[0].h,1);
      if (name !== 'stats') expect(Math.min(el.w,el.h)).toBeGreaterThanOrEqual(44);
      if (name === 'answers') {
        expect(el.x).toBeCloseTo(group[index%2].x,1);
        expect(el.y).toBeCloseTo(group[index<2?0:2].y,1);
      }
    }
  }
  if (phase === 'playing') expect(state.word.hit).toBe(true);
  else {
    expect(state.start.fit && state.start.hit && state.start.edges && state.summary.fit && state.summary.textFit).toBe(true);
    expect(Math.min(state.start.w,state.start.h)).toBeGreaterThanOrEqual(44);
  }
  if (phase === 'finished') {
    for (const link of state.links) expect(link.fit && link.hit && link.edges && Math.min(link.w,link.h)>=44).toBe(true);
  }
}

function stable(before, after) {
  const geometry = ({x,y,w,h}) => [x,y,w,h];
  for (const name of ['word','time','status','area']) {
    for (const [i,value] of geometry(before[name]).entries()) expect(geometry(after[name])[i],name).toBeCloseTo(value,1);
  }
  for (const [i,el] of before.answers.entries()) {
    for (const [j,value] of geometry(el).entries()) expect(geometry(after.answers[i])[j]).toBeCloseTo(value,1);
  }
}

async function raw(page,touch,selector) {
  const p = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
    return {x,y,hit:el.contains(document.elementFromPoint(x,y)) && !el.closest('[inert], :disabled, [aria-disabled="true"]')};
  });
  expect(p.hit,selector).toBe(true);
  if (touch) await page.touchscreen.tap(p.x,p.y);
  else await page.mouse.click(p.x,p.y);
}

async function inkIndex(page) {
  const ink = await page.locator('#color-word').getAttribute('data-color');
  return await page.locator(buttons).evaluateAll((opts,ink) => opts.findIndex(b=>b.dataset.color===ink),ink);
}
async function correct(page,touch) { await raw(page,touch,option(await inkIndex(page))); }

for (const size of sizes) for (const theme of ['dark','light']) {
  test(`ink, equal A–D, timer and previous verdict fit at ${size.join('×')} (${theme})`, async ({browser,baseURL}) => {
    const {context,page,touch,errors} = await open(browser,baseURL,size,theme);
    try {
      await expect(page.getByRole('heading',{name:'Cách chơi',exact:true})).toHaveCount(1);
      const opening = await measure(page);
      fit(opening,'ready');
      await raw(page,touch,'#start');
      const first = await measure(page);
      fit(first,'playing'); stable(opening,first);
      expect(first.word.text).toBe('XANH DƯƠNG');
      await expect(page.locator(option(3))).toHaveAccessibleName('Xanh dương');
      await expect(page.locator('#color-word')).not.toHaveAttribute('aria-label');
      expect(first.time.text).toBe('10 giây');
      await expect(page.locator('#time')).toHaveAttribute('aria-live','off');
      await page.clock.runFor(100);
      await expect(page.locator('#time')).toHaveText('9,9 giây');
      await correct(page,touch);
      const right = await measure(page);
      fit(right,'playing'); stable(first,right);
      expect(right.time.text).toBe('9,5 giây');
      expect(right.status.text).toBe('Vòng 1 đúng, +10 điểm.');
      await expect(page.locator('#score')).toHaveText('10');
      const priorInk = await inkIndex(page);
      // Deterministic fixture repeatedly presents the same written word with alternating inks.
      await raw(page,touch,option((priorInk+1)%4));
      const wrong = await measure(page);
      fit(wrong,'playing'); stable(first,wrong);
      expect(wrong.time.text).toBe('9 giây');
      expect(wrong.status.text).toMatch(/^Vòng 2 sai\. Màu mực là /);
      await expect(page.locator('#score')).toHaveText('10');
      await page.clock.runFor(8999);
      await expect(page.locator('#round')).toHaveText('3/10');
      await expect(page.locator('#time')).toHaveText('0,1 giây');
      await page.clock.runFor(1);
      const expired = await measure(page);
      fit(expired,'playing'); stable(first,expired);
      expect(expired.time.text).toBe('8,5 giây');
      expect(expired.status.text).toMatch(/^Vòng 3 hết giờ\. Màu mực là /);
      await expect(page.locator('#score')).toHaveText('10');
      for(let i=4;i<=10;i++) {
        await expect(page.locator('#round')).toHaveText(`${i}/10`);
        await expect(page.locator('#time')).toHaveText(seconds(10000-(i-1)*500));
        const before = await inkIndex(page);
        await correct(page,touch);
        if(i<10) expect(await inkIndex(page)).not.toBe(before);
      }
      const final=await measure(page);
      fit(final,'finished'); stable(first,final);
      expect(final.status.text).toBe('Vòng 10 đúng, +10 điểm.');
      expect(final.summary.text).toContain('80 điểm');
      expect(final.time.text).toBe('0 giây');
      await expect(page.locator('#start')).toBeFocused();
      expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe('80');
      await raw(page,touch,'#start');
      const replay=await measure(page);
      fit(replay,'playing'); stable(first,replay);
      expect(replay.time.text).toBe('10 giây');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('80');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('an actual correct hit scores at 5,499 ms and an actual hit at 5,500 ms expires',async({browser,baseURL})=>{
  for(const [elapsed,points] of [[5499,100],[5500,90]]) {
    const {context,page,touch}=await open(browser,baseURL,[640,360],'light');
    try {
      await raw(page,touch,'#start');
      // Offset input from the 100ms tick: at 5500 the actual input handler guards the deadline.
      await page.clock.runFor(1);
      for(let i=1;i<10;i++) await correct(page,touch);
      await page.clock.runFor(elapsed);
      await expect(page.locator('#round')).toHaveText('10/10');
      await correct(page,touch);
      await expect(page.locator('#score')).toHaveText(String(points));
      await expect(page.locator('#round-status')).toContainText(points===100?'Vòng 10 đúng':'Vòng 10 hết giờ');
      fit(await measure(page),'finished');
    } finally { await context.close(); }
  }
});

test('number shortcuts stay on the board and a final expiry preserves unrelated focus, scroll and prior best',async({browser,baseURL})=>{
  const {context,page,touch}=await open(browser,baseURL,[640,360],'dark',100);
  try {
    await raw(page,touch,'#start');
    for(let i=1;i<10;i++){
      const index=await inkIndex(page);
      await page.keyboard.press(String(index+1));
      await expect(page.locator(option(index))).toBeFocused();
    }
    const related=page.locator('.game-related .game-card').first();
    for(let i=0;i<8&&!(await related.evaluate(el=>el===document.activeElement));i++) await page.keyboard.press('Tab');
    await expect(related).toBeFocused();
    const scrolled = await related.evaluate(el=>{
      window.scrollBy({top:el.getBoundingClientRect().top-innerHeight*.3,behavior:'instant'});
      return scrollY;
    });
    expect(scrolled).toBeGreaterThan(100);
    await page.keyboard.press(String((await inkIndex(page))+1));
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase','playing');
    await page.clock.runFor(5500);
    await expect(page.locator('#round-status')).toContainText('Vòng 10 hết giờ');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase','finished');
    await expect(related).toBeFocused();
    expect(await page.evaluate(()=>scrollY)).toBe(scrolled);
    expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe('100');
  } finally { await context.close(); }
});

for(const size of [[640,360],[844,390]]) {
  test(`fullscreen controls decouple from the timer and survive Replay at ${size.join('×')}`,async({browser,baseURL})=>{
    const {context,page,touch}=await open(browser,baseURL,size,'light');
    try {
      await raw(page,touch,'#start');
      await page.clock.runFor(300);
      const fullscreen='.game-fullscreen';
      await raw(page,touch,fullscreen);
      await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed','true');
      await page.clock.runFor(17);
      fit(await measure(page),'playing',false);
      await expect(page.locator('#time')).toHaveText('9,7 giây');
      for(let i=0;i<10;i++) await correct(page,touch);
      fit(await measure(page),'finished',false);
      await page.evaluate(async()=>{
        const event=new Promise(resolve=>document.addEventListener('fullscreenchange',resolve,{once:true}));
        await document.exitFullscreen();
        await event;
      });
      await page.clock.runFor(17);
      await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed','false');
      fit(await measure(page),'finished');
      await raw(page,touch,'#start');
      fit(await measure(page),'playing');
      await expect(page.locator('#best')).toHaveText('100');
    } finally { await context.close(); }
  });
}


test('longest ink verdict fits on the smallest phones and the next color cannot be revealed by labels',async({browser,baseURL})=>{
  for(const size of [[320,700],[640,360]]) {
    const {context,page,touch}=await open(browser,baseURL,size,'dark');
    try {
      await page.evaluate(()=>{ Math.random=()=>.2; });
      await raw(page,touch,'#start');
      const before=await measure(page);
      fit(before,'playing');
      expect(before.word.text).toBe('ĐỎ');
      await expect(page.locator('#color-word')).toHaveAttribute('data-color','blue');
      await expect(page.locator('#color-word')).not.toHaveAttribute('aria-label');
      await raw(page,touch,option(0));
      const after=await measure(page);
      fit(after,'playing');
      stable(before,after);
      expect(after.status.text).toBe('Vòng 1 sai. Màu mực là xanh dương.');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#round')).toHaveText('2/10');
    } finally { await context.close(); }
  }
});

for (const size of [[390,844],[640,360],[1067,815]]) {
  test(`holding Enter cannot answer or replay across focus changes at ${size.join('×')}`, async ({browser,baseURL}) => {
    const {context,page,touch,errors} = await open(browser,baseURL,size,'dark',20);
    try {
      const start = page.locator('#start');
      const round = page.locator('#round');
      const phase = page.locator('#play-area');
      const score = page.locator('#score');
      const toolbarReplay = page.locator('[data-game-restart="start"]');
      const focusedInk = async () => page.locator(option(await inkIndex(page)));
      const repeatEnter = async () => {
        for (let i=0;i<12;i++) await page.keyboard.down('Enter');
      };

      // Enter's initial native click starts; held-key repeats are delivered to the focused answer.
      await start.focus();
      await page.keyboard.down('Enter');
      await expect(page.locator(option(0))).toBeFocused();
      await repeatEnter();
      await expect(round).toHaveText('1/10');
      await expect(score).toHaveText('0');
      // An actual timeout can advance even when the key is still held; repeats on the next question cannot.
      await page.clock.runFor(10000);
      await repeatEnter();
      await expect(round).toHaveText('2/10');
      await expect(page.locator('#round-status')).toContainText('Vòng 1 hết giờ');
      await page.keyboard.up('Enter');

      // On round two, a fresh native Enter answers once even though the answer stays focused.
      const second = await focusedInk();
      await second.focus();
      await page.keyboard.down('Enter');
      await expect(round).toHaveText('3/10');
      await expect(second).toBeFocused();
      await repeatEnter();
      await expect(round).toHaveText('3/10');
      await expect(score).toHaveText('10');
      await page.keyboard.up('Enter');

      await page.keyboard.press(String((await inkIndex(page))+1)); // Number shortcut.
      await (await focusedInk()).focus();
      await page.keyboard.press('Space'); // Independent native Space activation.
      await correct(page,touch); // Independent native pointer or touch.
      for(let i=6;i<10;i++) await correct(page,touch);
      await expect(round).toHaveText('10/10');

      await (await focusedInk()).focus();
      await page.keyboard.down('Enter');
      await expect(start).toBeFocused();
      await expect(phase).toHaveAttribute('data-phase','finished');
      await repeatEnter();
      await expect(phase).toHaveAttribute('data-phase','finished');
      await expect(score).toHaveText('90');
      await expect(page.locator('#best')).toHaveText('90');
      expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe('90');

      // Toolbar is a second native replay control. Moving there while still holding cannot activate it.
      await toolbarReplay.focus();
      await repeatEnter();
      await expect(phase).toHaveAttribute('data-phase','finished');
      await page.keyboard.up('Enter');
      await page.keyboard.press('Enter');
      await expect(phase).toHaveAttribute('data-phase','playing');
      await expect(round).toHaveText('1/10');
      await expect(score).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('90');

      // Shift+Enter also has native activation: keep its first press, not the held repeats.
      await (await focusedInk()).focus();
      await page.keyboard.down('Shift');
      await page.keyboard.down('Enter');
      await repeatEnter();
      await expect(round).toHaveText('2/10');
      await expect(score).toHaveText('10');
      await page.keyboard.up('Enter');
      await page.keyboard.up('Shift');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}
