const { test, expect } = require('@playwright/test');

const PATH = '/games/dao-vang.html';
const LEGACY_BEST = 'tobirift:dao-vang:best';
const CLASSIC_BEST = 'tobirift:dao-vang:classic:best';

const SCREENS = [
  { width: 1560, height: 918, minMine: 990 },
  { width: 2048, height: 780, minMine: 820 },
  { width: 390, height: 844, minMine: 300, touch: true },
  { width: 320, height: 700, minMine: 240, touch: true },
  { width: 844, height: 390, minMine: 330, minActiveMine: 440, touch: true },
  { width: 667, height: 375, minMine: 220, minActiveMine: 400, touch: true },
  { width: 640, height: 360, minMine: 220, minActiveMine: 380, touch: true },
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
  const headerBottom = await page.evaluate(() => document.fullscreenElement
    ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom);
  expect(box.y, `${selector} below the visible header`).toBeGreaterThanOrEqual(headerBottom);
  return box;
}

async function press(page, selector, touch, edge = false) {
  const element = page.locator(selector);
  await expect(element, selector).toBeEnabled();
  await fullBox(page, selector);
  const center = await element.evaluate((button, edge) => {
    const box = button.getBoundingClientRect();
    const x = box.left + (edge ? box.width - 6 : box.width / 2);
    const y = box.top + (edge ? box.height - 6 : box.height / 2);
    return { x, y, hit: button.contains(document.elementFromPoint(x, y)) };
  }, edge);
  // Unlike a locator click these coordinate events cannot hide an
  // off-screen control by automatically scrolling it into view.
  expect(center.hit, `${selector} receives the raw pointer`).toBe(true);
  await noScroll(page, `before ${selector}`);
  if (touch) await page.touchscreen.tap(center.x, center.y);
  else await page.mouse.click(center.x, center.y);
  await noScroll(page, `after ${selector}`);
}

