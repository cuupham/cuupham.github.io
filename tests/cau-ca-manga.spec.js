const { test, expect } = require('@playwright/test');

const route = '/games/cau-ca.html';
const art = /\/assets\/images\/games\/cau-ca\/pond\.svg(?:\?.*)?$/;

async function tap(page, selector, dx = .5, dy = .5) {
  const hit = await page.locator(selector).evaluate((element, [dx, dy]) => {
    const box = element.getBoundingClientRect();
    const x = box.left + box.width * dx, y = box.top + box.height * dy;
    return { x, y, hit: element.contains(document.elementFromPoint(x, y)) };
  }, [dx, dy]);
  expect(hit.hit, selector).toBe(true);
  await page.touchscreen.tap(hit.x, hit.y);
}

for (const motion of ['no-preference', 'reduce']) {
  test.describe(`Câu cá instant manga response ${motion}`, () => {
    test.use({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, reducedMotion: motion });

    test('the real bite at the start and end of ten turns is readable even with no pond art', async ({ page }) => {
      let release;
      const held = new Promise(resolve => { release = resolve; });
      const seen = page.waitForRequest(art);
      await page.route(art, async request => {
        await held;
        await request.abort('failed');
      });
      try {
        await page.clock.install({ time: 0 });
        await page.clock.pauseAt(1_000);
        // Common fish, with the earlier of the original two crossings.
        await page.addInitScript(() => { Math.random = () => 0; });
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await seen;
        await expect(page.locator('#start')).toBeEnabled();
        await tap(page, '#start');
        await expect(page.locator('#cast')).toBeFocused();
        const pond = page.locator('#pond'), status = page.locator('#round-status');
        const float = page.locator('.cau-ca-float');
        await expect(page.locator('.cau-ca-scene')).toHaveCSS('pointer-events', 'none');
        const waiting = await float.boundingBox();
        await page.clock.runFor(3449);
        await expect(pond).toHaveAttribute('data-phase', 'swimming');
        await expect(status).not.toHaveText('Cá cắn câu!');
        await page.clock.runFor(1);
        await expect(status).toHaveText('Cá cắn câu!');
        await expect(pond).toHaveAttribute('data-phase', 'bite');
        const sinking = await float.boundingBox();
        expect(sinking.y).toBeGreaterThan(waiting.y + 15);
        await expect(float).toHaveCSS('rotate', '-24deg');
        await expect(status).toHaveCSS('background-color', 'rgb(255, 219, 145)');
        await page.clock.runFor(949);
        await expect(pond).toHaveAttribute('data-phase', 'bite');
        await tap(page, '#pond', .5, .52);
        await expect(status).toHaveText('Cá thường! +10 điểm');
        await expect(page.locator('#turns-left')).toHaveText('9');

        for (let turn = 1; turn < 9; turn++) {
          await page.clock.runFor(850);
          await tap(page, '#cast'); // Early attempts still spend exactly one turn.
        }
        await expect(page.locator('#turns-left')).toHaveText('1');
        await page.clock.runFor(850 + 1830 + 589);
        await expect(pond).toHaveAttribute('data-phase', 'bite');
        await page.clock.runFor(1);
        await expect(pond).toHaveAttribute('data-phase', 'finished');
        await expect(page.locator('#turns-left')).toHaveText('0');
        await expect(page.locator('#score')).toHaveText('10');
        await expect(page.locator('#best-score')).toHaveText('10');
        await expect(page.locator('#game-summary > .sr-only')).toHaveText('10 điểm · Kỷ lục 10 điểm.');
        const visibleTally = await page.locator('#game-summary').evaluate(el =>
          [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join(''));
        expect(visibleTally).toBe('Cá thường 1 · Cá vàng 0 · Cá hiếm 0.');
        await expect(page.locator('#start')).toHaveAccessibleDescription(/10 điểm · Kỷ lục 10 điểm/);
        await expect(page.locator('.game-end-record')).toBeHidden();
        await expect(status).toBeHidden();
        await expect(page.locator('#cast')).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
        await tap(page, '#start');
        await expect(page.locator('#cast')).toBeFocused();
        await expect(page.locator('#turns-left')).toHaveText('10');
        await expect(page.locator('#best-score')).toHaveText('10');
        expect(await page.evaluate(() => scrollY)).toBe(0);
      } finally {
        release();
      }
    });
  });
}

test.describe('Câu cá native guide style', () => {
  test.use({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true });

  test('keeps touch activation, keyboard focus and the existing guide anchor', async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('#start')).toBeEnabled();
    const link = page.locator('.game-guide-link');
    await expect(link).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
    await expect(page.locator('.cau-ca-guide-fallback')).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
    await page.keyboard.press('Tab');
    await link.focus();
    await expect(link).toHaveCSS('outline-width', '2px');
    await expect(link).toHaveCSS('outline-style', 'solid');
    await tap(page, '#start');
    await tap(page, '.game-guide-link');
    await expect(page).toHaveURL(/#game-guide$/);
    await expect(page.locator('#game-guide')).toBeFocused();
  });
});
