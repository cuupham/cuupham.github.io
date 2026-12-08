const { test, expect } = require('@playwright/test');

const path = '/games/nhay-day.html';
const bestKey = 'tobirift:nhay-day:best';
const metrics = ['.site-header', '.nhay-day-identity', '.nhay-day-scores', '.nhay-day-records', '#court', '#start', '#jump', '#restart', '.game-toolbar'];

async function openGame(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
}

function boxes(page) {
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
    const { x, y, width, height, left, right, top, bottom } = document.querySelector(selector).getBoundingClientRect();
    return [selector, { x, y, width, height, left, right, top, bottom }];
  })), metrics);
}

function expectInView(rect, width, height, topEdge) {
  expect(rect.width).toBeGreaterThan(0);
  expect(rect.top).toBeGreaterThanOrEqual(topEdge - .5);
  expect(rect.bottom).toBeLessThanOrEqual(height + .5);
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(width + .5);
}

async function rawCenter(page, selector, touch = false) {
  const hit = await page.locator(selector).first().evaluate(element => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    return { x, y, reachable: element.contains(document.elementFromPoint(x, y)) };
  });
  expect(hit.reachable).toBe(true);
  if (touch) await page.touchscreen.tap(hit.x, hit.y);
  else await page.mouse.click(hit.x, hit.y);
}

