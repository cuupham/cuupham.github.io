const { test, expect } = require('@playwright/test');

const path = '/games/flappy.html';
const recordKey = 'tobirift-flappy-best';
const shellSelectors = ['.site-header', '.flappy-identity', '.flappy-hud', '#score', '#best-score', '.flappy-hud .stat-chip:first-child', '.flappy-hud .stat-chip:last-child', '#board', '#start', '.game-fullscreen', '#sound-toggle'];

async function openGame(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { Math.random = () => 0.5; });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
}

function metrics(page) {
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
    const { x, y, width, height, left, right, top, bottom } = document.querySelector(selector).getBoundingClientRect();
    return [selector, { x, y, width, height, left, right, top, bottom }];
  })), shellSelectors);
}

function expectInView(rect, viewport, headerBottom) {
  expect(rect.width).toBeGreaterThan(0);
  expect(rect.top).toBeGreaterThanOrEqual(headerBottom - .5);
  expect(rect.bottom).toBeLessThanOrEqual(viewport.height + .5);
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(viewport.width + .5);
}

async function rawCenter(page, selector, device) {
  const hit = await page.locator(selector).evaluate(element => {
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    return { x, y, reachable: element.contains(document.elementFromPoint(x, y)) };
  });
  expect(hit.reachable).toBe(true);
  if (device === 'touch') await page.touchscreen.tap(hit.x, hit.y);
  else await page.mouse.click(hit.x, hit.y);
}

