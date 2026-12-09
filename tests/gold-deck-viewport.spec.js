const { test, expect } = require('@playwright/test');

const PATH = '/games/dao-vang.html';
const LEGACY_BEST = 'tobirift:dao-vang:best';
const CLASSIC_BEST = 'tobirift:dao-vang:classic:best';

const SCREENS = [
  { width: 1560, height: 918, minMine: 990 },
  { width: 2048, height: 780, minMine: 820 },
  { width: 390, height: 844, minMine: 300, touch: true },
  { width: 320, height: 700, minMine: 240, touch: true },
  { width: 667, height: 375, minMine: 220, touch: true },
  { width: 640, height: 360, minMine: 220, touch: true },
];

async function ready(page, colorScheme = 'dark') {
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.addInitScript(({ oldKey, classicKey }) => {
    localStorage.setItem(oldKey, '99999');
    localStorage.setItem(classicKey, '1250');
    localStorage.setItem('tobirift:dao-vang:classic:sound', 'off');
    let seed = 271828;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  }, { oldKey: LEGACY_BEST, classicKey: CLASSIC_BEST });
  await page.goto(PATH);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('main[data-reveal]')).toHaveClass(/\bis-visible\b/);
  await expect(page.locator('#best')).toHaveText(/1[.,]250 \$/);
}

async function noScroll(page, label) {
  expect(await page.evaluate(() => [window.scrollX, window.scrollY]), label).toEqual([0, 0]);
}

async function fullBox(page, selector) {
  const element = page.locator(selector);
  await expect(element, selector).toBeInViewport({ ratio: 1 });
  const box = await element.boundingBox();
  const header = await page.locator('.site-header').boundingBox();
  expect(box.y, `${selector} below the visible header`).toBeGreaterThanOrEqual(header.y + header.height);
  return box;
}

async function press(page, selector, touch) {
  const element = page.locator(selector);
  await expect(element, selector).toBeEnabled();
  await fullBox(page, selector);
  const center = await element.evaluate(button => {
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    return { x, y, hit: button.contains(document.elementFromPoint(x, y)) };
  });
  // Unlike a locator click these coordinate events cannot hide an
  // off-screen control by automatically scrolling it into view.
  expect(center.hit, `${selector} receives the raw pointer`).toBe(true);
  await noScroll(page, `before ${selector}`);
  if (touch) await page.touchscreen.tap(center.x, center.y);
  else await page.mouse.click(center.x, center.y);
  await noScroll(page, `after ${selector}`);
}

async function testCanvas(page, { width, minMine, touch }) {
  const canvas = page.locator('#gold-canvas');
  expect(await canvas.evaluate(mine => Math.abs(mine.height - mine.width * 520 / 800)))
    .toBeLessThanOrEqual(1);
  const box = await fullBox(page, '#gold-canvas');
  expect(box.width).toBeGreaterThanOrEqual(minMine);
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs(box.height - box.width * 520 / 800)).toBeLessThanOrEqual(1);
  await noScroll(page, 'centered mine');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
}

async function testActionSizes(page) {
  const controls = ['#drop-hook', '#use-dynamite', '#gold-pause'];
  const boxes = await Promise.all(controls.map(selector => fullBox(page, selector)));
  for (const box of boxes) {
    expect(Math.min(box.height, box.width)).toBeGreaterThanOrEqual(44);
    expect(Math.abs(box.height - boxes[0].height)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.width - boxes[0].width)).toBeLessThanOrEqual(1);
  }
}

