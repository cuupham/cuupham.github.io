const { test, expect } = require('@playwright/test');

const path = '/games/tim-diem-khac.html';
const bestKey = 'tobirift:tim-diem-khac:best';
const flower = { x: 408, y: 298 };

async function openGame(page, reducedMotion = 'reduce') {
  await page.emulateMedia({ reducedMotion });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.addInitScript(key => {
    // The real opening field includes the sun, cloud, birds, pond and flower.
    Math.random = () => .5;
    localStorage.setItem(key, '12');
  }, bestKey);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function fullyVisible(locator) {
  await expect(locator).toBeInViewport({ ratio: 1 });
  const box = await locator.boundingBox();
  const header = await locator.page().locator('.site-header').boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
  return box;
}

async function rawPress(locator, touch, proportion = { x: .5, y: .5 }) {
  await expect(locator).toBeEnabled();
  const box = await fullyVisible(locator);
  const x = box.x + box.width * proportion.x;
  const y = box.y + box.height * proportion.y;
  const hit = await locator.evaluate((element, point) =>
    element.contains(document.elementFromPoint(point.x, point.y)), { x, y });
  expect(hit).toBe(true);
  const page = locator.page();
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  return box;
}

async function start(page, touch) {
  const button = await rawPress(page.locator('#start'), touch);
  expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(44);
  await expect(page.locator('.tim-diem-khac-board')).toHaveAttribute('data-phase', 'playing');
  await expect(page.locator('#changed-picture')).toBeFocused();
  await expect(page.locator('#time-left')).toHaveText('90 giây');
}

async function seeDeck(page, width, stack, minWidth) {
  const reference = await fullyVisible(page.locator('#original-picture'));
  const changing = await fullyVisible(page.locator('#changed-picture'));
  const hint = await fullyVisible(page.locator('#hint'));
  const time = await fullyVisible(page.locator('#time-left'));
  const score = await fullyVisible(page.locator('#score'));
  const found = await fullyVisible(page.locator('#found-count'));
  expect(reference.width).toBeCloseTo(changing.width, 1);
  expect(reference.height).toBeCloseTo(changing.height, 1);
  expect(reference.height).toBeCloseTo(reference.width * .75, 1);
  expect(reference.width).toBeGreaterThanOrEqual(minWidth);
  expect(Math.min(hint.width, hint.height)).toBeGreaterThanOrEqual(44);
  if (stack) {
    expect(reference.x).toBeCloseTo(changing.x, 1);
    expect(reference.y + reference.height).toBeLessThan(changing.y);
    expect(reference.x + reference.width / 2).toBeCloseTo(width / 2, 1);
  } else {
    expect(reference.y).toBeCloseTo(changing.y, 1);
    expect(reference.x + reference.width).toBeLessThan(changing.x);
    expect((reference.x + changing.x + changing.width) / 2).toBeCloseTo(width / 2, 1);
  }
  const [scroll, pageWidth] = await page.evaluate(() => [window.scrollY, document.documentElement.scrollWidth]);
  expect(pageWidth).toBe(width);
  return { reference, changing, hint, time, score, found, scroll };
}

async function useHint(page, touch) {
  const picture = page.locator('#changed-picture');
  const before = await picture.evaluate(canvas => canvas.toDataURL());
  await rawPress(page.locator('#hint'), touch);
  await expect(page.locator('#round-status')).toContainText('Gợi ý:');
  await expect(page.locator('#score')).toHaveText('0');
  expect(await picture.evaluate(canvas => canvas.toDataURL())).not.toBe(before);
}

async function chooseSpot(page, point, touch) {
  await rawPress(page.locator('#changed-picture'), touch, { x: point.x / 480, y: point.y / 360 });
}

test.describe('Tìm điểm khác on desktop', () => {
  test.use({ viewport: { width: 1560, height: 918 } });

  test('keeps both large pictures, hint and HUD in view through a complete 90-second round win', async ({ page }) => {
    await openGame(page);
    await start(page, false);
    const deck = await seeDeck(page, 1560, false, 580);
    expect(deck.scroll).toBe(0);
    await useHint(page, false);
    expect(await seeDeck(page, 1560, false, 580)).toEqual(deck);

    await expect(page.locator('#hint')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#changed-picture')).toBeFocused();
    for (let i = 0; i < 2; i += 1) await page.keyboard.press('ArrowLeft');
    for (let i = 0; i < 8; i += 1) await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(page.locator('#found-count')).toHaveText('1/5');
    await expect(page.locator('#score')).toHaveText('20');

    await page.clock.runFor(1_000);
    await expect(page.locator('#time-left')).toHaveText('89 giây');
    for (const point of [{ x: 66, y: 62 }, { x: 367, y: 75 }, { x: 91, y: 301 }, flower]) {
      await chooseSpot(page, point, false);
    }
    await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
    await expect(page.locator('#score')).toHaveText('189');
    await expect(page.locator('#game-summary')).toContainText('89 điểm thưởng thời gian');
    await expect(page.locator('#restart')).toBeFocused();
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('189');
  });
});

for (const [width, height, stack, minWidth, preScroll] of [
  [390, 844, true, 366, 190],
  [320, 700, true, 296, 0],
  [640, 360, false, 270, 70],
  [844, 390, false, 300, 0],
]) {
  test.describe(`Tìm điểm khác touch at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme: 'dark' });

    test('starts with both pictures and uses the hint and real canvas targets without further scrolling', async ({ page }) => {
      await openGame(page);
      await start(page, true);
      const deck = await seeDeck(page, width, stack, minWidth);
      await useHint(page, true);
      expect(await seeDeck(page, width, stack, minWidth)).toEqual(deck);

      await chooseSpot(page, flower, true);
      await expect(page.locator('#found-count')).toHaveText('1/5');
      await expect(page.locator('#score')).toHaveText('20');
      await chooseSpot(page, flower, true);
      await expect(page.locator('#score')).toHaveText('20');
      await chooseSpot(page, { x: 235, y: 190 }, true);
      await expect(page.locator('#score')).toHaveText('15');
      expect(await seeDeck(page, width, stack, minWidth)).toEqual(deck);

      if (width !== 390) return;
      await page.clock.runFor(89_000);
      await expect(page.locator('#time-left')).toHaveText('1 giây');
      await expect(page.locator('#hint')).toBeEnabled();
      await page.clock.runFor(1_000);
      await expect(page.locator('#time-left')).toHaveText('0 giây');
      await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
      await expect(page.locator('#hint')).toBeDisabled();
      await expect(page.locator('#score')).toHaveText('15');
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('20');

      await rawPress(page.locator('#restart'), true);
      await expect(page.locator('#changed-picture')).toHaveAccessibleName(/Thỏ trong vườn/);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#time-left')).toHaveText('90 giây');
      await seeDeck(page, width, stack, minWidth);
    });

    if (preScroll) {
      test('restores the whole comparison before the clock when Start is pressed while partly scrolled', async ({ page }) => {
        await openGame(page);
        await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), preScroll);
        const header = await page.locator('.site-header').boundingBox();
        const deck = await page.locator('.tim-diem-khac-deck').boundingBox();
        expect(deck.y).toBeLessThan(header.y + header.height);
        await start(page, true);
        await seeDeck(page, width, stack, minWidth);
        await page.clock.runFor(1_000);
        await expect(page.locator('#time-left')).toHaveText('89 giây');
      });
    }
  });
}

for (const [width, height, colorScheme, motion] of [
  [390, 844, 'light', 'reduce'], [640, 360, 'light', 'no-preference'],
  [640, 360, 'dark', 'reduce'], [1067, 815, 'light', 'no-preference'],
]) {
  test.describe(`Tìm điểm khác keyboard regression at ${width}×${height} ${colorScheme}`, () => {
    const touch = width < 1000;
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme });

    async function startFresh(page) {
      await openGame(page,motion);
      await expect(page.locator('main')).toHaveCSS('transform','none');
      await start(page,touch);
    }

    test('trusted browser shortcuts and pre-canceled keys leave the game and cursor unchanged', async ({ page }) => {
      await startFresh(page);
      const picture = page.locator('#changed-picture');
      const score = page.locator('#score');
      const found = page.locator('#found-count');
      const verdict = page.locator('#round-status');
      const paint = () => picture.evaluate(canvas => canvas.toDataURL());
      const initial = await paint();
      const openingVerdict = await verdict.textContent();
      await page.evaluate(() => {
        window.spotKeyTimeline = [];
        window.addEventListener('keydown', e => {
          if (e.target.id === 'changed-picture') window.spotKeyTimeline.push([e.key,e.ctrlKey,e.altKey,e.metaKey,e.shiftKey,e.isTrusted,e.defaultPrevented]);
        });
      });
      const shortcuts = [
        ['Control+Enter',['Enter',true,false,false]],
        ['Alt+Enter',['Enter',false,true,false]],
        ['Meta+Space',[' ',false,false,true]],
        ['Control+ArrowRight',['ArrowRight',true,false,false]],
        ['Alt+ArrowUp',['ArrowUp',false,true,false]],
        ['Meta+ArrowDown',['ArrowDown',false,false,true]],
      ];
      for (const [shortcut, [key,ctrl,alt,meta]] of shortcuts) {
        await page.keyboard.press(shortcut);
        await expect(score,shortcut).toHaveText('0');
        await expect(found,shortcut).toHaveText('0/5');
        expect(await verdict.textContent(),shortcut).toBe(openingVerdict);
        expect(await paint(),shortcut).toBe(initial);
        expect(await page.evaluate(() => window.spotKeyTimeline.at(-1)),shortcut)
          .toEqual([key,ctrl,alt,meta,false,true,false]);
      }

      // Another handler can reserve a bare key earlier in the native event path.
      await page.evaluate(() => document.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown') event.preventDefault();
      }, { capture:true, once:true }));
      await page.keyboard.press('ArrowDown');
      expect(await page.evaluate(() => window.spotKeyTimeline.at(-1)))
        .toEqual(['ArrowDown',false,false,false,false,true,true]);
      expect(await paint()).toBe(initial);
      await expect(score).toHaveText('0');
      await expect(found).toHaveText('0/5');
      await expect(verdict).toHaveText(openingVerdict);
      await expect(picture).toBeFocused();
    });

    // This test has its own page/context: browser shortcut scrolling from the
    // prior interaction cannot race real pointer hit-testing in this round.
    test('ordinary and Shift keys plus raw pointer hits still win and replay a real round', async ({ page }) => {
      await startFresh(page);
      const picture = page.locator('#changed-picture');
      const score = page.locator('#score');
      const found = page.locator('#found-count');
      const timer = page.locator('#time-left');
      const verdict = page.locator('#round-status');
      const paint = () => picture.evaluate(canvas => canvas.toDataURL());

      await page.keyboard.press('Space');
      await expect(score).toHaveText('-5');
      await expect(found).toHaveText('0/5');
      await expect(verdict).toContainText('Sai (−5 điểm)');
      const wrong = await paint();
      await page.evaluate(() => window.addEventListener('keydown', function observe(event) {
        if (event.key !== 'ArrowLeft') return;
        window.spotShift = [event.key,event.shiftKey,event.isTrusted,event.defaultPrevented];
        window.removeEventListener('keydown',observe);
      }));
      await page.keyboard.press('Shift+ArrowLeft');
      expect(await paint()).not.toBe(wrong);
      expect(await page.evaluate(() => window.spotShift)).toEqual(['ArrowLeft',true,true,true]);
      await page.keyboard.press('ArrowLeft');
      for (let step = 0; step < 8; step++) await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await expect(found).toHaveText('1/5');
      await expect(score).toHaveText('15');
      await expect(verdict).toHaveText('Tìm đúng! +20 điểm.');

      await page.clock.runFor(1_000);
      await expect(timer).toHaveText('89 giây');
      for (const point of [{ x:66,y:62 },{ x:367,y:75 },{ x:91,y:301 },flower]) {
        await chooseSpot(page,point,touch);
      }
      await expect(found).toHaveText('5/5');
      await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
      await expect(score).toHaveText('184');
      await expect(page.locator('#game-summary')).toContainText('89 điểm thưởng thời gian');
      expect(await page.evaluate(key => localStorage.getItem(key),bestKey)).toBe('184');
      await expect(page.locator('#restart')).toBeFocused();
      await rawPress(page.locator('#restart'),touch);
      await expect(timer).toHaveText('90 giây');
      await expect(score).toHaveText('0');
      await expect(found).toHaveText('0/5');
      await expect(page.locator('#best-score')).toHaveText('184');
      await expect(picture).toBeFocused();
    });
  });
}
