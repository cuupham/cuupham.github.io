const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const key = 'tobirift:xep-bong:best';
const now = Date.parse('2026-01-01T00:00:00Z');
const phase = '#play-area';
const tube = n => `#board button:nth-child(${n + 1})`;
const colors = ['red', 'yellow', 'green', 'blue'];
const symbols = ['●', '▲', '■', '◆'];
const initial = [[0, 3, 3, 2], [1, 2, 3, 2], [2, 3, 1, 1], [0, 0, 1, 0], [], []];
const second = [[3, 3, 1, 1], [1, 2, 2, 0], [2, 0, 3, 0], [3, 1, 2, 0], [], []];
const third = [[2, 1, 1, 0], [0, 2, 0, 3], [0, 3, 1, 2], [2, 3, 3, 1], [], []];
const fourth = [[1, 2, 3, 0], [0, 1, 0, 1], [3, 2, 3, 2], [2, 1, 3, 0], [], []];
const path = [[0, 4], [0, 5], [0, 5], [1, 4], [1, 5], [1, 4], [2, 1], [2, 1], [2, 5], [3, 0], [3, 1]];
const solved = [[0, 0], [1, 1, 1, 1], [2], [0, 0], [2, 2, 2], [3, 3, 3, 3]];

async function open(browser, baseURL, [width, height], theme) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce',
    isMobile: touch, hasTouch: touch, serviceWorkers: 'block',
  });
  await context.addInitScript(key => {
    let seed = 12;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    if (!localStorage.getItem(key)) localStorage.setItem(key, '17');
  }, key);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => { if (r.url().startsWith(baseURL) && r.status() >= 400) errors.push(r.url()); });
  page.on('requestfailed', r => { if (r.url().startsWith(baseURL)) errors.push(r.url()); });
  await page.goto('/games/xep-bong.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  return { page, context, touch, errors };
}

async function measure(page) {
  return page.evaluate(() => {
    const floor = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const box = el => {
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const range = document.createRange();
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      return {
        x, y, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, text: el.textContent.trim(),
        fit: r.width > 0 && r.height > 0 && r.left >= -.25 && r.right <= innerWidth + .25 && r.top >= floor - .25 && r.bottom <= innerHeight + .25,
        textFit: !t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit: [[x,y],[x,r.top+2],[x,r.bottom-2],[r.left+2,y],[r.right-2,y]].every(([a,b]) => el.contains(document.elementFromPoint(a,b))),
      };
    };
    const one = s => box(document.querySelector(s));
    const all = s => [...document.querySelectorAll(s)].map(box);
    return {
      phase: document.querySelector('#play-area').dataset.phase,
      vw: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      gameScroll: document.querySelector('.xep-bong-game').scrollTop, deck: one('#play-area'), board: one('#board'),
      title: one('#game-title'), clock: one('#time'), guide: one('summary'), hud: all('.xep-bong-hud .stat-chip'),
      panel: one('.xep-bong-panel'), status: one('#round-status'), result: one('#game-status'), summary: one('#game-summary'),
      start: one('#start'), replay: one('#result-replay'), links: all('.game-end-links a'),
      tools: all('.game-toolbar > *').filter(x=>x.w), actions: all('#game-actions button').filter(x=>x.w),
      tubes: [...document.querySelectorAll('#board button')].map(el => ({
        button: box(el), stack: box(el.querySelector('.xep-bong-stack')), count: box(el.querySelector('.xep-bong-count')),
        balls: [...el.querySelectorAll('.xep-bong-ball')].map(ball => ({ color: ball.dataset.color, ...box(ball) })),
      })),
    };
  });
}

