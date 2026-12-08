const { test, expect } = require('@playwright/test');

const path = '/games/tim-diem-khac.html';
const bestKey = 'tobirift:tim-diem-khac:best';
const flower = { x: 408, y: 298 };

async function openGame(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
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