async function assertDeck(page, width, height) {
  const live = await boxes(page);
  const header = live['.site-header'].bottom;
  for (const selector of ['.nhay-day-identity', '.nhay-day-scores', '.nhay-day-records', '#court', '#jump', '.game-toolbar']) {
    expectInView(live[selector], width, height, header);
  }
  const scores = live['.nhay-day-scores'];
  const records = live['.nhay-day-records'];
  expect(scores.width).toBeCloseTo(records.width, 0);
  expect(scores.height).toBeCloseTo(records.height, 0);
  expect(scores.top).toBeCloseTo(records.top, 0);
  expect(live['#jump'].height).toBeGreaterThanOrEqual(44);
  expect(Math.abs((live['#court'].left + live['#court'].right) / 2 - width / 2)).toBeLessThan(1);
  expect(live['#court'].width / live['#court'].height).toBeCloseTo(520 / 310, 3);
  return live;
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light']]) {
  test.describe(`Nhảy dây touch ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true, colorScheme });

    test('fresh and pre-scrolled Start, raw court and button timing, result and Replay keep the court in view', async ({ page }) => {
      await openGame(page);
      const ready = await boxes(page);
      const header = ready['.site-header'].bottom;
      expectInView(ready['#start'], width, height, header);
      expectInView(ready['#court'], width, height, header);
      expect(ready['#start'].height).toBeGreaterThanOrEqual(44);
      const jump = page.locator('#jump');
      await expect(jump).toBeDisabled();
      const jumpFill = () => jump.evaluate(el => getComputedStyle(el).backgroundColor);
      const disabledFill = await jumpFill();

      // Precondition: the page was already scrolled, but Bắt đầu is still
      // reachable without Playwright's locator auto-scroll.
      await page.evaluate(y => window.scrollTo(0, y), ready['.nhay-day-identity'].top - header + 20);
      const partial = await boxes(page);
      expect(partial['.nhay-day-identity'].top).toBeLessThan(header);
      await rawCenter(page, '#start', true);
      await expect(jump).toBeFocused();
      await expect(jump).toBeEnabled();
      expect(await jumpFill()).not.toBe(disabledFill);
      const live = await assertDeck(page, width, height);
      if (width === 390) {
        expect(live['#court'].width).toBeGreaterThanOrEqual(356);
        expect(live['#jump'].bottom).toBeLessThanOrEqual(520);
      }
      if (width === 640) expect(live['#court'].width).toBeGreaterThanOrEqual(385);

      const playScroll = await page.evaluate(() => scrollY);
      await page.clock.runFor(1170);
      await rawCenter(page, '#court', true);
      await page.clock.runFor(170);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#jumps')).toHaveText('1');
      await expect(page.locator('#trips')).toHaveText('0');

      await page.clock.runFor(1410); // 2750ms, second contact is 2810ms.
      await rawCenter(page, '#jump', true);
      await page.clock.runFor(150);
      await expect(page.locator('#score')).toHaveText('20');
      await expect(page.locator('#jumps')).toHaveText('2');
      expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), bestKey)).toEqual({ jumps: 2, score: 20 });

      await page.clock.runFor(4700); // Contacts at 4370, 5930 and 7490 are missed.
      await expect(page.locator('#trips')).toHaveText('3');
      await expect(page.locator('#game-status')).toHaveText('Kết thúc ván!');
      await expect(page.locator('#restart')).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(playScroll);
      const ended = await boxes(page);
      expectInView(ended['#restart'], width, height, header);
      await expect(jump).toBeDisabled();
      expect(await jumpFill()).toBe(disabledFill);
      if (width === 320) {
        const overlay = page.locator('#game-overlay');
        const links = overlay.locator('.game-end-links a');
        await expect(links).toHaveCount(2);
        for (const link of await links.all()) {
          await expect(link).toHaveAttribute('href', /^\/games\//);
          const fullTarget = await link.evaluate(el => {
            const { left, right, top, bottom } = el.getBoundingClientRect();
            const bounds = el.closest('.game-overlay').getBoundingClientRect();
            return left >= bounds.left && right <= bounds.right && top >= bounds.top && bottom <= bounds.bottom &&
              el.contains(document.elementFromPoint((left + right) / 2, bottom - 1));
          });
          expect(fullTarget).toBe(true);
        }
      }
      await rawCenter(page, '#restart', true);
      await expect(page.locator('#jump')).toBeFocused();
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('2 lần · 20 điểm');
      await assertDeck(page, width, height);
    });
  });
}

for (const colorScheme of ['light', 'dark']) {
  test.describe(`Nhảy dây desktop ${colorScheme}`, () => {
    test.use({ viewport: { width: 1560, height: 918 }, colorScheme });
    test('large centered court, native keyboard Jump then Tab to tools without scrolling', async ({ page }) => {
      await openGame(page);
      const start = page.locator('#start');
      for (let i = 0; i < 20 && !await start.evaluate(el => el === document.activeElement); i++) {
        await page.keyboard.press('Tab');
      }
      await expect(start).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#jump')).toBeFocused();
      const active = await assertDeck(page, 1560, 918);
      expect(active['#court'].width).toBeGreaterThanOrEqual(780);
      expect(active['#court'].width).toBeLessThanOrEqual(840);
      await page.keyboard.press('Tab');
      await expect(page.locator('.game-toolbar-library')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator('#jump')).toBeFocused();

      await page.clock.runFor(1250); // First contact, no new timing mechanics.
      await page.keyboard.press('Space');
      await expect(page.locator('#jumps')).toHaveText('1');
      await expect(page.locator('#score')).toHaveText('10');
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  });
}

for (const [when, points, trips] of [[1069, 0, 1], [1070, 10, 0], [1314, 10, 0], [1315, 0, 1]]) {
  test(`Nhảy dây first-contact boundary at ${when}ms preserves ${points} points and ${trips} trips`, async ({ page }) => {
    await openGame(page);
    await rawCenter(page, '#start');
    await page.clock.runFor(when);
    await rawCenter(page, '#jump');
    if (when < 1250) await page.clock.runFor(200);
    await expect(page.locator('#score')).toHaveText(String(points));
    await expect(page.locator('#trips')).toHaveText(String(trips));
  });
}

test.describe('Nhảy dây native fullscreen in short landscape', () => {
  test.use({ viewport: { width: 640, height: 360 } });

  test('native exit retains the focused Jump button and timing', async ({ page }) => {
    await openGame(page);
    await rawCenter(page, '#start');
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await rawCenter(page, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#jump').focus();
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
    });
    await page.clock.runFor(48);
    await expect(page.locator('#jump')).toBeFocused();
    await assertDeck(page, 640, 360);
    await page.clock.runFor(1202);
    await page.keyboard.press('Space');
    await expect(page.locator('#score')).toHaveText('10');
  });
});