function fits(x, text = true) { expect(x.fit && (!text || x.textFit), JSON.stringify(x)).toBe(true); }
function target(x, text = true) {
  fits(x, text);
  expect(x.hit, JSON.stringify(x)).toBe(true);
  expect(Math.min(x.w, x.h)).toBeGreaterThanOrEqual(44);
}
function inside(x, y) {
  expect(x.l).toBeGreaterThanOrEqual(y.l - .25);
  expect(x.r).toBeLessThanOrEqual(y.r + .25);
  expect(x.t).toBeGreaterThanOrEqual(y.t - .25);
  expect(x.b).toBeLessThanOrEqual(y.b + .25);
}
function fit(s, state) {
  expect(s.phase).toBe(state);
  expect(s.scroll).toBe(0);
  expect(s.gameScroll).toBe(0);
  expect(s.overflow).toBe(false);
  expect(s.deck.x).toBeCloseTo(s.vw / 2, 1);
  if (s.vw < 560 || s.vw >= 896) expect(s.board.x).toBeCloseTo(s.vw / 2, 1);
  if (s.vw >= 896) expect(s.board.w).toBeGreaterThan(700);
  [s.deck, s.board, s.panel].forEach(x => fits(x, false));
  [s.title, s.clock, ...s.hud].forEach(x => fits(x));
  [s.guide, ...s.tools, ...s.actions].forEach(x => target(x));
  expect(s.panel.l >= s.board.r || s.panel.t >= s.board.b).toBe(true);
  expect(s.tubes).toHaveLength(6);
  expect(new Set(s.tubes.map(t => t.button.y)).size).toBe(s.vw < 560 ? 2 : 1);
  const all = s.tubes.flatMap(t => t.balls);
  expect(all).toHaveLength(16);
  for (const [i, color] of colors.entries()) expect(all.filter(b => b.color === color).map(b => b.text)).toEqual(Array(4).fill(symbols[i]));
  for (const { button, stack, count, balls } of s.tubes) {
    expect(button.w).toBeCloseTo(s.tubes[0].button.w, 1);
    expect(button.h).toBeCloseTo(s.tubes[0].button.h, 1);
    expect(stack.w).toBeCloseTo(s.tubes[0].stack.w, 1);
    expect(stack.h).toBeCloseTo(s.tubes[0].stack.h, 1);
    expect(Math.min(button.w, button.h)).toBeGreaterThanOrEqual(44);
    fits(button, false);
    fits(stack, false);
    fits(count);
    expect(count.text).toBe(`${balls.length}/4`);
    inside(stack, button);
    for (let i = 0; i < balls.length; i += 1) {
      fits(balls[i]);
      inside(balls[i], stack);
      if (i) expect(balls[i].b).toBeLessThan(balls[i - 1].t);
    }
    if (state === 'playing') target(button, false);
  }
  if (state === 'ready') target(s.start);
  if (state === 'playing') fits(s.status);
  if (state === 'won') {
    target(s.replay);
    s.links.forEach(x => target(x));
  }
  if (state !== 'playing') [s.result,s.summary].forEach(x=>fits(x));
}

function stable(a, b) {
  for (const key of ['board','panel','status','guide']) {
    for (const dim of ['x','y','w','h']) expect(a[key][dim], key+dim).toBeCloseTo(b[key][dim], 1);
  }
}
function stacks(state) { return state.tubes.map(t => t.balls.map(b => colors.indexOf(b.color))); }

