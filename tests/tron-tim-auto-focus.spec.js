const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const game = '/games/tron-tim.html';
const choices = '#game-actions button';
const related = '.game-related a.game-card[href="/games/xep-bong.html"]';
const bestKey = 'tobirift:tron-tim:best';

async function open(page) {
  await page.clock.install({time:0});
  await page.clock.pauseAt(1000);
  await page.addInitScript(key => {
    localStorage.setItem(key,'60');
    window.authoredMovement = [];
    // Observe explicitly authored movement, not the browser's own focus navigation
    // or scroll anchoring when the final result changes the document height.
    for (const [object, method, action] of [
      [window,'scrollBy','window scrollBy'], [window,'scrollTo','window scrollTo'],
      [Element.prototype,'scrollBy','element scrollBy'], [Element.prototype,'scrollIntoView','scrollIntoView'],
      [HTMLElement.prototype,'focus','element focus'],
    ]) {
      const original = object[method];
      object[method] = function (...args) {
        authoredMovement.push({action, target:this.id || this.className || 'window'});
        return original.apply(this,args);
      };
    }
  },bestKey);
  await page.goto(game);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.evaluate(() => {
    let call = 0;
    Math.random = () => ++call % 2 ? .999 : call === 2 ? .55 : 0;
  });
}

async function raw(page,id,touch = false) {
  const point = await page.locator(id).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.left+r.width/2, y = r.top+r.height/2;
    return {x,y,hit:el.contains(document.elementFromPoint(x,y))};
  });
  expect(point.hit,id).toBe(true);
  if (touch) await page.touchscreen.tap(point.x,point.y);
  else await page.mouse.click(point.x,point.y);
}

async function tabTo(page, selector, key = 'Tab') {
  for (let i = 0; i < 32; i++) {
    if (await page.evaluate(selector => document.activeElement.matches(selector),selector)) return;
    await page.keyboard.press(key);
  }
  expect(await page.evaluate(selector => document.activeElement.matches(selector),selector),selector).toBe(true);
}

async function record(page, file, data) {
  const out = process.env.TOBI_TRON_AUTO_FOCUS_EVIDENCE;
  if (!out) return;
  await fs.mkdir(out,{recursive:true});
  await fs.writeFile(path.join(out,file+'.json'),JSON.stringify(data,null,2));
  await page.screenshot({path:path.join(out,file+'.png')});
}

async function park(page) {
  return page.evaluate(selector => {
    const card = document.querySelector(selector), box = card.getBoundingClientRect();
    const x = box.left+box.width/2, y=box.top+box.height/2;
    return {
      scrollY, top:box.top, bottom:box.bottom, height:box.height, width:box.width, href:card.getAttribute('href'),
      hit:card.contains(document.elementFromPoint(x,y)), focused:document.activeElement===card,
      calls:[...authoredMovement], title:card.querySelector('.game-card-title').textContent,
    };
  },related);
}

function sameParking(before, after, anchoredResult = false) {
  expect(before.focused && before.hit).toBe(true);
  expect(after.focused && after.hit).toBe(true);
  expect(after.href).toBe(before.href);
  expect(after.title).toBe('Xếp bóng');
  expect(after.calls).toEqual(before.calls);
  expect(after.height).toBe(before.height);
  expect(after.width).toBe(before.width);
  if (!anchoredResult) {
    expect(after.scrollY).toBe(before.scrollY);
    expect(after.top).toBeCloseTo(before.top,1);
    expect(after.bottom).toBeCloseTo(before.bottom,1);
  }
}

