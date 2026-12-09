const { test, expect } = require('@playwright/test');

const bestKey = 'tobirift:chup-anh:best';
const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];

async function openGame(page, theme, { numbers = [.15], previous, paused = true, reduced = 'reduce' } = {}) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: reduced });
  await page.addInitScript(({ numbers: values, previous: best, key }) => {
    let next = 0;
    Math.random = () => values[next++ % values.length];
    if (best !== undefined) localStorage.setItem(key, String(best));
  }, { numbers, previous, key: bestKey });
  if (paused) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
  await page.goto('/games/chup-anh.html');
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#animal').evaluate(image => image.decode());
  await expect(page.locator('main')).toHaveClass(/is-visible/);
}

async function visible(page, ...selectors) {
  for (const selector of selectors) {
    const { bounds, size, scroll, headerBottom } = await page.locator(selector).evaluate(element => ({
      bounds: element.getBoundingClientRect().toJSON(),
      size: [innerWidth, innerHeight, document.documentElement.clientWidth],
      scroll: [scrollX, scrollY, document.documentElement.scrollWidth],
      headerBottom: document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom,
    }));
    expect(bounds.width, selector).toBeGreaterThan(0);
    expect(bounds.height, selector).toBeGreaterThan(0);
    expect(bounds.top, selector).toBeGreaterThanOrEqual(headerBottom - 1);
    expect(bounds.left, selector).toBeGreaterThanOrEqual(0);
    expect(bounds.right, selector).toBeLessThanOrEqual(size[2] + 1);
    expect(bounds.bottom, selector).toBeLessThanOrEqual(size[1] + 1);
    expect(scroll).toEqual([0, 0, size[0]]);
  }
}

async function rawTarget(page, selector) {
  await visible(page, selector);
  const { points, width, height } = await page.locator(selector).evaluate(element => {
    const { left, right, top, bottom, height, width } = element.getBoundingClientRect();
    const points = [[(right + left) / 2, (bottom + top) / 2], [left + 4, (bottom + top) / 2],
      [right - 4, (bottom + top) / 2], [(right + left) / 2, top + 4], [(right + left) / 2, bottom - 4]]
      .map(([x, y]) => ({ x, y, hits: element.contains(document.elementFromPoint(x, y)) }));
    return { points, width, height };
  });
  expect(width).toBeGreaterThanOrEqual(44);
  expect(height).toBeGreaterThanOrEqual(44);
  expect(points.every(point => point.hits), selector).toBe(true);
  return points[0];
}

async function input(page, selector, touch = false) {
  const { x, y } = await rawTarget(page, selector);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function capture(page, fit, theme, state) {
  if (process.env.TOBI_CHUP_ANH_CAPTURE) {
    const prefix = `/tmp/tobi-chup-anh-${fit}-${theme}-${state}`;
    await page.screenshot({ path: `${prefix}.png` });
    const measurements = await page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
      const node = document.querySelector(selector);
      return [selector, { text: node.textContent.trim(), rect: node.getBoundingClientRect().toJSON() }];
    })), [...always, '#start', '#capture', '#animal']);
    require('node:fs').writeFileSync(`${prefix}.json`, JSON.stringify(measurements));
  }
}

const always = ['#play-area', '.chup-anh-reticle', '#round', '#score', '#hits', '#best', '#game-status',
  '.game-toolbar', '#game-hint'];
const endLinks = ['[data-game-next]', '.game-end-links a[href="/games/"]'];
const result = ['#start', '#game-intro', '#game-summary', '.game-end-record', ...endLinks];

