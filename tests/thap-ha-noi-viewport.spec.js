const { expect, test } = require('@playwright/test');

const cases = [[320,700], [390,844], [640,360], [844,390], [1560,918]];
const peg = index => `.thap-ha-noi-peg:nth-child(${index + 1})`;
const bestKey = 'tobirift:thap-ha-noi:best';

async function open(browser, baseURL, width, height, colorScheme) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme, isMobile: touch, hasTouch: touch,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/games/thap-ha-noi.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { page, context, touch, errors };
}

async function measure(page) {
  return page.evaluate(() => {
    const sticky = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    function box(el) {
      const r = el.getBoundingClientRect();
      const textRange = document.createRange();
      textRange.selectNodeContents(el);
      const t = textRange.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height, text: el.textContent.trim(),
        fit: r.top >= sticky - .25 && r.bottom <= innerHeight + .25 && r.left >= -.25 && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        textFit: !t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      };
    }
    const one = s => box(document.querySelector(s));
    const all = s => [...document.querySelectorAll(s)].map(box);
    return {
      viewport: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      phase: document.querySelector('.play-area').dataset.phase, board: one('#hanoi-board'),
      open: one('#start'), restart: one('#restart'), overlay: one('#game-overlay'),
      status: one('#round-status'), guide: one('#game-hint'),
      hud: all('.hud > *'), toolbar: all('.game-toolbar > :not([hidden])'),
      actions: all('#hint,#undo'), pegs: all('.thap-ha-noi-peg'), best: one('#best-score'),
      marked: [...document.querySelectorAll('.thap-ha-noi-peg')].map(el => el.classList.contains('is-hint')),
      links: all('.game-end-links > a').filter(item => item.w > 0),
      towers: [...document.querySelectorAll('.thap-ha-noi-stack')].map(stack => [...stack.children].map(disc => Number(disc.dataset.size))),
    };
  });
}

function assertFit(state, phase, baseline, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  expect(state.overflow).toBe(false);
  if (phase !== 'playing') {
    expect(state.open.fit && state.open.hit, 'visible and physically reachable Start/Replay').toBe(true);
    expect(state.open.h).toBeGreaterThanOrEqual(44);
    expect(state.restart.h).toBe(0);
  } else {
    expect(state.open.h).toBe(0);
    expect(state.restart.fit && state.restart.hit).toBe(true);
  }
  expect(state.board.fit).toBe(true);
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.viewport / 2, 1);
  if (phase !== 'won') {
    expect(state.status.fit && state.status.textFit && state.guide.fit).toBe(true);
  } else {
    expect(state.overlay.y >= state.board.y + state.board.h - .25 || state.overlay.x >= state.board.x + state.board.w - .25).toBe(true);
    expect(state.links.length).toBeGreaterThanOrEqual(1);
    expect(state.links.every(item => item.fit && item.hit && item.h >= 44)).toBe(true);
  }
  if (baseline) {
    for (const key of ['x','y','w','h']) expect(state.board[key]).toBeCloseTo(baseline.board[key], 1);
  }
  expect(state.pegs).toHaveLength(3);
  for (const p of state.pegs) {
    expect(p.fit && p.textFit && (phase !== 'playing' || p.hit)).toBe(true);
    expect(p.y).toBeCloseTo(state.pegs[0].y, 1);
    expect(p.w).toBeCloseTo(state.pegs[0].w, 1);
    expect(p.h).toBeCloseTo(state.pegs[0].h, 1);
    expect(Math.min(p.w, p.h)).toBeGreaterThanOrEqual(44);
  }
  for (const group of [state.hud, state.toolbar, phase === 'won' ? [] : state.actions]) {
    for (const item of group) {
      expect(item.fit && item.hit && item.textFit).toBe(true);
      expect(item.w).toBeCloseTo(group[0].w, 1);
      expect(item.h).toBeCloseTo(group[0].h, 1);
      if (group !== state.hud) expect(Math.min(item.w, item.h)).toBeGreaterThanOrEqual(44);
    }
  }
}

