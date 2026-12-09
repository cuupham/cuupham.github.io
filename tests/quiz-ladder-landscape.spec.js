const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const game = '/games/do-vui.html';
const start = '#restart';
const board = '.do-vui-play';
const question = '#question';
const confirm = '#confirm-answer';
const next = '#next-question';
const rule = '.game-meta .game-guide-link';
const category = '.game-meta .game-category-link';
const tools = ['#quiz-ladder summary', '.game-toolbar-library', '.game-fullscreen'];
const stats = ['#score', '#safe-score', '#best'];
const options = [1,2,3,4].map(n => `[data-answer="${n}"]`);
const aids = ['fifty','poll','hint'].map(id => `[data-aid="${id}"]`);
const bestKey = 'tobirift:do-vui:ladder:best';

async function open(page, saved, query = '') {
  await page.addInitScript(({ bestKey, saved }) => {
    let seed = 23;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    if (saved !== undefined) localStorage.setItem(bestKey, saved);
  }, { bestKey, saved });
  await page.goto(game + query);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('#ladder-list [data-step]')).toHaveCount(15);
}

async function snapshot(page, selectors) {
  return page.evaluate(selectors => {
    const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
    const metrics = Object.fromEntries(selectors.map(id => {
      const el = document.querySelector(id);
      const r = el.getBoundingClientRect();
      const x = r.x+r.width/2, y = r.y+r.height/2;
      const hits = [[x,y],[r.left+2,y],[r.right-2,y],[x,r.top+2],[x,r.bottom-2]]
        .map(([x,y]) => el.contains(document.elementFromPoint(x,y)));
      return [id,{ ...r.toJSON(), hits, text:el.textContent.trim() }];
    }));
    return { y:scrollY, header, width:innerWidth, height:innerHeight,
      scrollWidth:document.documentElement.scrollWidth, focus:document.activeElement.id,
      metrics };
  }, selectors);
}

function fold(s, selectors, interactive = []) {
  expect(s.scrollWidth).toBe(s.width);
  for (const id of selectors) {
    const r = s.metrics[id];
    expect(r.top, id).toBeGreaterThanOrEqual(s.header);
    expect(r.bottom, id).toBeLessThanOrEqual(s.height + .05);
    expect(r.left, id).toBeGreaterThanOrEqual(0);
    expect(r.right, id).toBeLessThanOrEqual(s.width);
    if (interactive.includes(id)) {
      expect(r.width, id).toBeGreaterThanOrEqual(44);
      expect(r.height, id).toBeGreaterThanOrEqual(44);
      expect(r.hits, id).toEqual([true,true,true,true,true]);
    }
  }
}

function grid(s) {
  fold(s, [question,...options,confirm], [...options,confirm]);
  const [a,b,c,d] = options.map(id => s.metrics[id]);
  expect(a.y).toBe(b.y); expect(c.y).toBe(d.y); expect(a.y).toBeLessThan(c.y);
  expect(a.x).toBe(c.x); expect(b.x).toBe(d.x); expect(a.x).toBeLessThan(b.x);
  for (const r of [b,c,d]) {
    expect(r.width).toBeCloseTo(a.width,1);
    expect(r.height).toBeCloseTo(a.height,1);
  }
}

async function rawTap(page,id) {
  const pos = await page.locator(id).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x+r.width/2, y = r.y+r.height/2;
    return {x,y,hit:el.contains(document.elementFromPoint(x,y))};
  });
  expect(pos.hit,id).toBe(true);
  await page.touchscreen.tap(pos.x,pos.y);
}

async function capture(page, name, state) {
  const dir = process.env.TOBI_QUIZ_LANDSCAPE_EVIDENCE;
  if (!dir) return;
  await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,name+'.json'),JSON.stringify(state,null,2));
  await page.screenshot({path:path.join(dir,name+'.png')});
}

