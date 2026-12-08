const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const bestKey = 'tobirift:lac-xi-ngau:best';

async function open(browser, baseURL, width, height, colorScheme, best, reducedMotion = 'reduce') {
  const touch = width < 1000;
  const context = await browser.newContext({ baseURL, viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme, reducedMotion });
  if (best !== undefined) {
    await context.addInitScript(({ key, best }) => { localStorage.setItem(key, String(best)); }, { key: bestKey, best });
  }
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/games/lac-xi-ngau.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { context, page, touch, errors };
}

async function seed(page, faces) {
  await page.evaluate(faces => {
    let calls = 0;
    Math.random = () => (faces[calls++] - .5) / 6;
    window.dieSamples = () => calls;
  }, faces);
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
        x, y, top: r.top, h: r.height, w: r.width,
        fit: r.top >= sticky - .25 && r.bottom <= innerHeight + .25 && r.left >= -.25 && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        textFit: !t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit: el.contains(document.elementFromPoint(x,y)), text: el.textContent.trim(), face: el.dataset.face,
        label: el.getAttribute('aria-label'), pips: (css.backgroundImage.match(/radial-gradient\(/g) || []).length, animation: css.animationName,
      };
    };
    const one = s => box(document.querySelector(s));
    const all = s => [...document.querySelectorAll(s)].map(box);
    return {
      center: innerWidth/2, scroll: scrollY, gameScroll: document.querySelector('.lac-xi-ngau-game').scrollTop,
      overflow: document.documentElement.scrollWidth > innerWidth,
      phase: document.querySelector('#play-area').dataset.phase, board: one('#play-area'),
      start: one('#start'), verdict: one('.lac-xi-ngau-verdict'), result: one('#game-summary'), guide: one('#game-hint'),
      dice: all('.lac-xi-ngau-die'), controls: all('#game-actions button'), tools: all('.game-toolbar > *'),
      stats: all('.lac-xi-ngau-hud > *'), links: all('.game-end-links > a'),
    };
  });
}

function check(state, phase, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  expect(state.gameScroll).toBe(0);
  expect(state.overflow).toBe(false);
  expect(state.board.fit && state.guide.fit && state.guide.textFit, JSON.stringify({board:state.board,guide:state.guide})).toBe(true);
  expect(state.board.x).toBeCloseTo(state.center, 1);
  expect(state.dice).toHaveLength(3);
  for (const die of state.dice) {
    expect(die.fit && die.hit).toBe(true);
    expect(die.w).toBeCloseTo(die.h, 1);
    expect(die.w).toBeCloseTo(state.dice[0].w, 1);
    expect(die.w).toBeGreaterThanOrEqual(70);
  }
  for (const group of [state.stats, state.tools, state.controls]) for (const item of group) {
    expect(item.fit && item.textFit).toBe(true);
    if (group !== state.controls || phase === 'playing' || phase === 'rolling') expect(item.hit).toBe(true);
    expect(item.w).toBeCloseTo(group[0].w, 1);
    expect(item.h).toBeCloseTo(group[0].h, 1);
    if (group !== state.stats) expect(Math.min(item.w,item.h),JSON.stringify(item)).toBeGreaterThanOrEqual(44);
  }
  if (phase === 'ready' || phase === 'finished') {
    expect(state.start.fit && state.start.hit && state.result.fit && state.result.textFit).toBe(true);
    expect(Math.min(state.start.w,state.start.h)).toBeGreaterThanOrEqual(44);
    if (phase === 'finished') for (const link of state.links) {
      expect(link.fit && link.hit && link.h >= 44).toBe(true);
      expect(link.w).toBeCloseTo(state.links[0].w, 1);
    }
  } else {
    expect(state.verdict.fit && state.verdict.textFit).toBe(true);
  }
}

function stable(reference, measured) {
  for (const key of ['dice', 'controls']) {
    for (const [index, el] of reference[key].entries()) {
      for (const axis of ['x', 'y', 'w', 'h']) expect(measured[key][index][axis]).toBeCloseTo(el[axis], 1);
    }
  }
  for (const axis of ['x', 'y', 'w', 'h']) {
    expect(measured.verdict[axis]).toBeCloseTo(reference.verdict[axis], 1);
    expect(measured.board[axis]).toBeCloseTo(reference.board[axis], 1);
  }
}

async function raw(page, touch, selector, allowDisabled = false) {
  const hit = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x,y)) && !el.closest('[inert]'),
      disabled: el.matches(':disabled,[aria-disabled="true"]') };
  });
  expect(hit.hit, selector).toBe(true);
  if (!allowDisabled) expect(hit.disabled, selector).toBe(false);
  if (touch) await page.touchscreen.tap(hit.x, hit.y);
  else await page.mouse.click(hit.x, hit.y);
}

function faces(state, expected) {
  expect(state.dice.map(die => die.face)).toEqual(expected.map(String));
  expect(state.dice.map(die => die.pips)).toEqual(expected);
  expect(state.dice.map(die => die.label)).toEqual(expected.map((face,i) => `Viên ${i+1}: ${face}`));
}

