const { test, expect, chromium } = require('@playwright/test');

const key = 'tobirift:nem-phi-tieu:best';
const fits = [
  [320, 700, 256, 144], [390, 844, 326, 176], [640, 360, 512, 208],
  [844, 390, 512, 208], [1560, 918, 608, 208],
];
const visibleSelectors = [
  '#dartboard', '#score', '#throws-left', '#bullseyes', '#best-score', '#round-result',
  '#ring-legend', '#game-guide', '#game-hint', '.game-toolbar',
];

async function open(page, theme, best = 0) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(({ key, best }) => {
    if (best) localStorage.setItem(key, String(best));
    // Read actual drawing calls, not production geometry/state.
    const context = CanvasRenderingContext2D.prototype;
    const clearRect = context.clearRect;
    const arc = context.arc;
    context.clearRect = function (x, y, width, height) {
      if (this.canvas.id === 'dartboard') window.dartPicture = { width, height, rings: [] };
      return clearRect.apply(this, arguments);
    };
    context.arc = function (x, y, radius) {
      if (this.canvas.id === 'dartboard') window.dartPicture.rings.push({ x, y, radius });
      return arc.apply(this, arguments);
    };
  }, { key, best });
  await page.goto('/games/nem-phi-tieu.html');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('main')).toHaveClass(/is-visible/);
}

async function installFrameStep(page) {
  await page.evaluate(() => {
    let next = 0;
    const frames = new Map();
    window.requestAnimationFrame = callback => (frames.set(++next, callback), next);
    window.cancelAnimationFrame = id => frames.delete(id);
    window.dartFrame = () => {
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach(callback => callback(performance.now()));
    };
  });
}

async function visible(page, selectors = visibleSelectors) {
  const dims = await page.evaluate(selectors => ({
    window: [scrollX, scrollY, innerWidth, innerHeight],
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: document.fullscreenElement?.clientWidth ?? document.documentElement.clientWidth,
    header: document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom,
    boxes: Object.fromEntries(selectors.map(selector =>
      [selector, document.querySelector(selector).getBoundingClientRect().toJSON()])),
  }), selectors);
  expect(dims.window.slice(0, 2)).toEqual([0, 0]);
  expect(dims.scrollWidth).toBeLessThanOrEqual(dims.viewportWidth);
  for (const [selector, box] of Object.entries(dims.boxes)) {
    expect(box.width, selector).toBeGreaterThan(0);
    expect(box.height, selector).toBeGreaterThan(0);
    expect(box.x, selector).toBeGreaterThanOrEqual(0);
    expect(box.top, selector).toBeGreaterThanOrEqual(dims.header - 1);
    expect(box.right, selector).toBeLessThanOrEqual(dims.viewportWidth + 1);
    expect(box.bottom, selector).toBeLessThanOrEqual(dims.window[3] + 1);
  }
  return dims.boxes;
}

async function rawTarget(page, selector) {
  await visible(page, [selector]);
  const { width, height, points } = await page.locator(selector).evaluate(element => {
    const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
    const x = (left + right) / 2;
    const y = (top + bottom) / 2;
    const points = [[x, y], [left + 4, y], [right - 4, y], [x, top + 4], [x, bottom - 4]]
      .map(([x, y]) => ({ x, y, hit: element.contains(document.elementFromPoint(x, y)) }));
    return { width, height, points };
  });
  expect(width, selector).toBeGreaterThanOrEqual(44);
  expect(height, selector).toBeGreaterThanOrEqual(44);
  expect(points.every(point => point.hit), selector).toBe(true);
  return points;
}