for (const screen of SCREENS) {
  const { width, height, touch = false } = screen;
  test.describe(`Gold Miner deck at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch });

    test('centers the full mine and enables native Start, Drop, Pause and Resume without scrolling', async ({ page }) => {
      await ready(page);
      const playArea = page.locator('#play-area');
      const timer = page.locator('#time');
      await expect(playArea).toHaveAttribute('data-phase', 'ready');
      await testCanvas(page, screen);
      await fullBox(page, '#gold-opening-guide');
      await expect(page.locator('#gold-opening-guide')).toContainText(/thả móc/i);
      await expect(page.locator('#gold-mine-hud')).toBeHidden();
      await expect(page.locator('#game-actions')).toBeHidden();
      await expect(page.locator('#best')).toBeHidden();
      await expect(page.locator('main')).not.toContainText('Mẹo trong mỏ');
      await expect(page.locator('#start')).toHaveAccessibleName('Bắt đầu');
      await press(page, '#start', touch);

      await expect(playArea).toHaveAttribute('data-phase', 'playing');
      await testCanvas(page, screen);
      await testActionSizes(page);
      const hud = await fullBox(page, '#play-area > #gold-mine-hud');
      const canvas = await fullBox(page, '#gold-canvas');
      expect(Math.abs(hud.width - canvas.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(hud.y + hud.height - canvas.y)).toBeLessThanOrEqual(1);
      for (const stat of ['#level', '#score', '#target', '#time', '#dynamite-count']) await fullBox(page, stat);
      await expect(page.locator('#drop-hook')).toHaveAccessibleName('Thả móc');
      await expect(page.locator('#use-dynamite')).toBeDisabled();
      await press(page, '#drop-hook', touch);
      await expect(page.locator('#drop-hook')).toHaveAttribute('data-reeling', '');
      await press(page, '#gold-pause', touch);
      await expect(playArea).toHaveAttribute('data-phase', 'paused');
      await fullBox(page, '#gold-opening-guide');
      const remaining = await timer.textContent();
      await page.clock.fastForward(4_000);
      await expect(timer).toHaveText(remaining);
      await expect(page.locator('#gold-resume')).toHaveAccessibleName('Tiếp tục');
      await press(page, '#gold-resume', touch);
      await expect(playArea).toHaveAttribute('data-phase', 'playing');

      if (touch) {
        // A single timed-out shot cannot meet the first mine's quota.
        // Use the native result control without automatic pointer scrolling.
        await page.clock.fastForward(60_100);
        await expect(playArea).toHaveAttribute('data-phase', 'over');
        await expect(page.locator('#start')).toHaveAccessibleName('Chơi lại');
        await expect(page.locator('.game-end-record')).toHaveText(/Kỷ lục máy này: 1[.,]250/);
        await press(page, '#start', true);
      } else {
        await press(page, '#gold-reset', false);
        await expect(playArea).toHaveAttribute('data-phase', 'ready');
        await press(page, '#start', false);
      }
      await expect(playArea).toHaveAttribute('data-phase', 'playing');
      await expect(timer).toHaveText('60 giây');
      await expect(page.locator('#level')).toHaveText('1');
      await expect(page.locator('#score')).toHaveText('0 $');
      await testCanvas(page, screen);
      expect(await page.evaluate(({ oldKey, classicKey }) => [
        localStorage.getItem(oldKey), localStorage.getItem(classicKey),
      ], { oldKey: LEGACY_BEST, classicKey: CLASSIC_BEST })).toEqual(['99999', '1250']);
    });
  });
}

for (const width of [320, 640, 1560]) {
  const { height, touch = false } = SCREENS.find(screen => screen.width === width);
  for (const theme of ['light', 'dark']) {
    test.describe(`Gold Miner HUD contrast at ${width}×${height}, ${theme}`, () => {
      test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch });

      test('all active HUD copy meets text contrast, including the urgent timer', async ({ page }) => {
        await ready(page, theme);
        await press(page, '#start', touch);
        const hud = page.locator('#gold-mine-hud');
        const timer = hud.locator('#time');
        const color = () => timer.evaluate(el => getComputedStyle(el).color);
        async function checkContrast() {
          const values = await hud.evaluate(el => {
            // Relative luminance in sRGB per WCAG 2.2, against the actual
            // mine panel, not the browser's light/dark document background.
            const luminance = css => css.match(/\d+/g).slice(0, 3).map(channel => {
              const n = Number(channel) / 255;
              return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
            }).reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0);
            return [...el.querySelectorAll('.stat-chip > :is(span, output)')].map(node => {
              const inkColor = getComputedStyle(node).color;
              // Find the nearest actual background (currently the dark panel).
              let background = getComputedStyle(node).backgroundColor;
              let layer = node;
              while (background === 'rgba(0, 0, 0, 0)' && layer.parentElement) {
                layer = layer.parentElement;
                background = getComputedStyle(layer).backgroundColor;
              }
              const ink = luminance(inkColor);
              const fill = luminance(background);
              return { field: node.id || node.textContent, ratio: (Math.max(ink, fill) + .05) / (Math.min(ink, fill) + .05) };
            });
          });
          expect(values).toHaveLength(10);
          for (const { field, ratio } of values) expect(ratio, field).toBeGreaterThanOrEqual(4.5);
        }

        await expect(timer).toHaveText('60 giây');
        const normalColor = await color();
        await checkContrast();
        await page.clock.fastForward(49_100);
        await expect(timer).toHaveText('11 giây');
        await expect(timer).not.toHaveAttribute('data-time-low');
        expect(await color()).toBe(normalColor);
        await page.clock.runFor(1_000);
        await expect(timer).toHaveText('10 giây');
        await expect(timer).toHaveAttribute('data-time-low', '');
        const urgentColor = await color();
        expect(urgentColor).not.toBe(normalColor);
        await checkContrast();
        await page.clock.runFor(5_000);
        for (let seconds = 5; seconds > 0; seconds--) {
          await expect(timer).toHaveText(`${seconds} giây`);
          await expect(timer).toHaveAttribute('data-time-low', '');
          expect(await color()).toBe(urgentColor);
          await checkContrast();
          await page.clock.runFor(1_000);
        }
        await expect(timer).toHaveText('0 giây');
        await expect(timer).not.toHaveAttribute('data-time-low');
        expect(await color()).toBe(normalColor);
        await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'over');
        await expect(hud).toBeHidden();
      });
    });
  }
}