async function correct(page) {
  return page.evaluate(async () => {
    const bank = (await import('/src/features/quiz-ladder/questions.js')).QUESTIONS;
    const current = bank.find(row => row.prompt === document.querySelector('#question').textContent);
    return [...document.querySelectorAll('[data-answer]')]
      .find(el => el.lastElementChild.textContent === current.answers[0]).dataset.answer;
  });
}

for (const [width,height] of [[640,360],[844,390]]) {
  for (const colorScheme of ['light','dark']) {
    test(`Fresh Đố vui at ${width}×${height} ${colorScheme} exposes Start, Rules, stats and the centered 2×2 deck without scrolling`, async ({ browser }) => {
      const page = await browser.newPage({ viewport:{width,height}, isMobile:true,
        hasTouch:true, reducedMotion:'reduce', colorScheme });
      try {
        await open(page,250_000);
        await expect(page.locator('html')).toHaveAttribute('data-theme',colorScheme);
        const links = [rule,category,...tools];
        const ready = await snapshot(page,[start,board,...stats,...links]);
        expect(ready.y).toBe(0);
        fold(ready,[board,start,...stats,...links],[start,...links]);
        const b = ready.metrics[board];
        expect(b.width).toBeGreaterThanOrEqual(320);
        expect(b.left + b.width/2).toBeCloseTo(width/2,1);
        expect(ready.metrics['#best'].text).toBe('250.000');
        const recordDimensions = await page.locator('#best').evaluate(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return { height:range.getBoundingClientRect().height, line:parseFloat(getComputedStyle(el).lineHeight) };
        });
        expect(recordDimensions.height).toBeLessThanOrEqual(recordDimensions.line + 1);
        await capture(page,`ready-${width}-${colorScheme}`,ready);

        await rawTap(page,rule);
        await expect(page).toHaveURL(/#game-guide$/);
        await expect(page.locator('#game-guide')).toContainText('Mỗi trợ giúp dùng một lần');
        await expect(page.locator('#game-guide-heading')).toBeInViewport({ratio:1});
        const guide = await snapshot(page,['#game-guide-heading','#game-hint']);
        expect(guide.metrics['#game-guide-heading'].top).toBeGreaterThanOrEqual(guide.header);
        await capture(page,`guide-${width}-${colorScheme}`,guide);
        await page.goBack();
        await expect(page).not.toHaveURL(/#game-guide$/);
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);

        await rawTap(page,start);
        await expect(page.locator(question)).toBeFocused();
        const active = await snapshot(page,[board,question,...options,confirm,...aids,...stats]);
        expect(active.y).toBe(0);
        expect(active.metrics[board].left).toBe(b.left);
        expect(active.metrics[board].top).toBe(b.top);
        expect(active.metrics[board].width).toBe(b.width);
        fold(active,[board,...aids,...stats],aids);
        grid(active);
        await capture(page,`active-${width}-${colorScheme}`,active);
        await rawTap(page,options[Number(await correct(page))-1]);
        await rawTap(page,confirm);
        await expect(page.locator('#score')).toHaveText('100');
        await expect(page.locator(next)).toBeFocused();
        await rawTap(page,next);
        await expect(page.locator('#question-count')).toHaveText('2/15');
        await expect(page.locator('#best')).toHaveText('250.000');
      } finally { await page.close(); }
    });
  }

  test(`A real 15-question win at ${width}×${height} fits the longest prompt and keeps the replay record`, async ({ browser }) => {
    const page = await browser.newPage({ viewport:{width,height}, isMobile:true, hasTouch:true, reducedMotion:'reduce' });
    try {
      await open(page,100);
      await rawTap(page,start);
      for (let rung = 1; rung <= 15; rung++) {
        await expect(page.locator('#question-count')).toHaveText(`${rung}/15`);
        const current = await snapshot(page,[board,question,...options,confirm,...aids,...stats]);
        if (rung === 11) {
          expect(current.metrics[question].text.length).toBeGreaterThanOrEqual(125);
          grid(current);
          await capture(page,`longest-${width}`,current);
        }
        await rawTap(page,options[Number(await correct(page))-1]);
        await rawTap(page,confirm);
        await expect(page.locator('#answer-result')).toContainText('Chính xác!');
        const review = await snapshot(page,[next,'#answer-result','#explanation']);
        expect(review.metrics[next].hits[0],`Next button on rung ${rung}`).toBe(true);
        if (rung === 11) await capture(page,`feedback-${width}`,review);
        await rawTap(page,next);
      }
      await expect(page.locator('#game-status')).toContainText('Chinh phục');
      await expect(page.locator('#score')).toHaveText('35.000');
      await expect(page.locator('#best')).toHaveText('35.000');
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('35000');
      const finished = await snapshot(page,[start,board,...stats]);
      fold(finished,[start,...stats],[start]);
      await capture(page,`won-${width}`,finished);
      await rawTap(page,start);
      await expect(page.locator(question)).toBeFocused();
      await expect(page.locator('#question-count')).toHaveText('1/15');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('35.000');
      grid(await snapshot(page,[question,...options,confirm]));
    } finally { await page.close(); }
  });
}

