const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const bestKey = 'tobirift:doan-nghe:best';
const answer = index => `#game-actions button:nth-child(${index + 1})`;

async function open(browser, baseURL, width, height, colorScheme) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.addInitScript(() => {
    // Swap the longest true clue into round 1 and a long distractor into B.
    let calls = 0;
    Math.random = () => {
      calls++;
      return [8, 19].includes(calls) ? 0 : calls === 25 ? .15 : .99999;
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.goto('/games/doan-nghe.html');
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
      const r = el.getBoundingClientRect();
      const text = document.createRange();
      text.selectNodeContents(el);
      const t = text.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height, text: el.textContent.trim(), result: el.dataset.result,
        fit: r.top >= sticky - .25 && r.bottom <= innerHeight + .25 && r.left >= -.25 && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        textFit: !t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      };
    };
    const one = s => box(document.querySelector(s));
    const all = s => [...document.querySelectorAll(s)].map(box);
    return {
      center: innerWidth/2, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      phase: document.querySelector('#play-area').dataset.phase, board: one('#play-area'),
      start: one('#start'), time: one('#time'), status: one('#round-status'), guide: one('#game-hint'),
      clues: all('#clues li'), answers: all('#game-actions button'), tools: all('.game-toolbar > *'),
      stats: all('.doan-nghe-hud > *'), links: all('.game-end-links > a'),
    };
  });
}

function assertFit(state, phase, before, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  expect(state.overflow).toBe(false);
  if (phase === 'ready' || phase === 'finished') {
    expect(state.start.fit && state.start.hit, 'physically visible Start or Replay').toBe(true);
    expect(Math.min(state.start.w,state.start.h)).toBeGreaterThanOrEqual(44);
  }
  expect(state.board.x + state.board.w/2).toBeCloseTo(state.center,1);
  expect(state.board.fit && state.time.fit && state.status.fit && state.status.textFit && state.guide.fit).toBe(true);
  if (phase === 'playing' || phase === 'feedback') {
    expect(state.clues).toHaveLength(3);
    for (const clue of state.clues) expect(clue.fit && clue.textFit && clue.hit && !!clue.text).toBe(true);
  }
  expect(state.answers).toHaveLength(4);
  for (const [i, option] of state.answers.entries()) {
    expect(option.fit && option.textFit && (['ready','finished'].includes(phase) || option.hit)).toBe(true);
    expect(Math.min(option.h, option.w)).toBeGreaterThanOrEqual(44);
    expect(option.w).toBeCloseTo(state.answers[0].w,1);
    expect(option.h).toBeCloseTo(state.answers[0].h,1);
    expect(option.x).toBeCloseTo(state.answers[i%2].x,1);
    expect(option.y).toBeCloseTo(state.answers[i < 2 ? 0 : 2].y,1);
  }
  for (const group of [state.stats, state.tools]) for (const item of group) {
    expect(item.fit && item.hit && item.textFit).toBe(true);
    expect(item.w).toBeCloseTo(group[0].w,1);
    expect(item.h).toBeCloseTo(group[0].h,1);
    if (group === state.tools) expect(Math.min(item.h,item.w)).toBeGreaterThanOrEqual(44);
  }
  if (before) {
    for (const key of ['board', 'status']) for (const a of ['x','y','w','h']) expect(state[key][a]).toBeCloseTo(before[key][a],1);
    for (const [i,btn] of state.answers.entries()) for (const a of ['x','y','w','h']) expect(btn[a]).toBeCloseTo(before.answers[i][a],1);
    for (const [i,clue] of state.clues.entries()) for (const a of ['x','y','w','h']) expect(clue[a]).toBeCloseTo(before.clues[i][a],1);
  }
  if (phase === 'finished') for (const link of state.links) {
    expect(link.fit && link.hit && link.h >= 44).toBe(true);
    expect(link.w).toBeCloseTo(state.links[0].w,1);
  }
}

async function raw(page, touch, selector) {
  const pos = await page.locator(selector).evaluate(el => {
    const rect = el.getBoundingClientRect(), x = rect.x+rect.width/2, y = rect.y+rect.height/2;
    return { x, y, hit: el.contains(document.elementFromPoint(x,y)) && !el.closest('[inert], :disabled, [aria-disabled="true"]') };
  });
  expect(pos.hit,`raw ${selector}`).toBe(true);
  if (touch) await page.touchscreen.tap(pos.x,pos.y);
  else await page.mouse.click(pos.x,pos.y);
}