for (const [width,height] of [[320,700],[640,360],[1560,918]]) {
  test(`At ${width}×${height}, automatic rounds and final result leave a real related link focused and hittable`, async ({ browser }) => {
    const touch = width<1000;
    const page = await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,
      reducedMotion:'reduce',colorScheme:width===640?'dark':'light'});
    try {
      await open(page);
      await raw(page,'#start',touch);
      await expect(page.locator(choices).first()).toBeFocused();
      await tabTo(page,related);
      const before = await park(page);
      if (touch) expect(before.scrollY).toBeGreaterThan(0);
      await page.clock.runFor(14_999);
      await expect(page.locator('#time')).toHaveText('1 giây');
      await expect(page.locator('#round')).toHaveText('1/10');
      await page.clock.runFor(1);
      await expect(page.locator('#time')).toHaveText('0 giây');
      await expect(page.locator('#game-summary')).toHaveText('Hết giờ! Chỗ trốn là Dưới gầm bàn.');
      sameParking(before,await park(page));
      await page.clock.runFor(1399);
      await expect(page.locator('#round')).toHaveText('1/10');
      await page.clock.runFor(1);
      await expect(page.locator('#round')).toHaveText('2/10');
      await expect(page.locator('#time')).toHaveText('15 giây');
      await expect(page.locator('#score')).toHaveText('0');
      const afterRound = await park(page);
      sameParking(before,afterRound);
      await record(page,`outside-round-${width}`,{before,after:afterRound});

      await tabTo(page,choices,'Shift+Tab');
      await page.keyboard.press('6');
      await expect(page.locator('#score')).toHaveText('10');
      // Leave after a real answer but before the pending feedback callback. The earlier
      // answer must not grant the game lasting ownership over a later related link.
      await tabTo(page,related);
      const leaveAfterAnswer = await park(page);
      sameParking(leaveAfterAnswer, await park(page));
      await page.clock.runFor(1400);
      await expect(page.locator('#round')).toHaveText('3/10');
      await expect(page.locator('#time')).toHaveText('15 giây');
      sameParking(leaveAfterAnswer,await park(page));

      await tabTo(page,choices,'Shift+Tab');
      for (let r=3; r<=9; r++) {
        await expect(page.locator('#round')).toHaveText(`${r}/10`);
        await page.keyboard.press('6');
        await page.clock.runFor(1400);
      }
      await expect(page.locator('#round')).toHaveText('10/10');
      await expect(page.locator('#score')).toHaveText('80');

      // Arrive at a fresh external link in the tenth round, not a card left onscreen
      // from the opening case. Cover a correct last answer and a true last timeout.
      if (width === 640) {
        await page.keyboard.press('6');
        await expect(page.locator('#game-summary')).toHaveText('Đoán đúng! +10 điểm.');
      }
      await tabTo(page,related);
      const lastPark = await park(page);
      if (width !== 640) {
        await page.clock.runFor(14_999);
        await expect(page.locator('#time')).toHaveText('1 giây');
        await page.clock.runFor(1);
        await expect(page.locator('#time')).toHaveText('0 giây');
      }
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase','feedback');
      const beforeFinish = await park(page);
      sameParking(lastPark,beforeFinish);
      await page.clock.runFor(1399);
      sameParking(beforeFinish,await park(page));
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase','feedback');
      await page.clock.runFor(1);
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase','finished');
      const score = width === 640 ? '90' : '80';
      await expect(page.locator('#score')).toHaveText(score);
      await expect(page.locator('#round')).toHaveText('10/10');
      await expect(page.locator('#best')).toHaveText(score);
      await expect(page.locator('#game-summary')).toHaveText(`Tổng điểm ${score} · Đoán đúng ${Number(score)/10}/10 vòng.`);
      expect(await page.evaluate(key => localStorage.getItem(key),bestKey)).toBe(score);
      const finished = await park(page);
      // Native scroll anchoring may adjust document y at result since the game
      // changes height. On the short pages it should keep the same screen anchor.
      sameParking(beforeFinish,finished,true);
      if (touch) expect(Math.abs(finished.top-beforeFinish.top)).toBeLessThanOrEqual(1);
      await record(page,`outside-finished-${width}`,{lastPark,beforeFinish,finished});
    } finally { await page.close(); }
  });
}

test('A choice-owned result still exposes native Replay inside fullscreen', async ({ page }) => {
  await page.setViewportSize({width:640,height:360});
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  await raw(page,'#start');
  const fullscreen = page.locator('.game-fullscreen');
  await raw(page,'.game-fullscreen');
  await expect(fullscreen).toHaveAttribute('aria-pressed','true');
  await expect(fullscreen).toBeFocused();
  await tabTo(page,choices,'Shift+Tab');
  for (let r=1; r<=10; r++) {
    await expect(page.locator('#round')).toHaveText(`${r}/10`);
    await page.keyboard.press('6');
    await expect(page.locator('#score')).toHaveText(String(10*r));
    await page.clock.runFor(1400);
  }
  await expect(page.locator('#start')).toBeFocused();
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await expect(fullscreen).toHaveAttribute('aria-pressed','true');
  const finished = await page.evaluate(() => ({
    inGame:!!document.fullscreenElement?.matches('.tron-tim-game'),
    scrollY, movements:[...authoredMovement], best:document.querySelector('#best').value,
  }));
  expect(finished.inGame).toBe(true);
  expect(finished.best).toBe('100');
  expect(finished.movements.at(-1)).toEqual({action:'element focus',target:'start'});
  await record(page,'owned-fullscreen-result',finished);
  await raw(page,'#start');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#time')).toHaveText('15 giây');
  await expect(page.locator('#round')).toHaveText('1/10');
  await expect(page.locator('#best')).toHaveText('100');
  await expect(page.locator(choices).first()).toBeFocused();
  await expect(fullscreen).toHaveAttribute('aria-pressed','true');
});

test('Fullscreen tools do not own automatic round or result focus', async ({ page }) => {
  await page.setViewportSize({width:640,height:360});
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  await raw(page,'#start');
  const fullscreen = page.locator('.game-fullscreen');
  await raw(page,'.game-fullscreen');
  await expect(fullscreen).toHaveAttribute('aria-pressed','true');
  await expect(fullscreen).toBeFocused();
  const focusedTool = () => fullscreen.evaluate(el => {
    const box = el.getBoundingClientRect();
    return {
      focused:document.activeElement===el,
      hit:el.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)),
      windowY:scrollY, fullscreenY:document.fullscreenElement.scrollTop, calls:[...authoredMovement],
    };
  });
  const before = await focusedTool();
  expect(before.focused && before.hit).toBe(true);
  await page.clock.runFor(15_000);
  await expect(page.locator('#time')).toHaveText('0 giây');
  await page.clock.runFor(1400);
  await expect(page.locator('#round')).toHaveText('2/10');
  await expect(page.locator('#time')).toHaveText('15 giây');
  const next = await focusedTool();
  expect(next).toEqual(before);

  await page.clock.runFor(9*16_400);
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase','finished');
  await expect(page.locator('#round')).toHaveText('10/10');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#best')).toHaveText('60');
  await expect(fullscreen).toHaveAttribute('aria-pressed','true');
  const result = await focusedTool();
  expect(result.focused && result.hit).toBe(true);
  expect(result.calls).toEqual(before.calls);
  await record(page,'outside-fullscreen-tool',{before,next,result});
  await raw(page,'.game-fullscreen');
  await expect(fullscreen).toHaveAttribute('aria-pressed','false');
});