async function press(page, selector, touch, edge = 0) {
  const { x, y } = (await rawTarget(page, selector))[edge];
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function picture(page) {
  return page.evaluate(() => window.dartPicture);
}

function scaleFromDrawing(view) {
  const center = view.width / 2;
  return view.rings[0].radius / (2 * Math.abs(view.rings[0].x - center));
}

async function pose(page, used, target, ratio) {
  const speed = .38 + used * .058;
  const elapsed = Math.round((.5 - target * ratio) / speed * 1000);
  await page.clock.runFor(elapsed);
  await page.evaluate(() => window.dartFrame());
  const view = await picture(page);
  const [outer] = view.rings;
  const direction = used % 2 === 0 ? 1 : -1;
  expect((view.width / 2 - outer.x) / outer.radius).toBeCloseTo(target * direction, 2);
}

async function capture(page, size, theme, state) {
  if (!process.env.TOBI_DART_CAPTURE) return;
  const path = `/tmp/tobi-nem-phi-tieu-${size}-${theme}-${state}`;
  await page.screenshot({ path: `${path}.png` });
  const extra = state === 'ready' || state === 'result' ? ['#start'] : ['#throw'];
  const measurements = await visible(page, [...visibleSelectors, ...extra]);
  require('node:fs').writeFileSync(`${path}.json`, JSON.stringify({
    metrics: measurements, picture: await picture(page),
    verdict: await page.locator('#round-result').textContent(),
  }));
}

for (const [width, height, legacyWidth, legacyHeight] of fits) {
  test.describe(`Ném phi tiêu ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1000, isMobile: width < 1000 });
    for (const theme of ['light', 'dark']) {
      test(`${theme}: whole canvas, controls and results fit through all ten real throws`, async ({ page }) => {
        await open(page, theme, 250);
        await installFrameStep(page);
        const touch = width < 1000;
        const ready = await visible(page);
        const status = page.locator('#round-result');
        const throwControl = page.locator('#throw');
        await expect(page.locator('#ring-legend li')).toHaveText(['Tâm 100', '50', '25', '10']);
        await expect(throwControl).toBeHidden();
        await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(0);
        await capture(page, width, theme, 'ready');
        if (width === 1560) {
          const canvas = ready['#dartboard'];
          expect(canvas.width).toBeGreaterThanOrEqual(740);
          expect(canvas.height).toBeGreaterThanOrEqual(320);
          expect(canvas.x + canvas.width / 2).toBeCloseTo(width / 2, 0);
        }
        await press(page, '#start', touch);
        await expect(throwControl).toBeFocused();
        await rawTarget(page, '#throw');
        await rawTarget(page, '#dartboard');
        const initial = await picture(page);
        const radius = Math.min(legacyHeight * .33, legacyWidth * .18);
        const legacyRatio = radius / (legacyWidth - 2 * (radius + 8));
        const ratio = scaleFromDrawing(initial);
        expect(ratio).toBeCloseTo(legacyRatio, 7);
        expect(initial.rings[0].y).toBe(initial.height / 2);
        expect(initial.rings).toHaveLength(4);
        [1, .72, .45, .20].forEach((expected, index) => {
          expect(initial.rings[index].radius / initial.rings[0].radius).toBeCloseTo(expected, 12);
        });
        expect((await visible(page))['#dartboard']).toEqual(ready['#dartboard']);
        await capture(page, width, theme, 'play');

        const q = [1.22, .855, .585, .325, 0];
        const scores = [0, 10, 25, 50, 100];
        let total = 0;
        for (let used = 0; used < 10; used++) {
          const i = used % 5;
          await pose(page, used, q[i], ratio);
          // Deliberately tap the far canvas edge, not the rendered center.
          if (used % 3 === 0) await press(page, '#dartboard', touch, used % 2 === 0 ? 1 : 2);
          else if (used % 3 === 1 && used !== 1) await press(page, '#throw', touch);
          else await page.keyboard.press('Space');
          total += scores[i];
          await expect(page.locator('#throws-left')).toHaveText(String(9 - used));
          await expect(page.locator('#score')).toHaveText(String(total));
          await expect(page.locator('#bullseyes')).toHaveText(String(Math.floor((used + 1) / 5)));
          await expect(status).toHaveText(`${i === 0 ? 'Trượt' : i === 4 ? 'Trúng tâm' : 'Trúng bia'} · ${scores[i]} điểm`);
          await expect(throwControl).toHaveAttribute('aria-disabled', 'true');
          await visible(page);
          if (used < 5) await capture(page, width, theme, `score-${scores[i]}`);
          await page.clock.runFor(749);
          if (used === 0) {
            await press(page, '#dartboard', touch, 2);
            await expect(throwControl).toBeFocused();
          } else await page.keyboard.press('Space');
          await expect(throwControl).toHaveAttribute('aria-disabled', 'true');
          await expect(page.locator('#throws-left')).toHaveText(String(9 - used));
          await page.clock.runFor(1);
          if (used < 9) await expect(throwControl).not.toHaveAttribute('aria-disabled', 'true');
        }

        await expect(page.locator('#start')).toBeFocused();
        await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
        await expect(page.locator('#game-summary')).toHaveText('Tổng điểm: 370 · Trúng tâm: 2');
        await expect(page.locator('.game-end-record')).toHaveText('Kỷ lục: 370');
        await expect(status).toHaveText('Trúng tâm · 100 điểm');
        expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('370');
        await rawTarget(page, '[data-game-next]');
        await capture(page, width, theme, 'result');
        await press(page, '#start', touch);
        await expect(page.locator('#throws-left')).toHaveText('10');
        await expect(page.locator('#score')).toHaveText('0');
        await expect(page.locator('#bullseyes')).toHaveText('0');
        await expect(page.locator('#best-score')).toHaveText('370');
        await expect(status).toHaveText('Canh bia qua tâm ngắm!');
        await capture(page, width, theme, 'replay');
      });
    }
  });
}

test('idle never spends an attempt, and 750ms feedback ends without stealing externally focused controls', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page, 'light');
  await press(page, '#start', false);
  // Native requestAnimationFrame (with virtual time), no injected movement.
  const seen = (await picture(page)).rings[0].x;
  await page.clock.runFor(12000);
  expect((await picture(page)).rings[0].x).not.toBe(seen);
  await expect(page.locator('#throws-left')).toHaveText('10');
  await expect(page.locator('#round-result')).toHaveText('Canh bia qua tâm ngắm!');

  for (let count = 9; count >= 0; count--) {
    await press(page, '#throw', false);
    await expect(page.locator('#throws-left')).toHaveText(String(count));
    if (count > 0) await page.clock.runFor(750);
  }
  const external = page.locator('.theme-toggle');
  for (let i = 0; i < 14 && !await external.evaluate(el => el === document.activeElement); i++) {
    await page.keyboard.press('Shift+Tab');
  }
  await expect(external).toBeFocused();
  await page.clock.runFor(749);
  await expect(page.locator('#start')).toBeHidden();
  await page.clock.runFor(1);
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await expect(external).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#throws-left')).toHaveText('0');
  await visible(page);
});

test('native fullscreen and responsive resize preserve rendered aim and normalized ring success', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page, 'dark');
  await installFrameStep(page);
  await press(page, '#start', false);
  const ratio = scaleFromDrawing(await picture(page));
  await pose(page, 0, .325, ratio);
  const relative = view => (view.width / 2 - view.rings[0].x) / view.rings[0].radius;
  const q = relative(await picture(page));
  await press(page, '.game-fullscreen', false);
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.dataset.gameId)).toBe('nem-phi-tieu');
  await visible(page);
  expect(relative(await picture(page))).toBeCloseTo(q, 6);
  await press(page, '.game-fullscreen', false);
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(false);
  await page.setViewportSize({ width: 320, height: 700 });
  await visible(page);
  // Resize reflects the legacy mobile radius/rail, even mid-round, rather
  // than reinitializing the animated board or adopting an arbitrary ratio.
  const oldMobileRatio = 46.08 / 147.84;
  await expect.poll(async () => relative(await picture(page))).toBeCloseTo(q * ratio / oldMobileRatio, 5);
  await press(page, '#dartboard', false, 2);
  await expect(page.locator('#score')).toHaveText('100');
  await expect(page.locator('#throws-left')).toHaveText('9');
  await expect(page.locator('#round-result')).toHaveText('Trúng tâm · 100 điểm');
});

test('classic-scrollbar window and native fullscreen use their real client widths', async ({ baseURL }) => {
  const browser = await chromium.launch({
    headless: true,
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
  try {
    const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 }, isMobile: false });
    await open(page, 'light');
    await installFrameStep(page);
    const scrollbar = 'html { overflow-y: scroll; scrollbar-gutter: stable; } html::-webkit-scrollbar { width: 15px; }';
    const sheet = await page.addStyleTag({ content: scrollbar });
    const classic = await page.evaluate(() => ({
      outer: innerWidth,
      root: document.documentElement.clientWidth,
      body: document.body.clientWidth,
    }));
    expect(classic).toEqual({ outer: 390, root: 375, body: 375 });
    const logicalWidth = () => page.locator('.nem-phi-tieu-reference').evaluate(element => element.clientWidth);
    const ratio = width => {
      const radius = Math.min(176 * .33, width * .18);
      return radius / (width - 2 * (radius + 8));
    };
    await expect.poll(logicalWidth).toBe(311); // 375 - 32 shell gutter - 32 old canvas padding.
    await press(page, '#start', false);
    expect(scaleFromDrawing(await picture(page))).toBeCloseTo(ratio(311), 8);
    await press(page, '.game-fullscreen', false);
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.dataset.gameId)).toBe('nem-phi-tieu');
    const fullscreenWidth = await page.evaluate(() => document.fullscreenElement.clientWidth);
    await expect.poll(logicalWidth).toBe(fullscreenWidth - 64);
    expect(scaleFromDrawing(await picture(page))).toBeCloseTo(ratio(fullscreenWidth - 64), 8);
    await sheet.evaluate(style => { style.textContent = 'html { overflow-y: hidden; scrollbar-gutter: auto; }'; });
    await expect.poll(() => page.evaluate(() => document.fullscreenElement.clientWidth)).toBe(390);
    await expect.poll(logicalWidth).toBe(326);
    expect(scaleFromDrawing(await picture(page))).toBeCloseTo(ratio(326), 8);
    await press(page, '.game-fullscreen', false);
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    await sheet.evaluate((style, css) => { style.textContent = css; }, scrollbar);
    await expect.poll(logicalWidth).toBe(311);
    expect(scaleFromDrawing(await picture(page))).toBeCloseTo(ratio(311), 8);
    await expect(page.locator('#throws-left')).toHaveText('10');
  } finally {
    await browser.close();
  }
});
