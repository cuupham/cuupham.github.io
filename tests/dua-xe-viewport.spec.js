const { test, expect } = require('@playwright/test');

const path = '/games/dua-xe.html';
const recordKey = 'tobirift-dua-xe-best';
const left = '[data-lane-step="-1"]';
const right = '[data-lane-step="1"]';
const pause = '[data-lane-pause]';
const live = ['#board', '[data-lane-status]', left, right, pause, '#score', '#coins', '#best-score'];

async function seed(page) {
  await page.addInitScript(key => {
    Math.random = () => .5; // Center obstacle; its coin is on the left.
    localStorage.setItem(key, '1');
  }, recordKey);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

async function view(page, selectors) {
  const failures = await page.evaluate(list => {
    const sticky = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    return list.flatMap(selector => {
      const el = document.querySelector(selector);
      if (!el) return [selector];
      const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
      return width && height && left >= -.5 && right <= innerWidth + .5 && top >= sticky - .5 &&
        bottom <= innerHeight + .5
        ? []
        : [`${selector}: ${[left, top, right, bottom].map(Math.round).join(', ')}; header ${sticky}`];
    });
  }, selectors);
  expect(failures, 'all essential race targets are above the fold').toEqual([]);
}

async function press(page, selector, touch, fx = .5, fy = .5) {
  const p = await page.locator(selector).evaluate((element, [xPart, yPart]) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const cx = x + width * xPart;
    const cy = y + height * yPart;
    return { x: cx, y: cy, hit: element.contains(document.elementFromPoint(cx, cy)) };
  }, [fx, fy]);
  expect(p.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

async function exposedRoad(page) {
  expect(await page.locator('#board').evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    // Sample all three lanes at the approach, center, and player area.
    return [3 / 12, 6 / 12, 9 / 12].every(lane => [3, height * .5, height - 3].every(offset =>
      document.elementFromPoint(x + width * lane, y + offset) === el));
  })).toBe(true);
}

