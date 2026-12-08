const { test, expect } = require('@playwright/test');

const route = '/games/nem-bong-ro.html';
const ids = ['.site-header', '.nem-bong-ro-hud', '#court', '#angle', '#power', '#shoot', '#start', '#restart', '#finish-practice'];

async function measure(page) {
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
    const { left, right, top, bottom, width, height } = document.querySelector(selector).getBoundingClientRect();
    return [selector, { left, right, top, bottom, width, height }];
  })), ids);
}

async function open(page) {
  // First throw starts at intrinsic x=54, the 3-point position.
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.clock.install();
  await page.goto(route);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
  await page.clock.runFor(400);
}

function expectUncovered(rect, viewport, header) {
  expect(rect.top).toBeGreaterThanOrEqual(header.bottom - 0.5);
  expect(rect.bottom).toBeLessThanOrEqual(viewport.height + 0.5);
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(viewport.width + 0.5);
}

async function tap(page, rect, fraction = 0.5) {
  const x = rect.left + rect.width * fraction;
  const y = rect.top + rect.height * 0.5;
  await page.touchscreen.tap(x, y);
}

for (const { width, height, colorScheme } of [
  { width: 320, height: 700, colorScheme: 'dark' },
  { width: 390, height: 844, colorScheme: 'light' },
  { width: 640, height: 360, colorScheme: 'dark' },
  { width: 844, height: 390, colorScheme: 'light' },
]) {
  test.describe(`basketball ${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme });
    test('a visible Start restores a pre-scrolled court, HUD and touch controls together', async ({ page }) => {
      await open(page);
      const viewport = { width, height };
      const ready = await measure(page);
      expectUncovered(ready['#start'], viewport, ready['.site-header']);
      expect(ready['#start'].height).toBeGreaterThanOrEqual(44);

      // Pre-scroll until the HUD starts under the sticky header. The actual
      // Start button is still tap-able; no Playwright click auto-scroll.
      await page.evaluate(top => window.scrollTo(0, top), ready['.nem-bong-ro-hud'].top - ready['.site-header'].bottom + 18);
      const partial = await measure(page);
      expect(partial['.nem-bong-ro-hud'].top).toBeLessThan(partial['.site-header'].bottom);
      expectUncovered(partial['#start'], viewport, partial['.site-header']);
      await tap(page, partial['#start']);
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');

      const live = await measure(page);
      for (const selector of ['.nem-bong-ro-hud', '#court', '#angle', '#power', '#shoot']) {
        expectUncovered(live[selector], viewport, live['.site-header']);
      }
      for (const selector of ['#angle', '#power', '#shoot']) {
        expect(live[selector].height).toBeGreaterThanOrEqual(44);
      }
      if (width > height) expect(live['#angle'].left).toBeGreaterThan(live['#court'].right);
      else expect(live['#angle'].top).toBeGreaterThan(live['#court'].bottom);

      if (width === 320) {
        // Unchanged 55°/70% genuinely misses the first 3-point shot.
        await tap(page, live['#shoot']);
        await page.clock.runFor(2500);
        await expect(page.locator('#round-status')).toContainText('Ném trượt');
        await expect(page.locator('#score')).toHaveText('0');
        await expect(page.locator('#hits')).toHaveText('0');
      } else {
        await tap(page, live['#angle'], 0.30);
        await tap(page, live['#power'], 0.35);
        await expect(page.locator('#angle')).not.toHaveValue('55');
        await expect(page.locator('#power')).not.toHaveValue('70');
        await tap(page, live['#shoot']);
        await page.clock.runFor(2500);
      }
      await expect(page.locator('#round')).toHaveText('2/10');
      const afterShot = await measure(page);
      for (const selector of ['.nem-bong-ro-hud', '#court', '#shoot']) {
        expectUncovered(afterShot[selector], viewport, live['.site-header']);
      }

      if (width === 320) {
        for (let round = 2; round <= 10; round++) {
          await tap(page, afterShot['#shoot']);
          await page.clock.runFor(2500);
        }
        await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
        const finished = await measure(page);
        expectUncovered(finished['#restart'], viewport, finished['.site-header']);
        expect(finished['#restart'].bottom).toBeLessThanOrEqual(finished['#court'].bottom);
        await tap(page, finished['#restart']);
        await expect(page.locator('#round')).toHaveText('1/10');
        await expect(page.locator('#court')).toBeFocused();
      }
    });
  });
}

for (const colorScheme of ['light', 'dark']) {
  test.describe(`basketball wide desktop ${colorScheme}`, () => {
    test.use({ viewport: { width: 1560, height: 918 }, colorScheme });
    test('court is large and centered with matched side rails, and still plays by keyboard', async ({ page }) => {
      await open(page);
      await page.locator('#start').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#court')).toBeFocused();
      const live = await measure(page);
      expect(live['#court'].width).toBeGreaterThan(800);
      expect(Math.abs((live['#court'].left + live['#court'].right) / 2 - 780)).toBeLessThan(1);
      expect(live['.nem-bong-ro-hud'].right).toBeLessThan(live['#court'].left);
      expect(live['#angle'].left).toBeGreaterThan(live['#court'].right);
      for (const id of ['#court', '#angle', '#power', '#shoot']) {
        expectUncovered(live[id], { width: 1560, height: 918 }, live['.site-header']);
      }
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#angle')).toHaveValue('56');
      await page.keyboard.press('ArrowLeft');
      await expect(page.locator('#angle')).toHaveValue('55');
      for (let i = 0; i < 19; i++) await page.keyboard.press('ArrowUp');
      await expect(page.locator('#power')).toHaveValue('89');
      await page.keyboard.press('Space');
      await page.clock.runFor(2500);
      await expect(page.locator('#round-status')).toContainText('Ném trúng! +3 điểm.');
      await expect(page.locator('#score')).toHaveText('3');
      await expect(page.locator('#hits')).toHaveText('1');
      if (colorScheme === 'light') return;

      // One confirmed make, then nine default-power throws. Duplicate presses
      // in flight must not count as extra attempts, nor may the game end early.
      for (let shot = 2; shot <= 10; shot++) {
        await expect(page.locator('#round')).toHaveText(`${shot}/10`);
        if (shot === 2) {
          for (let i = 0; i < 19; i++) await page.keyboard.press('ArrowDown');
        }
        await page.keyboard.press('Enter');
        await page.keyboard.press('Space');
        await page.clock.runFor(2500);
      }
      await expect(page.locator('#game-status')).toHaveText('Đã ném hết 10 lượt!');
      await expect(page.locator('#game-summary')).toContainText('Tổng điểm 3 · Trúng 1/10');
      await expect(page.locator('#best')).toHaveText('3');
      await expect(page.locator('#restart')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#court')).toBeFocused();
      await expect(page.locator('#round')).toHaveText('1/10');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('3');
    });
  });
}

test.describe('basketball practice on short landscape', () => {
  test.use({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true });
  test('practice Finish is reachable and its results do not save a record', async ({ page }) => {
    await open(page);
    // Native select behavior has separate shared tests; this selects a mode
    // before using physical touches for Start and Finish.
    await page.locator('#basket-mode').selectOption('practice');
    const ready = await measure(page);
    await tap(page, ready['#start']);
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
    const live = await measure(page);
    expectUncovered(live['#finish-practice'], { width: 640, height: 360 }, live['.site-header']);
    await tap(page, live['#finish-practice']);
    await expect(page.locator('#game-summary')).toContainText('Không ghi kỷ lục');
    await expect(page.locator('#game-status')).toHaveText('Đã kết thúc luyện tập!');
  });
});