for (const [width, height] of sizes) {
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1000, isMobile: width < 1000 });
    for (const theme of ['light', 'dark']) {
      test(`${theme}: full opening, running, hit, miss, passed, result and replay without scroll`, async ({ page }) => {
        await openGame(page, theme, { previous: 8 });
        const status = page.locator('#game-status');
        await visible(page, ...always, '#start');
        await expect(page.locator('[data-game-restart]')).toBeHidden();
        await capture(page, width, theme, 'ready');
        const ready = await page.locator('#play-area').boundingBox();
        if (width === 1560) {
          expect(Math.abs(ready.x + ready.width / 2 - width / 2)).toBeLessThanOrEqual(1);
          expect(ready.width).toBeGreaterThanOrEqual(725);
          expect(ready.height).toBeGreaterThanOrEqual(400);
        }
        const touch = width < 1000;
        await input(page, '#start', touch);
        await expect(page.locator('#capture')).toBeFocused();
        await rawTarget(page, '[data-game-restart]');
        await expect(status).toHaveText('Canh tâm rồi chụp!');
        await visible(page, ...always, '#capture');
        expect(await page.locator('#play-area').boundingBox()).toEqual(ready);
        await page.clock.runFor(810);
        const animal = await page.locator('#animal').boundingBox();
        const reticle = await page.locator('.chup-anh-reticle').boundingBox();
        expect(Math.abs(animal.x + animal.width / 2 - reticle.x - reticle.width / 2)).toBeLessThan(8);
        expect(Math.abs(animal.y + animal.height / 2 - reticle.y - reticle.height / 2)).toBeLessThan(1);
        await capture(page, width, theme, 'aim');
        await input(page, '#capture', touch);
        await expect(status).toHaveText('Chụp trúng! +10 điểm');
        await expect(page.locator('#score')).toHaveText('10');
        await expect(page.locator('#hits')).toHaveText('1');
        await expect(page.locator('#capture')).toHaveAttribute('aria-disabled', 'true');
        await visible(page, ...always, '#capture');
        await capture(page, width, theme, 'hit');
        await page.keyboard.press('Enter');
        await expect(page.locator('#score')).toHaveText('10');

        await page.clock.runFor(1470);
        await expect(page.locator('#round')).toHaveText('2/10');
        await input(page, '#capture', touch);
        await expect(status).toHaveText('Chụp trượt!');
        await expect(page.locator('#score')).toHaveText('10');
        await visible(page, ...always, '#capture');
        await capture(page, width, theme, 'miss');

        await page.clock.runFor(2280);
        await expect(page.locator('#round')).toHaveText('3/10');
        await page.clock.runFor(1800);
        await expect(status).toHaveText('Chú thỏ đã chạy qua!');
        await expect(page.locator('#hits')).toHaveText('1');
        await visible(page, ...always, '#capture');
        await capture(page, width, theme, 'passed');

        await page.clock.runFor(7 * 2280 + 680);
        await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
        await expect(page.locator('#round')).toHaveText('10/10');
        await expect(page.locator('#game-summary')).toHaveText('Tổng điểm 10/100 · Lượt trúng 1/10');
        await expect(page.locator('#best')).toHaveText('10');
        expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('10');
        await expect(page.locator('#start')).toHaveText('Chơi lại');
        await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
        await expect(page.locator('#start')).toBeFocused();
        await visible(page, ...always, ...result);
        for (const link of endLinks) await rawTarget(page, link);
        await capture(page, width, theme, 'result');
        await input(page, '#start', touch);
        await expect(page.locator('#round')).toHaveText('1/10');
        await expect(page.locator('#score')).toHaveText('0');
        await expect(page.locator('#hits')).toHaveText('0');
        await expect(page.locator('#best')).toHaveText('10');
        await visible(page, ...always, '#capture');
        await capture(page, width, theme, 'replay');
      });
    }
  });
}

test('true flight duration and 650ms delay begin at the end of movement, both directions and no repeated shot', async ({ page }) => {
  // Pin game animation frames independently of the browser frame cadence. The
  // real shutter/keyboard and scheduler still run through the production page.
  await openGame(page, 'dark', { numbers: [.8, 0, .1, .9] });
  const frame = async (advance) => {
    await page.clock.runFor(advance);
    await page.evaluate(() => window.stepFlight());
  };
  await page.evaluate(() => {
    const frames = [];
    window.requestAnimationFrame = callback => frames.push(callback);
    window.stepFlight = () => frames.splice(0).forEach(callback => callback(performance.now()));
  });
  await input(page, '#start');
  const animal = page.locator('#animal');
  const round = page.locator('#round');
  const status = page.locator('#game-status');
  await expect(animal).toHaveAttribute('data-direction', 'left');
  expect(await animal.evaluate(el => parseFloat(el.style.left))).toBeCloseTo(114, 6);
  await frame(725);
  expect(await animal.evaluate(el => parseFloat(el.style.left))).toBeCloseTo(50, 6);
  await page.keyboard.press('Space');
  await expect(status).toHaveText('Chụp trúng! +10 điểm');
  await page.keyboard.press('Enter');
  await expect(page.locator('#hits')).toHaveText('1');
  await frame(724);
  expect(await animal.evaluate(el => parseFloat(el.style.left))).toBeGreaterThan(-14);
  await expect(round).toHaveText('1/10');
  await frame(1);
  expect(await animal.evaluate(el => parseFloat(el.style.left))).toBeCloseTo(-14, 6);
  await page.clock.runFor(649);
  await expect(round).toHaveText('1/10');
  await page.clock.runFor(1);
  await expect(round).toHaveText('2/10');
  await expect(animal).toHaveAttribute('data-direction', 'right');
  expect(await animal.evaluate(el => parseFloat(el.style.left))).toBeCloseTo(-14, 6);
  // Second duration is 1450 + .9*1100 = 2440. A frame at 2439 remains active.
  await frame(2439);
  await expect(status).toHaveText('Canh tâm rồi chụp!');
  await frame(1);
  await expect(status).toHaveText('Chú thỏ đã chạy qua!');
  expect(await animal.evaluate(el => parseFloat(el.style.left))).toBeCloseTo(114, 6);
  await page.clock.runFor(649);
  await expect(round).toHaveText('2/10');
  await page.clock.runFor(1);
  await expect(round).toHaveText('3/10');
  await expect(page.locator('#score')).toHaveText('10');
});

