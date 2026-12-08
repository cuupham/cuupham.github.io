const { test, expect } = require('@playwright/test');

async function visible(page, selector) {
  const box = await page.locator(selector).boundingBox();
  expect(box, selector).not.toBeNull();
  const sticky = await page.locator('.site-header').evaluate(el => el.getBoundingClientRect().bottom);
  const { width, height } = page.viewportSize();
  expect(box.y, selector).toBeGreaterThanOrEqual(sticky - 1);
  expect(box.y + box.height, selector).toBeLessThanOrEqual(height + 1);
  expect(box.x, selector).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, selector).toBeLessThanOrEqual(width + 1);
  return box;
}

for (const [width,height,colorScheme] of [[320,700,'dark'],[390,844,'light'],[640,360,'dark'],[844,390,'light'],[1560,918,'dark']]) {
  test.describe(`${width}×${height}`, () => {
    const hasTouch = width < 900;
    test.use({ viewport:{width,height}, hasTouch, colorScheme, reducedMotion: 'reduce' });

    test('all holes, a bottom gold hit, active clock, expiry and replay are in view', async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        const draws=[0,.95,.01,0,0,.05,.9,0,0,.45,.7,0];
        let i=0;
        Math.random=()=>draws[i++]??.65;
      });
      await page.clock.install({ time:0 }); await page.clock.pauseAt(500);
      await page.goto('/games/dap-chuot.html');
      await page.evaluate(() => document.fonts.ready);
      const timer = page.getByRole('timer', {name:'Còn lại'});
      const score = page.locator('#score');
      const feedback = page.locator('#mole-feedback');
      const holes = page.locator('#board button');
      const raw = async selector => {
        const b = await visible(page,selector);
        const x=b.x+b.width/2, y=b.y+b.height/2;
        expect(await page.locator(selector).evaluate((e,[x,y])=>e.contains(document.elementFromPoint(x,y)),[x,y])).toBe(true);
        if (hasTouch) await page.touchscreen.tap(x,y);
        else await page.mouse.click(x,y);
      };
      const field=await visible(page,'#board');
      expect(field.width).toBeCloseTo(field.height,1);
      expect(Math.abs(field.x+field.width/2-width/2)).toBeLessThan(1);
      for (const s of ['.dap-chuot-hud','.game-toolbar','#mole-feedback','#mole-hint']) await visible(page,s);
      await raw('#start');
      await expect(timer).toHaveText('30 giây');
      await expect(page.locator('#game-overlay')).toBeHidden();
      await expect(holes).toHaveCount(9);
      const first=await holes.first().boundingBox();
      for (let i=1;i<=9;i++) {
        const tile=await visible(page,`#board button:nth-child(${i})`);
        expect(tile.width).toBeCloseTo(first.width,1);
        expect(tile.height).toBeCloseTo(first.height,1);
        expect(tile.width).toBeGreaterThanOrEqual(44);
        expect(tile.height).toBeGreaterThanOrEqual(44);
      }
      await page.clock.runFor(240);
      await expect(page.locator('#board [data-mole]')).toHaveCount(0);
      await page.clock.runFor(60);
      const gold='#board button:nth-child(9)[data-mole="gold"]';
      await expect(page.locator(gold)).toBeVisible();
      await visible(page,`${gold} .dap-chuot-mole`);
      await page.keyboard.press('8');
      await expect(score).toHaveText('0');
      await raw(gold);
      await expect(score).toHaveText('3');
      await expect(feedback).toHaveText('Chuột vàng +3');
      await visible(page,'#mole-feedback');
      await page.keyboard.press('9'); // Already gone.
      await expect(score).toHaveText('3');
      await page.clock.runFor(300);
      await expect(holes.first()).toHaveAttribute('data-mole','normal');
      await page.keyboard.press('1');
      await expect(score).toHaveText('4');
      await expect(feedback).toHaveText('Đập trúng +1');
      await page.clock.runFor(480);
      await expect(timer).toHaveText('29 giây');
      const remaining=await page.locator('#board [data-mole] .dap-chuot-hole-number').textContent();
      await page.clock.runFor(1000);
      await page.keyboard.press(remaining);
      await expect(score).toHaveText('4');
      await page.clock.runFor(27_919);
      await expect(timer).toHaveText('1 giây');
      await expect(page.locator('#game-overlay')).toBeHidden();
      await page.clock.runFor(21);
      await expect(timer).toHaveText('0 giây');
      await expect(page.locator('#game-status')).toContainText('Hết giờ');
      await expect(page.locator('#start')).toHaveText('Chơi lại');
      await expect(page.locator('#best-score')).toHaveText('4');
      await visible(page,'#start');
      await raw('#start');
      await expect(timer).toHaveText('30 giây');
      await expect(score).toHaveText('0');
      await expect(page.locator('#best-score')).toHaveText('4');
      expect(await page.evaluate(()=>scrollY)).toBe(0);
      expect(errors).toEqual([]);
    });
  });
}

for (const [width,height] of [[640,360],[844,390]]) {
  test.describe(`Đập chuột ${width}×${height} native fullscreen exit`, () => {
    test.use({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
    test('restores the board and HUD while keeping focus on the physically tapped last hole', async ({page}) => {
      await page.goto('/games/dap-chuot.html');
      await page.evaluate(()=>scrollTo({top:42,behavior:'instant'}));
      const tap = async button => {
        const b=await button.boundingBox();
        const x=b.x+b.width/2,y=b.y+b.height/2;
        expect(await button.evaluate((e,[x,y])=>e.contains(document.elementFromPoint(x,y)),[x,y])).toBe(true);
        await page.touchscreen.tap(x,y);
      };
      await tap(page.locator('#start'));
      const fullscreen=page.getByRole('button',{name:'Toàn màn hình'});
      await tap(fullscreen);
      await expect(fullscreen).toHaveAttribute('aria-pressed','true');
      const last=page.locator('#board button').last();
      await tap(last);
      await expect(last).toBeFocused();
      await page.evaluate(()=>document.exitFullscreen());
      await expect(fullscreen).toHaveAttribute('aria-pressed','false');
      await expect(last).toBeFocused();
      await expect.poll(async()=>page.locator('#board').evaluate(e=>{
        const b=e.getBoundingClientRect();
        return b.top>=document.querySelector('.site-header').getBoundingClientRect().bottom-1 && b.bottom<=innerHeight+1;
      })).toBe(true);
      await visible(page,'.dap-chuot-hud');
      await visible(page,'#mole-feedback');
      await visible(page,'#time-left');
      await expect(page.locator('#game-overlay')).toBeHidden();
    });
  });
}
