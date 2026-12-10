const { test, expect } = require('@playwright/test');

const path = '/games/nhay-day.html';
const record = 'tobirift:nhay-day:best';

async function rawStart(page, selector, touch) {
  const point = await page.locator(selector).evaluate(button => {
    const { left, top, width, height } = button.getBoundingClientRect();
    const x = left + width / 2, y = top + height / 2;
    return { x, y, hit: button.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.hit).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

for (const [width, height, touch] of [[1067, 815, false], [390, 844, true]]) {
  test.describe(`Nhảy dây keyboard shortcuts ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch });

    test('modified Space stays native without jumping, even if the modifier is released first', async ({ page }) => {
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(() => {
        window.ropeInput = [];
        for (const type of ['keydown', 'keyup', 'click']) {
          window.addEventListener(type, event => {
            if (event.target.id !== 'jump' || (type !== 'click' && event.code !== 'Space')) return;
            window.ropeInput.push({
              type, trusted: event.isTrusted, prevented: event.defaultPrevented, detail: event.detail,
              modified: event.ctrlKey || event.altKey || event.metaKey,
            });
          });
        }
      });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await rawStart(page, '#start', touch);
      await expect(page.locator('#jump')).toBeFocused();

      const score = page.locator('#score'), trips = page.locator('#trips'), jumps = page.locator('#jumps');
      for (const modifier of ['Control', 'Alt', 'Meta']) {
        for (const releaseModifierFirst of [false, true]) {
          await page.keyboard.down(modifier);
          await page.keyboard.down('Space');
          if (releaseModifierFirst) {
            await page.keyboard.up(modifier);
            await page.keyboard.up('Space');
          } else {
            await page.keyboard.up('Space');
            await page.keyboard.up(modifier);
          }
          await page.clock.runFor(20);
          const trace = await page.evaluate(() => window.ropeInput.splice(0));
          expect(trace.filter(({ type }) => type !== 'click')).toEqual([
            { type: 'keydown', trusted: true, prevented: false, detail: 0, modified: true },
            { type: 'keyup', trusted: true, prevented: false, detail: 0, modified: !releaseModifierFirst },
          ]);
          // Chromium can still issue a trusted click even when both key events
          // are left alone. Releasing the modifier first loses its click flag.
          expect(trace.find(({ type }) => type === 'click')).toEqual({
            type: 'click', trusted: true, prevented: false, detail: 0, modified: !releaseModifierFirst,
          });
          await expect(trips).toHaveText('0');
          await expect(jumps).toHaveText('0');
          await expect(score).toHaveText('0');
          await expect(page.locator('#board')).toHaveAttribute('data-phase', 'playing');
          await expect(page.locator('#jump')).toBeFocused();
        }
      }

      // Auto-repeat from the same held Space must not turn the shortcut into
      // a bare jump when the modifier is released mid-press.
      await page.keyboard.down('Control');
      await page.keyboard.down('Space');
      await page.keyboard.up('Control');
      await page.keyboard.down('Space');
      await page.keyboard.up('Space');
      const heldTrace = await page.evaluate(() => window.ropeInput.splice(0));
      expect(heldTrace.filter(({ type }) => type === 'keydown')).toEqual([
        { type: 'keydown', trusted: true, prevented: false, detail: 0, modified: true },
        { type: 'keydown', trusted: true, prevented: false, detail: 0, modified: false },
      ]);
      await expect(trips).toHaveText('0');
      await expect(score).toHaveText('0');

      await page.clock.runFor(1040); // 1160ms elapsed: the original first jump window.
      await page.keyboard.press('Space');
      await page.clock.runFor(160);
      await expect(score).toHaveText('10');
      await expect(jumps).toHaveText('1');
      await expect(trips).toHaveText('0');
      let trace = await page.evaluate(() => window.ropeInput.splice(0));
      expect(trace.find(({ type }) => type === 'keydown')).toMatchObject({ trusted: true, prevented: true, modified: false });
      expect(trace.filter(({ type }) => type === 'click')).toEqual([]);

      await page.clock.runFor(1440); // 2760ms: preserve the existing Shift+Space jump.
      await page.keyboard.press('Shift+Space');
      await page.clock.runFor(140);
      await expect(score).toHaveText('20');
      await expect(trips).toHaveText('0');
      trace = await page.evaluate(() => window.ropeInput.splice(0));
      expect(trace.find(({ type }) => type === 'keydown')).toMatchObject({ trusted: true, prevented: true, modified: false });
      expect(trace.filter(({ type }) => type === 'click')).toEqual([]);

      await page.clock.runFor(4700);
      await expect(trips).toHaveText('3');
      await expect(page.locator('#restart')).toBeFocused();
      await rawStart(page, '#restart', touch);
      await expect(page.locator('#jump')).toBeFocused();
      await expect(trips).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('2 lần · 20 điểm');
      await page.clock.runFor(1170);
      await page.keyboard.press('Enter'); // Native keyboard button activation still works.
      await page.clock.runFor(170);
      await expect(score).toHaveText('10');
      expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), record)).toEqual({ jumps: 2, score: 20 });
    });

    test('Enter works while shortcut Space is still held, and release cannot score a second jump', async ({ page }) => {
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await rawStart(page, '#start', touch);
      await expect(page.locator('#jump')).toBeFocused();
      const score = page.locator('#score'), trips = page.locator('#trips');

      await page.keyboard.down('Control');
      await page.keyboard.down('Space');
      await page.keyboard.up('Control');
      await page.clock.runFor(1170);
      await page.keyboard.press('Enter');
      await page.clock.runFor(170);
      await expect(score).toHaveText('10');
      await expect(trips).toHaveText('0');

      // Keep Space held until the next legal contact, where a leaking click
      // would score immediately instead of being hidden by the last jump.
      await page.clock.runFor(1470);
      await page.keyboard.up('Space');
      await expect(score).toHaveText('10');
      await expect(trips).toHaveText('0');
      if (touch) await rawStart(page, '#jump', true);
      else await page.keyboard.press('Space');
      await expect(score).toHaveText('20');

      for (const [key, points] of [['Shift+Space', '30'], ['Enter', '40']]) {
        await page.clock.runFor(1560);
        await page.keyboard.press('Alt+Space');
        await expect(score).toHaveText(String(Number(points) - 10));
        await page.keyboard.press(key);
        await expect(score).toHaveText(points);
      }
      await expect(trips).toHaveText('0');
      await expect(page.locator('#jump')).toBeFocused();
    });
  });
}