test('points follow the original ceil and cutoff, focus outside keeps Space/Enter after the automatic finish', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await openGame(page, 'light', { numbers: [.15, .5], previous: 42 });
  const status = page.locator('#game-status');
  await input(page, '#start');
  await page.clock.runFor(800); // x≈.372, ceil(10*(1-.128/.25)) = 5.
  await page.keyboard.press('Enter');
  await expect(status).toHaveText('Chụp trúng! +5 điểm');
  const external = page.locator('.theme-toggle');
  for (let attempt = 0; attempt < 14 && !await external.evaluate(el => el === document.activeElement); attempt++) {
    await page.keyboard.press('Shift+Tab');
  }
  await expect(external).toBeFocused();
  await page.clock.runFor(1920);
  await expect(page.locator('#round')).toHaveText('2/10');
  await page.keyboard.press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(status).toHaveText('Canh tâm rồi chụp!');
  await page.clock.runFor(10 * 2700);
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await expect(external).toBeFocused();
  await expect(page.locator('#best')).toHaveText('42');
  await expect(page.locator('#hits')).toHaveText('1');
  await expect(page.locator('#score')).toHaveText('5');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
});

test('raw shutter treats the quarter-width boundary as 0 outside and +1 just inside', async ({ page }) => {
  await openGame(page, 'dark', { numbers: [.1, 86 / 1100] });
  await page.evaluate(() => {
    const frames = [];
    window.requestAnimationFrame = callback => frames.push(callback);
    window.stepFlight = () => frames.splice(0).forEach(callback => callback(performance.now()));
  });
  const frame = async (elapsed) => {
    await page.clock.runFor(elapsed);
    await page.evaluate(() => window.stepFlight());
  };
  await input(page, '#start');
  await frame(468); // 39/128 of 1536ms: rabbit's center is x=.25.
  expect(await page.locator('#animal').evaluate(el => parseFloat(el.style.left))).toBeCloseTo(25, 6);
  await input(page, '#capture');
  await expect(page.locator('#game-status')).toHaveText('Chụp trượt!');
  await frame(1068);
  await page.clock.runFor(650);
  await frame(469);
  await input(page, '#capture');
  await expect(page.locator('#game-status')).toHaveText('Chụp trúng! +1 điểm');
  await expect(page.locator('#score')).toHaveText('1');
});

test('natural motion moves without synthetic frames and visibly ends before the next round', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await openGame(page, 'dark', { numbers: [0], paused: false });
  await page.evaluate(() => {
    const status = document.querySelector('#game-status');
    const round = document.querySelector('#round');
    const samples = window.flightSamples = {};
    document.querySelector('#start').addEventListener('click', () => {
      samples.start = performance.now();
    }, { capture: true });
    new MutationObserver(() => {
      if (status.dataset.verdict === 'passed') samples.passed ??= performance.now();
      if (round.value === '2/10') samples.second ??= performance.now();
    }).observe(status, { childList: true });
  });
  await input(page, '#start');
  await expect.poll(() => page.evaluate(() => parseFloat(document.querySelector('#animal').style.left)))
    .toBeGreaterThan(0);
  await expect(page.locator('#round')).toHaveText('2/10');
  const { start, passed, second } = await page.evaluate(() => window.flightSamples);
  expect(passed - start).toBeGreaterThanOrEqual(1449);
  expect(second - passed).toBeGreaterThanOrEqual(640);
  await visible(page, ...always, '#capture');
});

test('native fullscreen never resets or moves normalized travel; reduce suppresses only the shutter flash', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await openGame(page, 'dark');
  await input(page, '#start');
  await page.clock.runFor(810);
  const animal = page.locator('#animal');
  const current = await animal.evaluate(el => el.style.left);
  await input(page, '.game-fullscreen');
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.dataset.gameId)).toBe('chup-anh');
  await visible(page, ...always, '#capture');
  expect(await animal.evaluate(el => el.style.left)).toEqual(current);
  await input(page, '#capture');
  await expect(page.locator('#score')).toHaveText('10');
  const flash = page.locator('.chup-anh-viewfinder');
  expect(await flash.evaluate(el => getComputedStyle(el, '::after').animationName)).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect(await flash.evaluate(el => getComputedStyle(el, '::after').animationName)).toBe('chup-anh-flash');
  await input(page, '.game-fullscreen');
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBe(null);
  await visible(page, ...always, '#capture');
  await expect(page.locator('#round')).toHaveText('1/10');
  await expect(page.locator('#hits')).toHaveText('1');
});