test('Landscape keyboard reaches category, rules, Start and the original first answer in source order', async ({ page }) => {
  await page.setViewportSize({width:640,height:360});
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  for(let i=0;i<18 && !await page.locator(category).evaluate(el=>el===document.activeElement);i++) await page.keyboard.press('Tab');
  await expect(page.locator(category)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator(rule)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator(start)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator(question)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator(options[0])).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('Enlarged text keeps the deliberate stacked fallback and keyboard refit', async ({ browser }) => {
  const page = await browser.newPage({ viewport:{width:640,height:360}, isMobile:true,
    hasTouch:true, reducedMotion:'reduce', colorScheme:'dark' });
  try {
    const client = await page.context().newCDPSession(page);
    await client.send('Page.setFontSizes',{fontSizes:{standard:32}});
    await open(page);
    const back = await snapshot(page,['.game-breadcrumb','#game-title','.game-stage-stats',board,start]);
    expect(back.metrics['.game-breadcrumb'].height).toBeGreaterThan(0);
    expect(back.metrics['.game-stage-stats'].bottom).toBeLessThan(back.metrics[board].top);
    await page.locator(start).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(question)).toBeFocused();
    const active = await snapshot(page,[question,options[0],confirm]);
    expect(active.metrics[question].top).toBeGreaterThanOrEqual(active.header);
    expect(active.metrics[question].hits[0]).toBe(true);
    expect(active.metrics[options[0]].hits[0]).toBe(true);
    await capture(page,'fallback-640-font32',active);
  } finally { await page.close(); }
});

for (const [width,height] of [[608,336],[640,360],[844,390]]) {
  test(`The open ladder at ${width}×${height} scrolls under its heading without moving or covering the game`, async ({ browser }) => {
    const page = await browser.newPage({ viewport:{width,height}, isMobile:true,
      hasTouch:true, reducedMotion:'reduce' });
    try {
      await open(page);
      if (width === 608) {
        // Simulate a classic 15px scrollbar on mobile Chromium, whose native bars overlay content.
        await page.addStyleTag({ content: '#quiz-ladder[open] { padding-inline-end: 15px; }' });
      }
      await rawTap(page,start);
      const summary = tools[0];
      const geometry = [board,question,...options,confirm,...stats,...tools];
      const bounds = s => Object.fromEntries(geometry.filter(id => id !== summary).map(id => {
        const { x,y,width,height } = s.metrics[id];
        return [id,{ x,y,width,height }];
      }));
      const closed = await snapshot(page,geometry);
      await rawTap(page,summary);
      const ladder = page.locator('#quiz-ladder');
      await expect(ladder).toHaveAttribute('open','');
      await expect(page.locator(summary)).toBeFocused();
      await expect(page.locator(summary)).toHaveAccessibleName(/Thang điểm.*Câu 1/);
      const opened = await snapshot(page,geometry);
      expect(bounds(opened)).toEqual(bounds(closed));
      expect(opened.metrics[summary].left).toBe(closed.metrics[summary].left);
      expect(opened.metrics[summary].top).toBe(closed.metrics[summary].top);
      grid(opened);
      fold(opened,[...stats,...tools],tools);
      expect(opened.y).toBe(0);

      const ladderViewport = () => ladder.evaluate(el => {
        const list = el.querySelector('ol');
        return { top:el.scrollTop, end:el.scrollHeight-el.clientHeight,
          width:el.clientWidth, scrollWidth:el.scrollWidth, contentWidth:list.clientWidth, contentScrollWidth:list.scrollWidth };
      });
      const line = step => page.locator(`#ladder-list [data-step="${step}"]`).evaluate(el => {
        const textBox = span => {
          const range = document.createRange();
          range.selectNodeContents(span);
          const box = range.getBoundingClientRect();
          const center = document.elementFromPoint(box.x+box.width/2, box.y+box.height/2);
          return { ...box.toJSON(), text:span.textContent, hit:span.contains(center), lines:range.getClientRects().length };
        };
        return [...el.children].map(textBox);
      });
      const view = await ladderViewport();
      expect(view.scrollWidth).toBe(view.width);
      expect(view.contentScrollWidth).toBe(view.contentWidth);
      if (width === 608) expect(view.width - view.contentWidth).toBe(15);
      expect(view.end).toBeGreaterThan(100);
      const [startStep, topPrize] = await line(15);
      expect(startStep.text).toBe('15');
      expect(topPrize.text).toBe('35.000');
      expect(startStep.hit && topPrize.hit).toBe(true);
      expect(topPrize.lines).toBe(1);
      expect(startStep.right).toBeLessThanOrEqual(topPrize.left);

      await page.keyboard.press('End');
      await expect.poll(async () => (await ladderViewport()).top).toBeGreaterThanOrEqual(view.end - 1);
      expect(await page.evaluate(()=>scrollY)).toBe(0);
      const [firstStep, firstPrize] = await line(1);
      expect(firstStep.text).toBe('1');
      expect(firstPrize.text).toBe('100');
      expect(firstStep.hit && firstPrize.hit).toBe(true);
      await expect(page.locator(summary)).toBeFocused();

      const rail = await ladder.boundingBox();
      const [,,labelBefore] = await line(10);
      const scroll = Math.round(labelBefore.y - (rail.y + rail.height - 23));
      await page.mouse.move(rail.x+rail.width/2,rail.y+rail.height-8);
      await page.mouse.wheel(0,scroll);
      await expect.poll(async () => (await line(10)).every(span => span.hit)).toBe(true);
      const [safeStep,safePrize,safeLabel] = await line(10);
      expect(safeStep.text).toBe('10');
      expect(safePrize.text).toBe('5.000');
      expect(safeLabel.text).toBe('An toàn');
      expect(safeStep.hit && safePrize.hit && safeLabel.hit).toBe(true);
      expect(safeLabel.top).toBeGreaterThanOrEqual(safePrize.bottom - 1);
      expect(safeLabel.lines).toBe(1);
      expect(await page.evaluate(()=>scrollY)).toBe(0);
      await capture(page,`ladder-open-${width}`,{ opened,view,safeStep,safePrize,safeLabel });
      await page.keyboard.press('Enter');
      await expect(ladder).not.toHaveAttribute('open','');
      await page.keyboard.press('Tab');
      await expect(page.locator(tools[1])).toBeFocused();
      expect(bounds(await snapshot(page,geometry))).toEqual(bounds(closed));
      await rawTap(page,options[Number(await correct(page))-1]);
      await rawTap(page,confirm);
      await expect(page.locator('#score')).toHaveText('100');
    } finally { await page.close(); }
  });
}
