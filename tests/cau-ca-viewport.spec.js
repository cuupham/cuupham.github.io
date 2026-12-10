const { test, expect } = require('@playwright/test');

const path = '/games/cau-ca.html';
const record = 'tobirift:cau-ca:best';
const stats = ['#score', '#turns-left', '#fish-caught', '#best-score'];
const playing = ['#pond', '.cau-ca-float', '#round-status', '#cast', '.cau-ca-quick-tip', '.cau-ca-restart', '.game-fullscreen', ...stats];
const hud = page => ['#score', '#turns-left', '#fish-caught', '#best-score'].map(selector => page.locator(selector));

async function seed(page, fake = true) {
  await page.addInitScript(key => {
    Math.random = () => .1; // Common fish, bites on the second pass.
    localStorage.setItem(key, '35');
  }, record);
  if (fake) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
}

async function fitted(page, selectors) {
  const outside = await page.evaluate(list => {
    const topEdge = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    return list.flatMap(selector => {
      const el = document.querySelector(selector);
      if (!el) return [selector];
      const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
      return width && height && left >= -.5 && right <= innerWidth + .5 && top >= topEdge - .5 && bottom <= innerHeight + .5
        ? []
        : [`${selector}: ${[left, top, right, bottom].map(Math.round).join(', ')}; header ${topEdge}`];
    });
  }, selectors);
  expect(outside, 'pond, feedback and live controls all fit in the viewport').toEqual([]);
}

async function press(page, selector, touch, fx = .5, fy = .5) {
  const hit = await page.locator(selector).evaluate((el, [dx, dy]) => {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width * dx;
    const y = r.top + r.height * dy;
    return { x, y, visible: el.contains(document.elementFromPoint(x, y)) };
  }, [fx, fy]);
  expect(hit.visible, selector).toBe(true);
  if (touch) await page.touchscreen.tap(hit.x, hit.y);
  else await page.mouse.click(hit.x, hit.y);
}

async function libraryTextFits(page, selector = '.game-toolbar-library') {
  const fits = await page.locator(selector).evaluate(el => {
    const button = el.getBoundingClientRect();
    const label = document.createRange();
    label.selectNodeContents(el);
    const lines = [...label.getClientRects()].filter(rect => rect.width > 0);
    return lines.length > 0 && lines.every(rect =>
      rect.left >= button.left + 1 && rect.right <= button.right - 1 &&
      rect.top >= button.top && rect.bottom <= button.bottom);
  });
  expect(fits, 'the complete library label remains inside its button').toBe(true);
}

async function verifyPond(page, width) {
  const box = await page.locator('#pond').boundingBox();
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(1);
  expect(box.width).toBeGreaterThanOrEqual(width === 1560 ? 675 : width === 640 ? 350 : 288);
  const exposed = await page.locator('#pond').evaluate(pond => {
    const { x, y, width, height } = pond.getBoundingClientRect();
    return [.05, .5, .95].every(fx => [.02, .5, .97].every(fy =>
      pond.contains(document.elementFromPoint(x + width * fx, y + height * fy))));
  });
  expect(exposed, 'the entire lake, including its approach and shore, is unobscured and hittable').toBe(true);
  return box;
}

