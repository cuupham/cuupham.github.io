const { test, expect } = require('@playwright/test');

const pagePath = '/games/hung-mua.html';
const bestKey = 'tobirift:hung-mua:best';
const targetX = .265;

async function openGame(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.addInitScript(key => {
    localStorage.setItem(key, '42');
    // Spawn a normal drop away from the centered xô; a catch requires input.
    Math.random = () => .25;
  }, bestKey);
  await page.goto(pagePath);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#best')).toHaveText('42');
}

async function fullyVisible(locator) {
  await expect(locator).toBeInViewport({ ratio: 1 });
  const box = await locator.boundingBox();
  const header = await locator.page().locator('.site-header').boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
  return box;
}

async function assertPlayArea(page, viewportWidth, minimumWidth, minimumHeight) {
  const field = await fullyVisible(page.locator('#field'));
  await fullyVisible(page.locator('#bucket'));
  for (const id of ['score', 'time', 'caught', 'best']) {
    await fullyVisible(page.locator('#' + id));
  }
  expect(Math.abs(field.x + field.width / 2 - viewportWidth / 2)).toBeLessThanOrEqual(1);
  expect(field.width).toBeGreaterThanOrEqual(minimumWidth);
  expect(field.height).toBeGreaterThanOrEqual(minimumHeight);
  expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollWidth]))
    .toEqual([0, viewportWidth]);
  return field;
}

async function start(page, touch) {
  const button = page.getByRole('button', { name: 'Bắt đầu', exact: true });
  const box = await fullyVisible(button);
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  const { x, y, hit } = await button.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    return { x, y, hit: element.contains(document.elementFromPoint(x, y)) };
  });
  expect(hit).toBe(true);
  // Raw actions ensure the harness never scrolls the target into view.
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  await expect(page.locator('#time')).toHaveText('60 giây');
  await expect(page.locator('#field')).toBeFocused();
}

async function touchBucket(page, field) {
  await page.touchscreen.tap(field.x + field.width * targetX, field.y + field.height * .55);
  const position = await page.locator('#bucket').evaluate(bucket => parseFloat(bucket.style.left) / 100);
  expect(position).toBeCloseTo(targetX, 2);
}

async function assertFirstCatch(page) {
  await expect(page.locator('#score')).toHaveText('10');
  await expect(page.locator('#caught')).toHaveText('1');
  await expect(page.locator('#time')).toHaveText('58 giây');
  expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('42');
}

test.describe('Hứng mưa on desktop', () => {
  test.use({ viewport: { width: 1560, height: 918 } });

  test('centers the large field and catches a real drop using the focused keyboard control', async ({ page }) => {
    await openGame(page);
    const before = await assertPlayArea(page, 1560, 720, 500);
    await start(page, false);
    expect(await assertPlayArea(page, 1560, 720, 500)).toEqual(before);

    await page.keyboard.down('ArrowLeft');
    await page.clock.runFor(210);
    await page.keyboard.up('ArrowLeft');
    const position = await page.locator('#bucket').evaluate(bucket => parseFloat(bucket.style.left) / 100);
    expect(Math.abs(position - targetX)).toBeLessThan(.04);
    await page.clock.runFor(1_950);
    await assertFirstCatch(page);
    expect(await assertPlayArea(page, 1560, 720, 500)).toEqual(before);
  });
});

for (const [width, height, minimumWidth, minimumHeight] of [
  [390, 844, 330, 370],
  [320, 700, 270, 340],
  [640, 360, 330, 210],
]) {
  test.describe(`Hứng mưa on touch at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme: 'dark' });

    test('shows the bucket and all live stats as soon as the 60-second round starts', async ({ page }) => {
      await openGame(page);
      const before = await assertPlayArea(page, width, minimumWidth, minimumHeight);
      await start(page, true);
      const field = await assertPlayArea(page, width, minimumWidth, minimumHeight);
      expect(field).toEqual(before);
      await touchBucket(page, field);
      await page.clock.runFor(2_160);
      await assertFirstCatch(page);
      expect(await assertPlayArea(page, width, minimumWidth, minimumHeight)).toEqual(field);
    });

    if (width === 390 || width === 640) {
      test('restores the full play view when the player starts from partway down the page', async ({ page }) => {
        await openGame(page);
        await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), width === 390 ? 180 : 100);
        expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        const hud = await page.locator('[data-stage-slot="primary"]').boundingBox();
        const header = await page.locator('.site-header').boundingBox();
        expect(hud.y).toBeLessThan(header.y + header.height);

        await start(page, true);
        await assertPlayArea(page, width, minimumWidth, minimumHeight);
      });
    }
  });
}