async function point(page, sel) {
  return page.locator(sel).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert], :disabled') };
  });
}

async function raw(page, touch, sel) {
  const p = await point(page, sel);
  expect(p.hit, `raw ${sel}`).toBe(true);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

function solve(n, from = 0, to = 2, spare = 1) {
  if (!n) return [];
  return [...solve(n - 1, from, spare, to), [from, to], ...solve(n - 1, spare, to, from)];
}

for (const [width, height] of cases) for (const theme of ['dark','light']) {
  test(`all pegs, guidance and real 15-move solved stack fit at ${width}×${height} (${theme})`, async ({browser, baseURL}) => {
    const {page, context, touch, errors} = await open(browser, baseURL, width, height, theme);
    try {
      const ready = await measure(page);
      // Start must be present in the first view before assessing the rest.
      expect(ready.open.fit && ready.open.hit).toBe(true);
      assertFit(ready, 'ready');
      await raw(page, touch, '#start');
      assertFit(await measure(page), 'playing', ready);
      for (const [i, [from, to]] of solve(4).entries()) {
        if (i <= 2) {
          await raw(page, touch, '#hint');
          const hint = await measure(page);
          assertFit(hint, 'playing', ready);
          expect(hint.status.text).toMatch(/Gợi ý: Chuyển đĩa số/);
          expect(hint.marked).toEqual([0,1,2].map(peg => peg === from || peg === to));
          expect(hint.actions[0].text).toBe(`Xem lại (${2 - i})`);
        }
        await raw(page, touch, peg(from));
        await raw(page, touch, peg(to));
        if (i === 2) {
          await raw(page, touch, '#undo');
          await raw(page, touch, '#hint');
          const cached = await measure(page);
          assertFit(cached, 'playing', ready);
          expect(cached.status.text).toMatch(/Xem lại: Chuyển đĩa số/);
          expect(cached.actions[0].text).toBe('Xem lại (0)');
          expect(cached.marked).toEqual([0,1,2].map(peg => peg === from || peg === to));
          await raw(page, touch, peg(from));
          await raw(page, touch, peg(to));
        }
        if (i === 3) await page.clock.runFor(2250);
      }
      const won = await measure(page);
      assertFit(won, 'won', ready);
      expect(won.towers).toEqual([[],[],[4,3,2,1]]);
      await expect(page.locator('#moves')).toHaveText('15');
      await expect(page.locator('#score')).toHaveText('1000');
      await expect(page.locator('#elapsed-time')).toHaveText('0:02');
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.locator('#best-score')).toHaveText('15 nước · 1000 điểm');
      expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), bestKey)).toEqual({moves: 15, score: 1000});
      await page.clock.runFor(3000);
      await expect(page.locator('#elapsed-time')).toHaveText('0:02');
      await raw(page, touch, '#start');
      const replay = await measure(page);
      assertFit(replay, 'playing', ready);
      expect(replay.towers).toEqual([[4,3,2,1],[],[]]);
      expect(replay.actions[0].text).toBe('Gợi ý (3)');
      await expect(page.locator('#moves')).toHaveText('0');
      await expect(page.locator('#elapsed-time')).toHaveText('0:00');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

for (const [width,height] of [[320,700],[640,360]]) {
  test(`trusted captured touch drag obeys board-relative geometry, invalid and canceled releases at ${width}×${height}`, async ({browser, baseURL}) => {
    const {page, context, touch} = await open(browser, baseURL, width, height, 'dark');
    try {
      const cdp = await context.newCDPSession(page);
      const send = (type, p) => cdp.send('Input.dispatchTouchEvent', {
        type, touchPoints: p ? [{x: p.x, y: p.y, id: 1}] : [],
      });
      async function pick(from, target) {
        const source = await point(page, `${peg(from)} .thap-ha-noi-disc:last-child`);
        expect(source.hit).toBe(true);
        await send('touchStart', source);
        await send('touchMove', target);
        const ghost = await page.locator('#drag-disc').evaluate(el => {
          const r = el.getBoundingClientRect();
          const source = document.querySelector('.thap-ha-noi-disc.is-dragged');
          return { hidden: el.hidden, pointerEvents: getComputedStyle(el).pointerEvents, size: el.dataset.size,
            x: r.x + r.width / 2, y: r.y + r.height / 2, width: r.width, sourceWidth: source?.offsetWidth };
        });
        expect(ghost.hidden).toBe(false);
        expect(ghost.pointerEvents).toBe('none');
        expect(ghost.width).toBe(ghost.sourceWidth);
        expect(Math.abs(ghost.x - target.x)).toBeLessThan(1);
        expect(Math.abs(ghost.y - target.y)).toBeLessThan(1);
        expect(ghost.size).toBe(await page.locator('.is-dragged').getAttribute('data-size'));
      }
      await raw(page, touch, '#start');
      const mid = await point(page, peg(1));
      await pick(0, mid);
      await expect(page.locator(peg(1))).toHaveClass(/is-drop-target/);
      await send('touchEnd');
      await expect(page.locator('#drag-disc')).toBeHidden();
      expect((await measure(page)).towers).toEqual([[4,3,2],[1],[]]);
      await expect(page.locator('#moves')).toHaveText('1');
      await pick(0, mid);
      await send('touchEnd');
      await expect(page.locator('#round-status')).toContainText('Đĩa lớn không được đặt lên đĩa nhỏ');
      await expect(page.locator('#moves')).toHaveText('1');
      const board = (await measure(page)).board;
      await pick(0, {x: board.x + board.w / 2, y: board.y - 5});
      await send('touchEnd');
      await expect(page.locator('#drag-disc')).toBeHidden();
      const right = await point(page, peg(2));
      await pick(0, right);
      await send('touchCancel');
      await expect(page.locator('#drag-disc')).toBeHidden();
      expect((await measure(page)).towers).toEqual([[4,3,2],[1],[]]);
      assertFit(await measure(page), 'playing');
    } finally { await context.close(); }
  });
}

for (const [width,height] of [[640,360],[844,390]]) {
  test(`manual scroll, keyboard and real fullscreen solved exit at ${width}×${height}`, async ({browser,baseURL}) => {
    const {page,context,touch,errors} = await open(browser,baseURL,width,height,'dark');
    try {
      async function preScroll(selector, amount) {
        const y = await page.locator(selector).evaluate((el, amount) => {
          const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
          window.scrollBy({top: Math.min(amount, el.getBoundingClientRect().top - header - 4), behavior:'instant'});
          return scrollY;
        },amount);
        expect(y).toBeGreaterThan(0);
      }
      async function enter() {
        await raw(page,touch,'.game-fullscreen');
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','true');
        await page.clock.runFor(17);
      }
      async function exit() {
        await page.evaluate(async () => {
          const event = new Promise(r => document.addEventListener('fullscreenchange',r,{once:true}));
          await document.exitFullscreen();
          await event;
        });
        await page.clock.runFor(17);
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed','false');
      }
      await preScroll('#start',90);
      await raw(page,touch,'#start');
      assertFit(await measure(page),'playing',null,false);
      await expect(page.locator(peg(0))).toBeFocused();
      await page.keyboard.press('Space');
      await expect(page.locator(peg(0))).toHaveAttribute('aria-pressed','true');
      await page.keyboard.press('Tab');
      await expect(page.locator(peg(1))).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#moves')).toHaveText('1');
      await preScroll('.game-fullscreen',85);
      await enter();
      await exit();
      assertFit(await measure(page),'playing',null,false);
      await preScroll('.game-fullscreen',85);
      await enter();
      for (const [from,to] of solve(4).slice(1)) {
        await raw(page,touch,peg(from)); await raw(page,touch,peg(to));
      }
      assertFit(await measure(page),'won',null,false);
      await exit();
      assertFit(await measure(page),'won',null,false);
      await expect(page.locator('#start')).toBeFocused();
      expect((await measure(page)).towers).toEqual([[],[],[4,3,2,1]]);
      await raw(page,touch,'#start');
      assertFit(await measure(page),'playing',null,false);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}