function reading(page) {
  // Read, don't alter, the actual rendered canvas. The bird's gold body is
  // unique to this column strip (pipes are green, ground is dark turquoise).
  return page.locator('#board').evaluate(board => {
    const ctx = board.getContext('2d');
    const raster = ctx.getImageData(76, 0, 49, 424).data;
    const markedRows = [];
    for (let y = 0; y < 424; y++) {
      for (let x = 0; x < 49; x++) {
        const index = (y * 49 + x) * 4;
        if (raster[index] === 255 && raster[index + 1] === 211 && raster[index + 2] === 109) {
          markedRows.push(y);
          break;
        }
      }
    }
    return {
      native: [board.width, board.height],
      birdY: (markedRows.at(0) + markedRows.at(-1)) / 2,
      ground: [...ctx.getImageData(10, 425, 1, 1).data],
    };
  });
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [667, 375, 'light'], [844, 390, 'light']]) {
  test.describe(`Flappy touch layout ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme, isMobile: true, hasTouch: true });

    test('visible Start restores pre-scrolled full board, equal score chips and controls; raw tap flaps', async ({ page }) => {
      await openGame(page);
      const viewport = { width, height };
      const ready = await metrics(page);
      expectInView(ready['#start'], viewport, ready['.site-header'].bottom);
      expect(ready['#start'].height).toBeGreaterThanOrEqual(44);

      // Hide the deck's upper strip under the sticky header, but leave Start
      // itself tappable without a Playwright locator scrolling for us.
      await page.evaluate(y => window.scrollTo(0, y), ready['.flappy-identity'].top - ready['.site-header'].bottom + 26);
      const partial = await metrics(page);
      expect(partial['.flappy-identity'].top).toBeLessThan(partial['.site-header'].bottom);
      await rawCenter(page, '#start', 'touch');
      await expect(page.locator('#board')).toBeFocused();

      const live = await metrics(page);
      for (const selector of ['.flappy-identity', '.flappy-hud', '#score', '#best-score', '.flappy-hud .stat-chip:first-child', '.flappy-hud .stat-chip:last-child', '#board', '.game-fullscreen', '#sound-toggle']) {
        expectInView(live[selector], viewport, live['.site-header'].bottom);
      }
      const scoreChip = live['.flappy-hud .stat-chip:first-child'];
      const recordChip = live['.flappy-hud .stat-chip:last-child'];
      expect(scoreChip.width).toBeCloseTo(recordChip.width, 0);
      expect(scoreChip.height).toBeCloseTo(recordChip.height, 0);
      expect(live['#sound-toggle'].width).toBeCloseTo(live['.game-fullscreen'].width, 0);
      expect(live['#board'].height / live['#board'].width).toBeCloseTo(460 / 400, 3);
      expect(Math.abs((live['#board'].left + live['#board'].right) / 2 - width / 2)).toBeLessThan(1);
      expect(live['#sound-toggle'].height).toBeGreaterThanOrEqual(44);
      if (width < height) expect(live['#board'].width).toBeGreaterThanOrEqual(width - 32);
      else expect(live['#board'].width).toBeGreaterThan(235);

      const view = await reading(page);
      expect(view.native).toEqual([400, 460]);
      expect(view.ground).toEqual([138, 198, 144, 255]);
      // Wait until the bird is moving down, then genuinely tap the board.
      await page.clock.runFor(655);
      const beforeTap = await reading(page);
      await rawCenter(page, '#board', 'touch');
      await page.clock.runFor(145);
      expect((await reading(page)).birdY).toBeLessThan(beforeTap.birdY - 20);
      expect((await metrics(page))['#board'].top).toBeCloseTo(live['#board'].top, 1);
    });
  });
}

for (const colorScheme of ['dark', 'light']) {
  test.describe(`Flappy desktop ${colorScheme}`, () => {
    test.use({ viewport: { width: 1560, height: 918 }, colorScheme });

    test('centered full-height field, zero scroll and original replay/record behavior', async ({ page }) => {
      await openGame(page);
      const viewport = { width: 1560, height: 918 };
      const ready = await metrics(page);
      expectInView(ready['#start'], viewport, ready['.site-header'].bottom);
      expect(ready['#board'].width).toBeGreaterThan(530);
      expect(ready['#board'].width).toBeLessThan(575);
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await rawCenter(page, '#start', 'mouse');
      await expect(page.locator('#board')).toBeFocused();
      const live = await metrics(page);
      for (const selector of ['.flappy-hud', '#board', '.game-fullscreen', '#sound-toggle']) {
        expectInView(live[selector], viewport, live['.site-header'].bottom);
      }
      expect((live['#board'].left + live['#board'].right) / 2).toBeCloseTo(780, 0);
      expect(await page.evaluate(() => scrollY)).toBe(0);

      // Real inputs through the original loop and collision resolver (no
      // writes to bird or pipe coordinates). Constant seed keeps gaps centered.
      await page.clock.runFor(680);
      await rawCenter(page, '#board', 'mouse');
      await page.clock.runFor(680);
      await page.keyboard.press('Space');
      await page.clock.runFor(680);
      await page.keyboard.press('ArrowUp');
      await page.clock.runFor(475);
      await expect(page.locator('#score')).toHaveText('1');
      await expect(page.locator('#best-score')).toHaveText('1');
      expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('1');

      await page.clock.runFor(1500);
      await expect(page.locator('#game-status')).toHaveText('Hết lượt! Bạn ghi được 1 điểm.');
      await expect(page.locator('#start')).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await rawCenter(page, '#start', 'mouse');
      await expect(page.locator('#board')).toBeFocused();
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best-score')).toHaveText('1');
    });
  });
}

test('using upward flaps into the top pipe loses, rather than implementing a score-only fixture', async ({ page }) => {
  await openGame(page);
  await rawCenter(page, '#start', 'mouse');
  await page.clock.runFor(680);
  await page.keyboard.press('ArrowUp');
  await page.clock.runFor(680);
  for (let pulse = 0; pulse < 6; pulse++) {
    await page.keyboard.press('ArrowUp');
    await page.clock.runFor(92);
    if (await page.locator('#game-overlay').isVisible()) break;
  }
  await expect(page.locator('#game-status')).toHaveText('Hết lượt! Bạn ghi được 0 điểm.');
  // At collision the bird is above the pipe gap, far from ground and ceiling.
  const impact = await reading(page);
  expect(impact.birdY).toBeGreaterThan(13);
  expect(impact.birdY).toBeLessThan(135);
});

test.describe('Flappy fullscreen in short landscape', () => {
  test.use({ viewport: { width: 640, height: 360 } });

  test('mute, focus and native fullscreen exit keep the running stage usable', async ({ page }) => {
    await openGame(page);
    await rawCenter(page, '#sound-toggle', 'mouse');
    await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
    await rawCenter(page, '#start', 'mouse');
    await rawCenter(page, '.game-fullscreen', 'mouse');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#board').focus();
    await page.keyboard.press('Space');
    await page.clock.runFor(80);
    const full = await metrics(page);
    expectInView(full['#board'], { width: 640, height: 360 }, 0);
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
    });
    await page.clock.runFor(80);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#board')).toBeFocused();
    const exited = await metrics(page);
    expectInView(exited['#board'], { width: 640, height: 360 }, exited['.site-header'].bottom);
    await expect(page.locator('#game-overlay')).toBeHidden();
    await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  });
});