for (const [width, height] of sizes) for (const theme of ['dark', 'light']) {
  test(`three readable dice, fixed verdict and 10 physical rounds at ${width}×${height} (${theme})`, async ({ browser, baseURL }) => {
    const {context,page,touch,errors} = await open(browser,baseURL,width,height,theme);
    try {
      const ready = await measure(page);
      check(ready,'ready');
      await raw(page,touch,'#start');
      const active = await measure(page);
      check(active,'playing');
      stable(ready,active);
      await expect(page.locator('#tai')).toBeFocused();
      await expect(page.locator('#roll')).toHaveAttribute('aria-disabled','true');
      await raw(page,touch,'#roll',true);
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase','playing');
      await seed(page,[4,5,6, 1,2,3, 6,6,6, 4,5,6, ...Array.from({length:6},()=>[4,5,6]).flat()]);
      await raw(page,touch,'#tai');
      await expect(page.locator('#tai')).toHaveAttribute('aria-pressed','true');
      await raw(page,touch,'#roll');
      const rolling = await measure(page);
      check(rolling,'rolling');
      stable(active,rolling);
      expect(rolling.dice.every(die=>die.animation==='none')).toBe(true);
      await raw(page,touch,'#xiu',true);
      await raw(page,touch,'#roll',true);
      await page.clock.runFor(299);
      expect(await page.evaluate(()=>window.dieSamples())).toBe(0);
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase','rolling');
      await page.clock.runFor(1);
      const tai = await measure(page);
      check(tai,'playing');
      stable(active,tai);
      faces(tai,[4,5,6]);
      await expect(page.locator('#roll-result')).toHaveText('Tổng 15, Tài. Đoán đúng, +10 điểm!');
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#round')).toHaveText('2/10');

      const roll = async selector => {
        await raw(page,touch,selector);
        await raw(page,touch,'#roll');
        await page.clock.runFor(300);
      };
      await roll('#xiu');
      faces(await measure(page),[1,2,3]);
      await expect(page.locator('#roll-result')).toHaveText('Tổng 6, Xỉu. Đoán đúng, +10 điểm!');
      await roll('#tai');
      faces(await measure(page),[6,6,6]);
      await expect(page.locator('#roll-result')).toHaveText('Tổng 18, bộ ba. Lượt này không có điểm.');
      await expect(page.locator('#score')).toHaveText('20');
      await roll('#xiu');
      await expect(page.locator('#roll-result')).toHaveText('Tổng 15, Tài. Đoán sai.');
      await expect(page.locator('#score')).toHaveText('20');

      for (let round=5; round<=10; round++) {
        await expect(page.locator('#round')).toHaveText(`${round}/10`);
        await roll('#tai');
      }
      const result = await measure(page);
      check(result,'finished');
      stable(active,result);
      faces(result,[4,5,6]);
      await expect(page.locator('#game-summary')).toContainText('Tổng điểm 80 · Đúng 8/10 · Kỷ lục 80');
      await expect(page.locator('#start')).toBeFocused();
      expect(await page.evaluate(key=>localStorage.getItem(key),bestKey)).toBe('80');
      expect(await page.evaluate(()=>window.dieSamples())).toBe(30);
      await raw(page,touch,'#start');
      const replay = await measure(page);
      check(replay,'playing');
      stable(active,replay);
      expect(replay.dice.every(die=>!die.face&&die.pips===0)).toBe(true);
      await expect(page.locator('#best')).toHaveText('80');
      await expect(page.locator('#score')).toHaveText('0');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('physical keyboard and final roll do not take focus from related navigation',async ({browser,baseURL}) => {
  const {context,page,touch} = await open(browser,baseURL,640,360,'dark',100);
  try {
    await raw(page,touch,'#start');
    await seed(page,Array.from({length:10},()=>[4,5,6]).flat());
    await page.keyboard.press('x');
    await expect(page.locator('#xiu')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase','rolling');
    await page.keyboard.press('t');
    await page.keyboard.press('Enter');
    await page.clock.runFor(300);
    await expect(page.locator('#xiu')).toBeFocused();
    await expect(page.locator('#roll-result')).toContainText('Đoán sai');
    for(let round=2;round<=10;round++) {
      await page.keyboard.press('t');
      await page.keyboard.press('Enter');
      if(round<10) await page.clock.runFor(300);
    }
    const related=page.locator('.game-related .game-card').first();
    for(let i=0;i<6;i++) await page.keyboard.press('Tab');
    await expect(related).toBeFocused();
    const y=await page.evaluate(()=>scrollY);
    expect(y).toBeGreaterThan(0);
    await page.keyboard.press('x');
    await page.clock.runFor(300);
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase','finished');
    await expect(related).toBeFocused();
    expect(await page.evaluate(()=>scrollY)).toBe(y);
    expect(await page.evaluate(key=>localStorage.getItem(key),bestKey)).toBe('100');
  } finally { await context.close(); }
});

for (const [width,height] of [[640,360],[844,390]]) {
  test(`native fullscreen and replay preserve the complete working area at ${width}×${height}`,async ({browser,baseURL}) => {
    const {context,page,touch} = await open(browser,baseURL,width,height,'light','80','no-preference');
    try {
      await raw(page,touch,'#start');
      await seed(page,Array.from({length:10},()=>[4,5,6]).flat());
      await raw(page,touch,'.game-fullscreen');
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','true');
      await page.clock.runFor(17);
      check(await measure(page),'playing',false);
      for(let round=1;round<=10;round++) {
        await raw(page,touch,'#tai');
        await raw(page,touch,'#roll');
        if(round===1) {
          const rolling=await measure(page);
          expect(rolling.dice.every(die=>die.animation==='lac-xi-ngau-shake')).toBe(true);
        }
        await page.clock.runFor(300);
      }
      check(await measure(page),'finished',false);
      await page.evaluate(async ()=>{
        const done = new Promise(resolve=>document.addEventListener('fullscreenchange',resolve,{once:true}));
        await document.exitFullscreen();
        await done;
      });
      await page.clock.runFor(17);
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','false');
      check(await measure(page),'finished',false);
      await raw(page,touch,'#start');
      check(await measure(page),'playing',false);
      await expect(page.locator('#best')).toHaveText('100');
    } finally { await context.close(); }
  });
}