for (const [width, height, colorScheme] of [
  [320, 640, 'light'], [320, 700, 'dark'], [390, 844, 'light'], [568, 320, 'dark'],
  [640, 360, 'light'], [640, 497, 'dark'], [800, 600, 'light'], [844, 390, 'dark'],
  [895, 570, 'light'], [896, 510, 'light'], [896, 512, 'dark'], [896, 525, 'light'], [896, 570, 'dark'],
  [1024, 600, 'light'], [1280, 600, 'dark'], [1560, 918, 'dark'],
]) {
  const touch = width < 1000;
  test.describe(`Câu cá ${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    test('shows all HUD stats, catches and misses, finishes ten turns and replays without scrolling', async ({ page }) => {
      await seed(page);
      await page.goto(path);
      await expect(page.locator('#start')).toBeEnabled();
      await fitted(page, ['#game-title', '#pond', '#start', '#cast', '.game-guide-link', '.cau-ca-quick-tip', '.game-fullscreen', ...stats]);
      await libraryTextFits(page);
      const category = page.locator('.cau-ca-game').getByRole('link', { name: 'Phản xạ', exact: true });
      await expect(category).toHaveAttribute('href', '/games/?cat=Ph%E1%BA%A3n+x%E1%BA%A1#game-library-title');
      await expect(page.locator('.game-guide-link')).toHaveAttribute('href', '#game-guide');
      const readyBox = await page.locator('#pond').boundingBox();
      const [score, turns, caught, best] = hud(page);
      const pond = page.locator('#pond');
      const status = page.locator('#round-status');

      await press(page, '#start', touch);
      await expect(page.locator('#cast')).toBeFocused();
      await expect(turns).toHaveText('10');
      await expect(best).toHaveText('35');
      await expect(status).toHaveText('Cá thường · Chờ cá cắn câu');
      await fitted(page, playing);
      expect(await verifyPond(page, width)).toEqual(readyBox);
      const action = await page.locator('#cast').boundingBox();
      expect(action.height).toBeGreaterThanOrEqual(48);
      expect(action.y - readyBox.y - readyBox.height).toBeLessThanOrEqual(12);
      const floatWaiting = await page.locator('.cau-ca-float').boundingBox();

      await page.clock.runFor(3449);
      await expect(pond).toHaveAttribute('data-phase', 'swimming');
      await page.clock.runFor(1);
      await expect(status).toHaveText('Cá cắn câu!');
      await expect(pond).toHaveAttribute('data-phase', 'bite');
      const floatBite = await page.locator('.cau-ca-float').boundingBox();
      expect(floatBite.y).toBeGreaterThan(floatWaiting.y + 15);
      await fitted(page, playing);
      if (!touch) await page.keyboard.press('Space');
      else if (width <= 390) await press(page, '#cast', true);
      else await press(page, '#pond', true, .48, .52);
      await expect(status).toHaveText('Cá thường! +10 điểm');
      await expect(score).toHaveText('10');
      await expect(caught).toHaveText('1');
      await expect(turns).toHaveText('9');
      await expect(best).toHaveText('35');

      await page.clock.runFor(850);
      await press(page, '#cast', touch); // Early cast spends one turn, even without a bite.
      await expect(status).toHaveText('Câu sớm! Mất lượt.');
      await expect(turns).toHaveText('8');
      await page.clock.runFor(850 + 3090);
      await expect(status).toHaveText('Cá cắn câu!');
      await page.clock.runFor(869);
      await expect(pond).toHaveAttribute('data-phase', 'bite');
      await page.clock.runFor(1);
      await expect(status).toHaveText('Cá đã thoát! Mất lượt.');
      await expect(turns).toHaveText('7');

      for (let completed = 3; completed < 10; completed++) {
        await page.clock.runFor(850 + 1.5 * (2300 - 120 * completed));
        await expect(pond).toHaveAttribute('data-phase', 'bite');
        if (!touch && completed === 3) {
          await expect(page.locator('#cast')).toBeFocused();
          await page.keyboard.press('Enter');
        } else {
          await press(page, '#cast', touch);
        }
      }
      await expect(pond).toHaveAttribute('data-phase', 'finished');
      await expect(turns).toHaveText('0');
      await expect(score).toHaveText('80');
      await expect(caught).toHaveText('8');
      await expect(best).toHaveText('80');
      await expect(page.locator('#game-status')).toHaveText('Hết 10 lượt!');
      await expect(page.locator('#game-summary')).toHaveText('80 điểm · Kỷ lục 80 điểm. Cá thường 8 · Cá vàng 0 · Cá hiếm 0.');
      await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(page.locator('#start')).toBeFocused();
      await fitted(page, ['#start', '#game-status', '#game-summary', '[data-game-next]', '.game-fullscreen', ...stats]);
      await expect(page.locator('.game-end-record')).toBeHidden();
      await expect(page.locator('.game-toolbar-library')).toBeHidden();
      await libraryTextFits(page, '.game-end-links a:last-child');
      const resultFit = await page.locator('#game-overlay').evaluate(overlay =>
        overlay.scrollHeight <= overlay.clientHeight + 1 &&
        [...overlay.querySelectorAll('.game-end-links > a')].every(link => {
          const box = link.getBoundingClientRect();
          return box.height >= 44 && link.contains(document.elementFromPoint(box.x + box.width / 2, box.bottom - 2));
        }));
      expect(resultFit, 'both result links fit and receive input in the pond without internal scrolling').toBe(true);
      expect(await page.evaluate(key => localStorage.getItem(key), record)).toBe('80');

      await press(page, '#start', touch);
      await expect(turns).toHaveText('10');
      await expect(score).toHaveText('0');
      await expect(caught).toHaveText('0');
      await expect(best).toHaveText('80');
      await fitted(page, playing);
      expect(await verifyPond(page, width)).toEqual(readyBox);

      // An in-round replay cancels the previous bite timer.
      await page.clock.runFor(1000);
      await press(page, '.cau-ca-restart', touch);
      await expect(page.locator('#cast')).toBeFocused();
      await page.clock.runFor(2450);
      await expect(pond).toHaveAttribute('data-phase', 'swimming');
      await page.clock.runFor(1000);
      await expect(pond).toHaveAttribute('data-phase', 'bite');
      expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth])).toEqual([0, width]);
    });
  });
}

test.describe('Câu cá short landscape interactions', () => {
  test.use({ viewport: { width: 640, height: 360 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('catches a natural browser-timed bite with the pond after the float sinks', async ({ page }) => {
    await seed(page, false);
    await page.goto(path);
    await press(page, '#start', true);
    await expect(page.locator('#pond')).toHaveAttribute('data-phase', 'swimming');
    await page.locator('#pond[data-phase="bite"]').waitFor({ timeout: 6000 });
    await expect(page.locator('#round-status')).toHaveText('Cá cắn câu!');
    await fitted(page, playing);
    await press(page, '#pond', true, .5, .42);
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#turns-left')).toHaveText('9');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('late shared controls gate Start, preserve play history, and wire the restart', async ({ page }) => {
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route(url => url.pathname === '/src/features/shared/game-common.js', async request => {
      await pending;
      await request.continue();
    });
    const controllerFetched = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/src/pages/cau-ca.js' && response.ok());
    try {
      await page.goto(path, { waitUntil: 'commit' });
      await controllerFetched;
      // The entry script itself is not held. Read the local style before testing the fallback,
      // independently of the pending shared dependency and stylesheet arrival order.
      await expect(page.locator('#pond')).toHaveCSS('min-height', '220px');
      await expect(page.locator('#start')).toBeDisabled();
      await expect(page.locator('#game-status')).toHaveText('Đang tải hồ câu…');
      expect(await page.evaluate(() => localStorage.getItem('tobirift-cau-ca-last-played'))).toBeNull();
      await fitted(page, ['#start', '#pond', '#cast', '.cau-ca-guide-fallback', '.game-meta .game-category-link', ...stats]);
      await expect(page.locator('.game-meta .game-category-link')).toHaveAttribute('href', '/games/?cat=Ph%E1%BA%A3n+x%E1%BA%A1#game-library-title');
      await press(page, '.cau-ca-guide-fallback', true);
      await expect(page.locator('#game-hint')).toBeFocused();
    } finally {
      release();
    }
    await expect(page.locator('#start')).toBeEnabled();
    await expect(page.locator('#game-status')).toHaveText('Sẵn sàng câu cá?');
    await expect(page.locator('.cau-ca-guide-fallback')).toBeHidden();
    await expect(page.locator('.game-guide-link')).toHaveCount(1);
    // Return from reading the fallback to the game before tapping the now-enabled Start.
    await page.evaluate(() => scrollTo(0, 0));
    await press(page, '#start', true);
    await expect(page.locator('#cast')).toBeFocused();
    expect(Number(await page.evaluate(() => localStorage.getItem('tobirift-cau-ca-last-played')))).toBeGreaterThan(0);
    await press(page, '#cast', true);
    await expect(page.locator('#turns-left')).toHaveText('9');
    await press(page, '.cau-ca-restart', true);
    await expect(page.locator('#turns-left')).toHaveText('10');
    await expect(page.locator('#cast')).toBeFocused();
  });

  test('the active Cách chơi shortcut focuses the full guide without stopping the game prematurely', async ({ page }) => {
    await seed(page);
    await page.goto(path);
    await press(page, '#start', true);
    await press(page, '.game-guide-link', true);
    await expect(page).toHaveURL(/#game-guide$/);
    await expect(page.locator('#game-guide')).toBeFocused();
    await expect(page.locator('#game-guide')).toContainText('chạm mặt nước');
    await page.clock.runFor(3450);
    await expect(page.locator('#round-status')).toHaveText('Cá cắn câu!');
  });

  test('real fullscreen keeps the centered pond and native keyboard cast', async ({ page }) => {
    await seed(page);
    await page.goto(path);
    await press(page, '.game-fullscreen', true);
    await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
    await press(page, '#start', true);
    await fitted(page, playing);
    await verifyPond(page, 640);
    await page.clock.runFor(3450);
    await page.keyboard.press('Space');
    await expect(page.locator('#score')).toHaveText('10');
    await press(page, '.game-fullscreen', true);
    await expect(page.getByRole('button', { name: 'Toàn màn hình' })).toBeVisible();
    await fitted(page, playing);
    await verifyPond(page, 640);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});