async function testCanvas(page, { width, minMine }) {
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

async function testRails(page, screen) {
  const hud = await fullBox(page, '#play-area > #gold-mine-hud');
  const tools = await fullBox(page, '.game-toolbar');
  const canvas = await fullBox(page, '#gold-canvas');
  const actions = await fullBox(page, '#game-actions');
  const feedback = await fullBox(page, '#gold-event');
  expect(canvas.width).toBeGreaterThanOrEqual(screen.minActiveMine);
  expect(hud.width).toBeCloseTo(actions.width, 1);
  expect(hud.x + hud.width).toBeLessThan(canvas.x);
  expect(canvas.x + canvas.width).toBeLessThan(actions.x);
  expect(actions.x).toBeCloseTo(feedback.x, 1);
  expect(actions.y + actions.height).toBeLessThan(feedback.y);
  expect(tools.y + tools.height).toBeLessThan(hud.y);
  expect(tools.x).toBeGreaterThanOrEqual(hud.x - 1);
  expect(tools.x + tools.width).toBeLessThanOrEqual(hud.x + hud.width + 1);
  const targets = await page.locator('.game-toolbar > button, #game-actions > button').evaluateAll(buttons =>
    buttons.map(button => {
      const r = button.getBoundingClientRect();
      const hits = [[6,6],[r.width-6,6],[6,r.height-6],[r.width-6,r.height-6]].every(([x,y]) =>
        button.contains(document.elementFromPoint(r.left+x,r.top+y)));
      return { width: r.width, height: r.height, hits };
    }),
  );
  expect(targets).toHaveLength(6);
  for (const { width, height, hits } of targets) {
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    expect(hits).toBe(true);
  }
  return canvas;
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
      if (screen.minActiveMine) await testRails(page, screen);
      else {
        expect(Math.abs(hud.width - canvas.width)).toBeLessThanOrEqual(1);
        expect(Math.abs(hud.y + hud.height - canvas.y)).toBeLessThanOrEqual(1);
      }
      for (const stat of ['#level', '#score', '#target', '#time', '#dynamite-count']) await fullBox(page, stat);
      await expect(page.locator('#drop-hook')).toHaveAccessibleName('Thả móc');
      await expect(page.locator('#use-dynamite')).toBeDisabled();
      await press(page, '#drop-hook', touch, Boolean(screen.minActiveMine));
      await expect(page.locator('#drop-hook')).toHaveAttribute('data-reeling', '');
      await press(page, '#gold-pause', touch, Boolean(screen.minActiveMine));
      await expect(playArea).toHaveAttribute('data-phase', 'paused');
      if (screen.minActiveMine) expect(await testRails(page, screen)).toEqual(canvas);
      await fullBox(page, '#gold-opening-guide');
      const remaining = await timer.textContent();
      await page.clock.fastForward(4_000);
      await expect(timer).toHaveText(remaining);
      await expect(page.locator('#gold-resume')).toHaveAccessibleName('Tiếp tục');
      await press(page, '#gold-resume', touch, Boolean(screen.minActiveMine));
      await expect(playArea).toHaveAttribute('data-phase', 'playing');
      if (screen.minActiveMine) expect(await testRails(page, screen)).toEqual(canvas);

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

for (const width of [320, 640, 844, 1560]) {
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

for (const width of [640, 844]) {
  const screen = SCREENS.find(size => size.width === width);
  test.describe(`Gold Miner native fullscreen rails at ${width}×${screen.height}`, () => {
    test.use({ viewport: { width, height: screen.height }, isMobile: true, hasTouch: true });
    test('edge controls remain reachable, tab order stays intact, and fullscreen does not reset the mine', async ({ page }) => {
      await ready(page, 'light');
      await press(page, '#start', true);
      const original = await testRails(page, screen);
      await expect(page.locator('#drop-hook')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator('.game-fullscreen')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator('#gold-sound')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator('#gold-reset')).toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(page.locator('#drop-hook')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator('#gold-pause')).toBeFocused(); // Disabled TNT doesn't take Tab.
      await page.clock.runFor(1800);
      await expect(page.locator('#time')).toHaveText('59 giây');
      await press(page, '.game-fullscreen', true, true);
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => page.evaluate(() => document.fullscreenElement?.dataset.gameId)).toBe('dao-vang');
      const wider = await testRails(page, screen);
      expect(wider.width).toBeGreaterThanOrEqual(original.width - 1);
      await expect(page.locator('#time')).toHaveText('59 giây');
      await press(page, '.game-fullscreen', true, true);
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
      expect(await testRails(page, screen)).toEqual(original);
      await expect(page.locator('#time')).toHaveText('59 giây');
    });
  });
}

test.describe('Gold Miner short landscape at 640×320', () => {
  test.use({ viewport: { width: 640, height: 320 }, isMobile: true, hasTouch: true });
  test('the equal rails and complete board fit even near the minimum supported height', async ({ page }) => {
    await ready(page);
    // The existing extra-short opening has its own scroller. Use that
    // without moving the document; the active rail layout then fits whole.
    await page.locator('.gold-mine-overlay').evaluate(overlay => { overlay.scrollTop = overlay.scrollHeight; });
    await press(page, '#start', true);
    await testRails(page, { minActiveMine: 330 });
    await noScroll(page, 'whole low landscape view');
  });
});

for (const font of [20, 32]) {
  test(`Gold Miner enlarged ${font}px browser default falls back to scrollable, nonoverlapping controls`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: font } });
      await ready(page);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(`${font}px`);
      await page.locator('#start').click();
      await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
      const stage = page.locator('.game-stage');
      await expect(stage).toHaveCSS('display', 'flex');
      const { overflow, box, stats } = await stage.evaluate(el => {
        const get = e => e.getBoundingClientRect();
        const hull = get(el);
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          box: { left: hull.left, right: hull.right },
          stats: [...el.querySelectorAll('.gold-mine-hud .stat-chip > *')].map(e => {
            const range = document.createRange();
            range.selectNodeContents(e);
            const rect = range.getBoundingClientRect(), outer = get(e.closest('.stat-chip'));
            return { left: rect.left - outer.left, right: outer.right - rect.right };
          }),
        };
      });
      expect(overflow).toBe(0);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(640);
      expect(stats).toHaveLength(10);
      expect(stats.every(({ left, right }) => left >= -1 && right >= -1)).toBe(true);
      for (const selector of ['#drop-hook', '#gold-pause']) {
        const control = page.locator(selector);
        await control.evaluate(button => button.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await expect(control).toBeInViewport({ ratio: 1 });
        const bounds = await control.boundingBox();
        expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(44);
      }
    } finally {
      await cdp.detach();
    }
  });
}
