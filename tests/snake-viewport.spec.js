const { test, expect } = require('@playwright/test');

const PATH = '/games/snake.html';
const BEST_KEY = 'tobirift-snake-best';
const DIRECTIONS = [
  ['up', 'Lên'],
  ['left', 'Trái'],
  ['down', 'Xuống'],
  ['right', 'Phải'],
];

async function ready(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.addInitScript(bestKey => {
    localStorage.setItem(bestKey, '12');
    // First food is above the head. After eating it, the same RNG selects
    // the cell one step right of the head, so scoring proves both turns.
    Math.random = () => 190.5 / 397;
  }, BEST_KEY);
  await page.goto(PATH);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#best-score')).toHaveText('12');
}

async function fullyVisible(locator) {
  await expect(locator).toBeInViewport({ ratio: 1 });
  const box = await locator.boundingBox();
  const header = await locator.page().locator('.site-header').boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(Math.max(0, header.y + header.height));
  return box;
}

async function boardInView(page, width, minSize) {
  const box = await fullyVisible(page.locator('#board'));
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
  expect(box.width).toBeGreaterThanOrEqual(minSize);
  const geometry = await page.evaluate(() => ({
    scroll: window.scrollY,
    width: document.documentElement.scrollWidth,
  }));
  expect(geometry).toEqual({ scroll: 0, width });
  return box;
}

async function activate(page, locator, touch) {
  await expect(locator).toBeEnabled();
  await fullyVisible(locator);
  const target = await locator.evaluate(element => {
    const box = element.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    return { x, y, hit: element.contains(document.elementFromPoint(x, y)) };
  });
  expect(target.hit).toBe(true);
  // Locator clicks may silently scroll an off-screen button into view.
  if (touch) await page.touchscreen.tap(target.x, target.y);
  else await page.mouse.click(target.x, target.y);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
}

async function enter(page, width, minSize, touch) {
  const overlay = page.locator('#game-overlay');
  await expect(overlay).toBeVisible();
  await boardInView(page, width, minSize);
  await activate(page, overlay.getByRole('button', { name: 'Bắt đầu', exact: true }), touch);
  await expect(page.locator('#game-status')).toHaveText('3');
  await page.clock.runFor(3_100);
  await expect(overlay).toBeHidden();
  await expect(page.locator('#score')).toHaveText('0');
  await boardInView(page, width, minSize);
}

test.describe('Snake on desktop', () => {
  test.use({ viewport: { width: 1560, height: 918 } });

  test('opens centered above the fold and keeps keyboard control after real Start', async ({ page }) => {
    await ready(page);
    await enter(page, 1560, 440, false);
    await fullyVisible(page.getByRole('button', { name: 'Tạm dừng', exact: true }));
    await page.keyboard.press('ArrowUp');
    await page.clock.runFor(85);
    await expect(page.locator('#score')).toHaveText('1');
    expect(await page.evaluate(key => localStorage.getItem(key), BEST_KEY)).toBe('12');
  });
});

for (const [width, height, minSize] of [[390, 844, 250], [320, 700, 230], [667, 375, 200], [640, 360, 200]]) {
  test.describe(`Snake on touch at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme: 'dark' });

    test('shows every named direction and lets the player turn without scrolling', async ({ page }) => {
      await ready(page);
      await enter(page, width, minSize, true);

      const pause = page.getByRole('button', { name: 'Tạm dừng', exact: true });
      await fullyVisible(pause);
      const touchHint = page.locator('.snake-touch-hint');
      await fullyVisible(touchHint);
      await expect(touchHint).toContainText(/vuốt/i);
      const padSizes = [];
      for (const [direction, name] of DIRECTIONS) {
        const button = page.locator(`[data-direction="${direction}"]`);
        await expect(button).toHaveAccessibleName(name);
        await expect(button).toBeEnabled();
        const box = await fullyVisible(button);
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        padSizes.push(box);
      }
      for (const { width: hitWidth, height: hitHeight } of padSizes) {
        expect(Math.abs(hitWidth - padSizes[0].width)).toBeLessThanOrEqual(1);
        expect(Math.abs(hitHeight - padSizes[0].height)).toBeLessThanOrEqual(1);
      }

      const [up, left, down, right] = padSizes;
      expect(Math.abs(up.x - down.x)).toBeLessThanOrEqual(1);
      expect(up.y).toBeLessThan(down.y);
      expect(Math.abs(left.y - down.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(right.y - down.y)).toBeLessThanOrEqual(1);
      expect(left.x).toBeLessThan(down.x);
      expect(down.x).toBeLessThan(right.x);

      await activate(page, page.locator('[data-direction="up"]'), true);
      await page.clock.runFor(85);
      await expect(page.locator('#score')).toHaveText('1');
      expect(await page.evaluate(key => localStorage.getItem(key), BEST_KEY)).toBe('12');

      await activate(page, pause, true);
      await expect(page.locator('#game-status')).toHaveText('Đã tạm dừng');
      await expect(page.locator('[data-direction="up"]')).toBeDisabled();
      await page.clock.runFor(4_000);
      await expect(page.locator('#score')).toHaveText('1');
      await activate(page, page.getByRole('button', { name: 'Tiếp tục', exact: true }), true);
      await expect(page.locator('#game-overlay')).toBeHidden();
      await expect(page.locator('[data-direction="up"]')).toBeEnabled();

      if (width !== 390) return;
      // Real swipe right on the board reaches the second seeded food.
      const box = await boardInView(page, width, minSize);
      const x = Math.round(box.x + box.width / 2);
      const y = Math.round(box.y + box.height / 2);
      const input = await page.context().newCDPSession(page);
      try {
        await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 45, y }] });
        await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } finally {
        await input.detach();
      }
      await page.clock.runFor(135);
      await expect(page.locator('#score')).toHaveText('2');
      await boardInView(page, width, minSize);
    });
  });
}