for (const [width, height, colorScheme] of [
  [320, 640, 'light'], [320, 700, 'dark'], [390, 844, 'light'], [568, 320, 'dark'], [640, 360, 'light'],
  [640, 495, 'dark'], [640, 497, 'light'], [768, 525, 'dark'], [800, 600, 'light'],
  [844, 390, 'dark'], [895, 570, 'light'], [896, 570, 'dark'], [1560, 918, 'dark'],
]) {
  const touch = width < 1000;
  test.describe(`${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    test('opens, drives, pauses, collects a coin, crashes and replays without scrolling', async ({ page }) => {
      await seed(page);
      await page.goto(path);
      await expect(page.locator('#start')).toBeEnabled();
      await view(page, ['#game-title', '#race-mode', '#start', '.game-guide-link', '.game-fullscreen', ...live]);
      const category = page.locator('.dua-xe').getByRole('link', { name: 'Phản xạ', exact: true });
      await expect(category).toHaveCount(1);
      await expect(category).toHaveAttribute('href', '/games/?cat=Ph%E1%BA%A3n+x%E1%BA%A1#game-library-title');
      await expect(page.locator('.game-guide-link')).toHaveAttribute('href', '#game-guide');

      const field = await page.locator('#board').boundingBox();
      expect(field.width).toBeGreaterThanOrEqual(width === 568 ? 200 : touch ? 218 : 480);
      expect(Math.abs(field.x + field.width / 2 - width / 2)).toBeLessThan(1);
      expect(Math.abs(field.height / field.width - 7 / 6)).toBeLessThan(.002);
      expect(await page.locator('#board').evaluate(el => [el.width, el.height])).toEqual([384, 448]);
      const sizes = await page.locator('.dua-xe-controls button').evaluateAll(list => list.map(el => {
        const { width, height } = el.getBoundingClientRect();
        return [width, height];
      }));
      expect(sizes.every(([w, h]) => w >= 44 && h >= 44)).toBe(true);
      expect(Math.max(...sizes.map(([w]) => w)) - Math.min(...sizes.map(([w]) => w))).toBeLessThan(.5);

      await press(page, '#start', touch);
      await expect(page.locator('[data-lane-status]')).toHaveText('Làn 2/3');
      await expect(page.locator('#race-mode')).toBeDisabled();
      await view(page, live);
      await exposedRoad(page);
      await press(page, left, touch);
      await expect(page.locator('[data-lane-status]')).toHaveText('Làn 1/3');
      await page.clock.runFor(240);
      const score = page.locator('#score');
      const beforePause = Number(await score.textContent());
      expect(beforePause).toBeGreaterThan(0);
      await press(page, pause, touch);
      await expect(page.locator('#resume-race')).toBeFocused();
      await expect(page.locator(left)).toBeDisabled();
      await view(page, ['#resume-race', '#score', '#coins', pause]);
      await page.clock.runFor(600);
      await expect(score).toHaveText(String(beforePause));
      await press(page, '#resume-race', touch);
      await exposedRoad(page);

      // Test the original native touch/mouse mapping at the top of the third lane.
      await press(page, '#board', touch, .75, .045);
      await expect(page.locator('[data-lane-status]')).toHaveText('Làn 3/3');
      await page.keyboard.press('a');
      await expect(page.locator('[data-lane-status]')).toHaveText('Làn 2/3');
      await press(page, left, touch);
      await page.clock.runFor(1650);
      await expect(page.locator('#coins')).toHaveText('1');
      expect(Number(await score.textContent())).toBeGreaterThan(25);
      await press(page, right, touch);
      await page.clock.runFor(1550);
      await expect(page.locator('#game-status')).toContainText('Va chạm!');
      await expect(page.locator('#race-mode')).toBeEnabled();
      expect(Number(await page.evaluate(key => localStorage.getItem(key), recordKey))).toBeGreaterThan(25);
      await view(page, ['#start', '#race-mode', '#score', '#best-score']);
      await press(page, '#start', touch);
      await expect(score).toHaveText('0');
      await expect(page.locator('#coins')).toHaveText('0');
      await view(page, live);
      await exposedRoad(page);
      expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth])).toEqual([0, width]);
    });
  });
}

test.describe('640×360 touch mode and startup', () => {
  test.use({ viewport: { width: 640, height: 360 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('practice still runs slower, crashes/replays normally, and preserves the classic record', async ({ page }) => {
    await seed(page);
    await page.goto(path);
    await page.locator('#race-mode').selectOption('practice');
    await press(page, '#start', true);
    await page.clock.runFor(1800);
    await view(page, live);
    await expect(page.locator('#start')).toBeHidden();
    await page.clock.runFor(1800);
    await expect(page.locator('#game-status')).toContainText('không ghi kỷ lục');
    expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('1');
    await view(page, ['#start', '#score', '#race-mode']);
    await page.locator('#race-mode').selectOption('classic');
    await press(page, '#start', true);
    await page.clock.runFor(1800);
    await expect(page.locator('#game-status')).toContainText('Va chạm!');
    expect(Number(await page.evaluate(key => localStorage.getItem(key), recordKey))).toBeGreaterThan(1);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('slow shared module leaves native Start disabled with a working category and fallback guide', async ({ page }) => {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    await page.route('**/src/features/shared/game-common.js', async route => {
      await wait;
      await route.continue();
    });
    try {
      await page.goto(path, { waitUntil: 'commit' });
      await expect(page.locator('#start')).toBeDisabled();
      await expect(page.locator('#game-status')).toHaveText('Đang tải đường đua…');
      await view(page, ['#start', '.dua-xe-guide-fallback', '.game-meta .game-category-link', ...live]);
      await expect(page.locator('.game-meta .game-category-link')).toHaveAttribute('href', '/games/?cat=Ph%E1%BA%A3n+x%E1%BA%A1#game-library-title');
      await press(page, '.dua-xe-guide-fallback', true);
      await expect(page).toHaveURL(/#race-guide-copy$/);
      await expect(page.locator('#race-guide-copy')).toBeFocused();
    } finally {
      release();
    }
    await expect(page.locator('#start')).toBeEnabled();
    await expect(page.locator('#game-status')).toHaveText('Sẵn sàng đua xe!');
    await expect(page.locator('.dua-xe-guide-fallback')).toBeHidden();
    await expect(page.locator('.game-guide-link')).toHaveCount(1);
    await expect(page.locator('.game-guide-link')).toHaveAttribute('href', '#game-guide');
  });
});

for (const [width, height, touch] of [[568, 320, true], [1560, 918, false]]) {
  test.describe(`fullscreen at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });

    test('fits the full road, controls and HUD and supports pause via P', async ({ page }) => {
      await seed(page);
      await page.goto(path);
      await press(page, '.game-fullscreen', touch);
      await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
      await view(page, ['#start', ...live]);
      await press(page, '#start', touch);
      await exposedRoad(page);
      await page.keyboard.press('ArrowLeft');
      await expect(page.locator('[data-lane-status]')).toHaveText('Làn 1/3');
      await page.keyboard.press('p');
      await expect(page.locator('#resume-race')).toBeFocused();
      await page.keyboard.press('p');
      await expect(page.locator('#resume-race')).toBeHidden();
      await press(page, '.game-fullscreen', touch);
      await expect(page.getByRole('button', { name: 'Toàn màn hình' })).toBeVisible();
      await view(page, live);
      await exposedRoad(page);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  });
}