async function raw(page, touch, selector) {
  const p = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert],:disabled,[aria-disabled="true"]') };
  });
  expect(p.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

async function transfer(page, touch, from, to) {
  await raw(page,touch,tube(from));
  await raw(page,touch,tube(to));
}
const text = (p,s,value) => expect(p.locator(s)).toHaveText(value);

for (const size of sizes) for (const theme of ['light','dark']) {
  test(`Xếp bóng complete tubes, exact elapsed clock and fresh replay at ${size.join('×')} (${theme})`, async ({browser,baseURL}) => {
    const {page,context,touch,errors}=await open(browser,baseURL,size,theme);
    try {
      const ready=await measure(page);
      fit(ready,'ready');
      expect(stacks(ready)).toEqual(initial);
      expect(ready.tubes.map(t=>t.balls.length)).toEqual([4,4,4,4,0,0]);
      await raw(page,touch,'#start');
      const first=await measure(page);
      fit(first,'playing');
      await expect(page.locator(tube(0))).toBeFocused();
      await text(page,'#time','00:00');
      await expect(page.locator('#time')).toHaveAttribute('aria-live','off');
      await text(page,'#moves','0');
      await text(page,'#best','17');
      await page.clock.runFor(999);
      await text(page,'#time','00:00');
      await page.clock.runFor(1);
      await text(page,'#time','00:01');
      await page.keyboard.press('1');
      await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed','true');
      await text(page,'#round-status','Đã chọn bóng lục ở ống 1.');
      const chosen=await measure(page);
      fit(chosen,'playing');
      stable(first,chosen);
      expect(chosen.tubes[0].balls.at(-1).y).toBeCloseTo(first.tubes[0].balls.at(-1).y-2,1);
      await raw(page,touch,tube(1));
      await text(page,'#round-status','Ống 2 đã đầy. Chọn ống khác.');
      await text(page,'#moves','0');
      await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed','true');
      expect(stacks(await measure(page))).toEqual(initial);
      await page.keyboard.press('Escape');
      await text(page,'#round-status','Đã hủy chọn. Chọn một ống có bóng.');
      await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed','false');
      await raw(page,touch,tube(5));
      await text(page,'#round-status','Ống 6 đang trống. Chọn một ống có bóng.');
      await transfer(page,touch,...path[0]);
      await text(page,'#round-status','Đã chuyển bóng lục vào ống 5.');
      await text(page,'#moves','1');
      await raw(page,touch,tube(0));
      await raw(page,touch,tube(4));
      await text(page,'#round-status','Bóng trên cùng ở ống 5 khác màu. Chọn ống khác.');
      await text(page,'#moves','1');
      await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed','true');
      const wrong=await measure(page);
      fit(wrong,'playing');
      stable(first,wrong);
      await page.keyboard.press('Escape');
      await page.clock.runFor(2345);
      await text(page,'#time','00:03');
      for (const [a,b] of path.slice(1)) await transfer(page,touch,a,b);
      const win=await measure(page);
      fit(win,'won');
      expect(stacks(win)).toEqual(solved);
      for(const prop of ['x','y','w','h']) expect(win.board[prop]).toBeCloseTo(first.board[prop],1);
      await text(page,'#moves','11');
      await text(page,'#best','11');
      await text(page,'#game-status','Bạn đã thắng!');
      await text(page,'#game-summary','11 nước đi · 00:03');
      await expect(page.locator('#result-replay')).toBeFocused();
      await expect(page.locator(phase).getByRole('button',{name:'Chơi lại',exact:true})).toHaveCount(1);
      await expect(page.locator(phase).getByRole('link',{name:'Về thư viện',exact:true})).toHaveCount(1);
      await expect(page.locator(phase).getByRole('button',{name:/Hoàn tác/})).toHaveCount(0);
      await page.clock.runFor(4000);
      await text(page,'#time','00:03');
      expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe('11');

      await raw(page,touch,'#result-replay');
      const replay=await measure(page);
      fit(replay,'playing');
      expect(stacks(replay)).toEqual(second);
      await expect(page.locator(tube(0))).toBeFocused();
      await text(page,'#moves','0');
      await text(page,'#time','00:00');
      await text(page,'#best','11');
      await page.clock.runFor(1000);
      await text(page,'#time','00:01');
      await raw(page,touch,'#restart');
      fit(await measure(page),'playing');
      expect(stacks(await measure(page))).toEqual(third);
      await text(page,'#time','00:00');
      await raw(page,touch,'#shuffle');
      fit(await measure(page),'playing');
      expect(stacks(await measure(page))).toEqual(fourth);
      await text(page,'#round-status','Đã xáo bóng. Chọn một ống có bóng.');
      await text(page,'#time','00:00');
      await text(page,'#moves','0');
      await text(page,'#best','11');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('Tab and Space are native; number and Escape do not capture unrelated focus',async({browser,baseURL})=>{
  const {page,context,touch}=await open(browser,baseURL,[320,700],'dark');
  try {
    await raw(page,touch,'#start');
    await raw(page,touch,'.xep-bong-guide summary');
    await expect(page.locator('#game-hint')).toBeVisible();
    await raw(page,touch,'.xep-bong-guide summary');
    await expect(page.locator('#game-hint')).toBeHidden();
    await raw(page,touch,tube(0));
    await page.keyboard.press('Tab');
    await expect(page.locator(tube(1))).toBeFocused();
    await expect(page.locator(tube(1))).toHaveCSS('outline-style','solid');
    await page.keyboard.press('Space');
    await text(page,'#round-status','Ống 2 đã đầy. Chọn ống khác.');
    const related=page.locator('.game-related a').first();
    for(let i=0;i<20&&!(await related.evaluate(el=>document.activeElement===el));i++) await page.keyboard.press('Tab');
    await expect(related).toBeFocused();
    const scroll=await page.evaluate(()=>scrollY);
    await page.keyboard.press('2');
    await page.keyboard.press('Escape');
    await expect(related).toBeFocused();
    expect(await page.evaluate(()=>scrollY)).toBe(scroll);
    await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed','true');
    expect(stacks(await measure(page))).toEqual(initial);
  } finally { await context.close(); }
});

test('native fullscreen, exit and resize keep selection, elapsed clock and sole result Replay',async({browser,baseURL})=>{
  const {page,context,touch}=await open(browser,baseURL,[640,360],'light');
  try {
    await raw(page,touch,'#start');
    await page.keyboard.press('1');
    await raw(page,touch,'.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','true');
    fit(await measure(page),'playing');
    await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed','true');
    await page.clock.runFor(1000);
    await text(page,'#time','00:01');
    await page.evaluate(async()=>{await document.exitFullscreen();});
    await page.clock.runFor(32);
    await page.setViewportSize({width:844,height:390});
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','false');
    fit(await measure(page),'playing');
    await raw(page,touch,'.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','true');
    await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed','true');
    await raw(page,touch,tube(4));
    for(const [a,b] of path.slice(1)) await transfer(page,touch,a,b);
    fit(await measure(page),'won');
    await text(page,'#time','00:01');
    await expect(page.locator('#result-replay')).toBeFocused();
    await page.evaluate(async()=>{await document.exitFullscreen();});
    await page.clock.runFor(32);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','false');
    fit(await measure(page),'won');
    await raw(page,touch,'#result-replay');
    fit(await measure(page),'playing');
    expect(stacks(await measure(page))).toEqual(second);
    await text(page,'#time','00:00');
  } finally { await context.close(); }
});
