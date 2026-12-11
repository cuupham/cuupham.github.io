const { test, expect } = require('@playwright/test');

async function visible(page, selector) {
  const box = await page.locator(selector).boundingBox();
  expect(box, selector).not.toBeNull();
  const header = await page.locator('.site-header').evaluate(el => el.getBoundingClientRect().bottom);
  const { width, height } = page.viewportSize();
  expect(box.y, selector).toBeGreaterThanOrEqual(header - 1);
  expect(box.y + box.height, selector).toBeLessThanOrEqual(height + 1);
  expect(box.x, selector).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, selector).toBeLessThanOrEqual(width + 1);
  return box;
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']]) {
  test.describe(`${width}×${height}`, () => {
    const hasTouch = width < 900;
    test.use({ viewport: { width, height }, colorScheme, hasTouch });
    test('start, catch by raw edges and keys, see the feedback, level up and replay', async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        const draws = [.01, .04, .2, .94, .75, .55];
        let i = 0;
        window.bombRest = false;
        Math.random = () => i < draws.length ? draws[i++] : (++i % 2 ? (window.bombRest ? .2 : .75) : (window.bombRest ? .55 : .75));
      });
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(500);
      await page.goto('/games/bat-bong.html');
      await page.evaluate(() => document.fonts.ready);
      // Measure stable geometry after the reveal translation, not an interpolated frame.
      await expect(page.locator('main')).toHaveCSS('transform', 'none');
      const board = page.locator('#board');
      await expect(board).toHaveAttribute('width', '480');
      await expect(board).toHaveAttribute('height', '360');
      const field = await visible(page, '#board');
      expect(Math.abs(field.x + field.width / 2 - width / 2)).toBeLessThan(1);
      expect(field.height / field.width).toBeCloseTo(.75, 2);
      await visible(page, '.bat-bong-hud');
      await visible(page, '#catch-hint');
      const start = async () => {
        const box = await visible(page, '#start');
        expect(box.height).toBeGreaterThanOrEqual(44);
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        expect(await page.evaluate(([x,y]) => document.elementFromPoint(x,y)?.closest('#start') !== null, [x,y])).toBe(true);
        if (hasTouch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      };
      const cdp = hasTouch ? await page.context().newCDPSession(page) : null;
      const drag = async target => {
        const y = field.y + field.height * .82;
        const x0 = field.x + field.width * .5, x1 = field.x + field.width * target;
        for (const x of [x0, x1]) {
          expect(await page.evaluate(([x,y]) => document.elementFromPoint(x,y)?.id, [x,y])).toBe('board');
        }
        if (cdp) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
          for (let i = 1; i <= 5; i++) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 5, y }] });
          }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else {
          await page.mouse.move(x0,y);
          await page.mouse.down();
          await page.mouse.move(x1,y,{ steps: 5 });
          await page.mouse.up();
        }
      };
      await start();
      await expect(page.locator('#game-overlay')).toBeHidden();
      await expect(page.locator('#catch-feedback')).toHaveText('Đang chơi.');
      await visible(page, '#catch-feedback');
      await page.clock.runFor(2100);
      await drag(.04);
      await page.clock.runFor(350);
      await expect(page.locator('#score')).toHaveText('5');
      await expect(page.locator('#catch-feedback')).toHaveText('Bóng vàng +5');
      await drag(.96);
      await page.clock.runFor(950);
      await expect(page.locator('#lives')).toHaveText('2');
      await expect(page.locator('#catch-feedback')).toHaveText('Trúng bom −1');
      await page.keyboard.down('ArrowLeft');
      await page.clock.runFor(480);
      await page.keyboard.up('ArrowLeft');
      await page.clock.runFor(520);
      await expect(page.locator('#score')).toHaveText('6');
      await expect(page.locator('#catch-feedback')).toHaveText('Bóng xanh +1');
      await page.clock.runFor(8000);
      await expect(page.locator('#level')).toHaveText('2');
      await expect(page.getByRole('timer')).toHaveCount(0); // Endless, no round countdown.
      await page.evaluate(() => { window.bombRest = true; });
      await page.clock.runFor(6000);
      await expect(page.locator('#lives')).toHaveText('0');
      await expect(page.locator('#start')).toHaveText('Chơi lại');
      await expect(page.locator('#best-score')).toHaveText('6');
      await start();
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#lives')).toHaveText('3');
      await expect(page.locator('#level')).toHaveText('1');
      await expect(page.locator('#best-score')).toHaveText('6');
      expect(await page.evaluate(() => scrollY)).toBe(0);
      expect(errors).toEqual([]);
      await cdp?.detach();
    });
  });
}