for (const [width, height] of sizes) for (const theme of ['dark','light']) {
  test(`the three longest-clue lines, equal options and full real 10-round lifecycle fit at ${width}×${height} (${theme})`, async ({ browser, baseURL }) => {
    const { context,page,touch,errors } = await open(browser,baseURL,width,height,theme);
    try {
      const ready = await measure(page);
      expect(ready.start.fit && ready.start.hit).toBe(true);
      assertFit(ready,'ready');
      await raw(page,touch,'#start');
      const first = await measure(page);
      assertFit(first,'playing',ready);
      expect(first.clues[2].text).toBe('Thiết kế hình dáng và công năng của tòa nhà');
      await expect(page.locator(answer(0))).toHaveAccessibleName('Kiến trúc sư');
      await expect(page.locator(answer(1))).toHaveAccessibleName('Tài xế xe buýt');
      await expect(page.locator(answer(2))).toHaveAccessibleName('Nhiếp ảnh gia');
      await expect(page.locator('#time')).toHaveText('15 giây');
      await raw(page,touch,answer(1));
      await expect(page.locator('#round-status')).toHaveText('Đoán sai. Đáp án là Kiến trúc sư.');
      await expect(page.locator(answer(0))).toHaveAttribute('data-result','correct');
      await expect(page.locator(answer(1))).toHaveAttribute('data-result','wrong');
      await expect(page.locator('#score')).toHaveText('0');
      assertFit(await measure(page),'feedback',ready);
      await page.clock.runFor(1199);
      await expect(page.locator('#round')).toHaveText('1/10');
      await page.keyboard.press('1');
      await expect(page.locator('#score')).toHaveText('0');
      await page.clock.runFor(1);
      assertFit(await measure(page),'playing',ready);
      await expect(page.locator('#round')).toHaveText('2/10');
      await raw(page,touch,answer(0));
      await expect(page.locator('#round-status')).toHaveText('Đoán đúng! +10 điểm.');
      await expect(page.locator('#score')).toHaveText('10');
      assertFit(await measure(page),'feedback',ready);
      await page.clock.runFor(1200);
      await expect(page.locator('#round')).toHaveText('3/10');
      await page.clock.runFor(14999);
      await expect(page.locator('#time')).toHaveText('1 giây');
      assertFit(await measure(page),'playing',ready);
      await page.clock.runFor(1);
      await expect(page.locator('#time')).toHaveText('0 giây');
      await expect(page.locator('#round-status')).toContainText('Hết giờ! Đáp án là');
      await expect(page.locator('#score')).toHaveText('10');
      assertFit(await measure(page),'feedback',ready);
      for (let round=4;round<=10;round++) {
        await page.clock.runFor(1200);
        await expect(page.locator('#round')).toHaveText(`${round}/10`);
        if (round === 7) {
          const pilot = await measure(page);
          expect(pilot.clues.map(clue => clue.text)).toEqual(['Làm việc trong buồng lái', 'Liên lạc với đài kiểm soát', 'Điều khiển máy bay cất cánh và hạ cánh']);
          assertFit(pilot,'playing',ready);
        }
        await raw(page,touch,answer(0));
      }
      await page.clock.runFor(1200);
      assertFit(await measure(page),'finished',ready);
      await expect(page.locator('#game-summary')).toContainText('Tổng điểm 80');
      await expect(page.locator('#start')).toBeFocused();
      expect(await page.evaluate(key => localStorage.getItem(key),bestKey)).toBe('80');
      await raw(page,touch,'#start');
      assertFit(await measure(page),'playing',ready);
      await expect(page.locator('#best')).toHaveText('80');
      await expect(page.locator('#time')).toHaveText('15 giây');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('true Tab and 1–4 work without stealing focus or scroll from related content', async ({browser,baseURL}) => {
  const {context,page,touch} = await open(browser,baseURL,640,360,'dark');
  try {
    await raw(page,touch,'#start');
    await expect(page.locator(answer(0))).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator(answer(1))).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#round-status')).toContainText('Đoán sai');
    await expect(page.locator(answer(1))).toBeFocused();
    await page.clock.runFor(1200);
    for(let round=2;round<10;round++) {
      await page.keyboard.press('1');
      await expect(page.locator('#round-status')).toContainText('Đoán đúng');
      await page.clock.runFor(1200);
    }
    for(let i=0;i<6;i++) await page.keyboard.press('Tab');
    const related = page.locator('.game-related .game-card').first();
    await expect(related).toBeFocused();
    const y = await related.evaluate(el => {
      window.scrollBy({top:el.getBoundingClientRect().top-innerHeight*.3,behavior:'instant'});
      return scrollY;
    });
    expect(y).toBeGreaterThan(100);
    await page.keyboard.press('1');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase','playing');
    await page.clock.runFor(15000);
    await expect(page.locator('#round-status')).toContainText('Hết giờ');
    await page.clock.runFor(1200);
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase','finished');
    await expect(related).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(y);
    expect(await page.evaluate(key => localStorage.getItem(key),bestKey)).toBe('80');
  } finally { await context.close(); }
});

for (const [width,height] of [[640,360],[844,390]]) {
  test(`manual pre-scroll and native fullscreen exit retain the active and result deck at ${width}×${height}`, async ({browser,baseURL}) => {
    const {context,page,touch} = await open(browser,baseURL,width,height,'light');
    try {
      const scrollFor = async (selector,max) => {
        await page.locator(selector).evaluate((el,max) => {
          const sticky = document.querySelector('.site-header').getBoundingClientRect().bottom;
          window.scrollBy({top:Math.min(max,el.getBoundingClientRect().top-sticky-4),behavior:'instant'});
        },max);
        expect((await measure(page)).scroll).toBeGreaterThan(0);
      };
      const enter = async () => {
        await raw(page,touch,'.game-fullscreen');
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','true');
        await page.clock.runFor(17);
      };
      const exit = async () => {
        await page.evaluate(async () => {
          const event = new Promise(resolve => document.addEventListener('fullscreenchange',resolve,{once:true}));
          await document.exitFullscreen();
          await event;
        });
        await page.clock.runFor(17);
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','false');
      };
      await scrollFor('#start',90);
      await raw(page,touch,'#start');
      assertFit(await measure(page),'playing',null,false);
      await scrollFor('.game-fullscreen',80);
      await enter();
      await raw(page,touch,answer(0));
      await exit();
      assertFit(await measure(page),'feedback',null,false);
      await scrollFor('.game-fullscreen',85);
      await enter();
      for(let round=2;round<=10;round++) {
        await page.clock.runFor(round === 2 ? 1166 : 1200);
        await raw(page,touch,answer(0));
      }
      await page.clock.runFor(1200);
      assertFit(await measure(page),'finished',null,false);
      await exit();
      assertFit(await measure(page),'finished',null,false);
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.locator('#best')).toHaveText('100');
      await raw(page,touch,'#start');
      assertFit(await measure(page),'playing',null,false);
    } finally { await context.close(); }
  });
}
