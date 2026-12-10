const { expect, test } = require('@playwright/test');

const path = '/games/dap-bong-bong.html';
const board = '#bubble-board';
const all = '.dap-bong-bong-bubble';
const toolbar = '.game-toolbar-library';
const key = 'tobirift:dap-bong-bong:best';
const sizes = [[390,844],[640,360],[1067,815]];

async function raw(page, locator, touch, sliver = false) {
  const point = await locator.evaluate((el, sliver) => {
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = sliver ? el.parentElement.getBoundingClientRect().bottom - 3 : rect.top + rect.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x,y)) };
  }, sliver);
  expect(point.hit).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function position(target) {
  return target.evaluate(el => {
    const r = el.getBoundingClientRect();
    const b = el.parentElement.getBoundingClientRect();
    const y = (r.top + r.bottom) / 2;
    return { overlap: Math.max(0, Math.min(r.bottom,b.bottom) - Math.max(r.top,b.top)),
      centerInside: y >= b.top && y < b.bottom, fromTop:y-b.top, fromBottom:b.bottom-y };
  });
}

for (const [width,height] of sizes) {
  const touch = width < 1000;
  test.describe(`Đập bong bóng visible targets at ${width}×${height}`, () => {
    test.use({ viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce' });

    async function open(page) {
      await page.addInitScript(key => {
        const samples = [.08,.1,.5, .25,.2,.5, .6,.3,.5];
        let index = 0;
        Math.random = () => samples[index++ % samples.length];
        localStorage.setItem(key,'10');
      }, key);
      await page.clock.install({time:0});
      await page.clock.pauseAt(1000);
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await raw(page,page.locator('#start'),touch);
      await expect(page.locator(board)).toBeFocused();
    }

    test('only bubbles whose center enters the board are keyboard targets; pointer slivers still pop', async ({ page }) => {
      await open(page);
      const gold = page.locator(`${all}[data-kind="gold"]`).first();
      const spike = page.locator(`${all}[data-kind="spiky"]`).first();
      const normal = page.locator(`${all}[data-kind="normal"]`).first();
      const startScroll = await page.evaluate(() => scrollY);
      await page.clock.runFor(16);
      expect(await position(gold)).toMatchObject({ overlap:0,centerInside:false });
      await page.keyboard.press('Tab');
      await expect(page.locator(toolbar)).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(startScroll);
      await expect(gold).toHaveAttribute('tabindex','-1');
      await expect(page.getByRole('button',{name:'Bong bóng vàng'})).toHaveCount(0);
      await gold.evaluate(el => el.click()); // Semantic click, not a pointer hit.
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#popped')).toHaveText('0');

      await page.clock.runFor(208);
      const entering = await position(gold);
      expect(entering.overlap).toBeGreaterThan(10);
      expect(entering.centerInside).toBe(false);
      await expect(gold).toHaveAttribute('tabindex','-1');
      await gold.evaluate(el => el.click());
      await expect(page.locator('#popped')).toHaveText('0');
      await expect(page.locator(toolbar)).toBeFocused();

      let elapsed = 224;
      while (elapsed < 384 && !(await position(gold)).centerInside) {
        await expect(gold).toHaveAttribute('tabindex','-1');
        await page.clock.runFor(8);
        elapsed += 8;
      }
      const entered = await position(gold);
      expect(entered.fromBottom).toBeGreaterThan(0);
      expect(entered.fromBottom).toBeLessThan(2);
      expect(entered.centerInside).toBe(true);
      expect(entered.overlap).toBeLessThan(50); // Center is eligible before the whole bubble enters.
      await expect(page.getByRole('button',{name:'Bong bóng vàng'})).toHaveCount(1);
      await expect(page.locator(toolbar)).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(gold).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#score')).toHaveText('20');
      await expect(page.locator('#popped')).toHaveText('1');
      await expect(page.locator(board)).toBeFocused();

      await page.clock.runFor(1088 - elapsed);
      const partialSpike = await position(spike);
      expect(partialSpike.overlap).toBeGreaterThan(10);
      expect(partialSpike.centerInside).toBe(false);
      await spike.evaluate(el => el.click());
      await expect(page.locator('#popped')).toHaveText('1');
      await raw(page,spike,touch,true);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#popped')).toHaveText('2');

      await page.clock.runFor(1060);
      expect((await position(normal)).centerInside).toBe(true);
      await page.locator(board).focus();
      await page.keyboard.press('Tab');
      await expect(normal).toBeFocused();
      await page.keyboard.press('Space');
      await expect(page.locator('#score')).toHaveText('20');
      await expect(page.locator('#popped')).toHaveText('3');
      await expect(page.locator(board)).toBeFocused();

      await page.clock.fastForward(58_000);
      await expect(page.locator('#time')).toHaveText('0 giây');
      await expect(page.locator('#game-summary')).toHaveText('20 điểm · Đã đập 3 bong bóng');
      expect(await page.evaluate(key => localStorage.getItem(key),key)).toBe('20');
      await expect(page.locator('#start')).toBeFocused();
      await raw(page,page.locator('#start'),touch);
      await expect(page.locator('#time')).toHaveText('60 giây');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('20');
    });

    test('a focused bubble leaves keyboard order before its clipped pixels disappear', async ({ page }) => {
      await open(page);
      await page.clock.runFor(650);
      const target = page.locator(all).first();
      await page.keyboard.press('Tab');
      await expect(target).toBeFocused();
      const scroll = await page.evaluate(() => scrollY);
      await page.clock.runFor(1800);
      for (let frame = 0; frame < 160 && (await position(target)).centerInside; frame++) {
        await expect(target).toBeFocused();
        await page.clock.runFor(16);
      }
      const outgoing = await position(target);
      expect(outgoing.centerInside).toBe(false);
      expect(outgoing.overlap).toBeGreaterThan(10);
      expect(outgoing.fromTop).toBeGreaterThan(-2);
      await expect(target).toHaveAttribute('tabindex','-1');
      await expect(page.locator(board)).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(scroll);
      await target.evaluate(el => el.click());
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#popped')).toHaveText('0');
      await page.keyboard.press('Tab');
      const focused = page.locator(all + ':focus');
      await expect(focused).toHaveCount(1);
      await expect(focused).not.toHaveAttribute('tabindex','-1');
      await expect(target).not.toBeFocused();
    });
  });
}
