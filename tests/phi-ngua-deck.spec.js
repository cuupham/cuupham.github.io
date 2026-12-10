const { test, expect } = require('@playwright/test');

const path = '/games/phi-ngua.html';
const phase = '#play-area';
const storageKey = 'tobirift:phi-ngua:best';
const resultControls = [
  '#restart', '.game-end-links [data-game-next]', '.game-toolbar-library', '.game-fullscreen',
];
const raceItems = ['.phi-ngua-hud', '#track', '#speed-up', '#jump', '#rhythm', '#round-status'];

async function ready(page, startFrom = path) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(() => { Math.random = () => .5; });
  await page.goto(startFrom);
  if (startFrom !== path) {
    await page.locator(`.game-library a[href="${path}"], .game-list a[href="${path}"]`).first().click();
    await page.waitForURL(`**${path}`);
  }
  await page.evaluate(() => document.fonts.ready);
}

async function hit(page, selector, { full = true, safe = true } = {}) {
  return page.locator(selector).evaluate((element, options) => {
    const box = element.getBoundingClientRect();
    const header = document.querySelector('.site-header');
    const top = document.fullscreenElement ? 0 : header.getBoundingClientRect().bottom;
    const { innerWidth: w, innerHeight: h } = window;
    const points = [[box.x + box.width / 2, box.y + box.height / 2]];
    if (options.full) {
      const x1 = box.x + 4;
      const x2 = box.right - 4;
      const y1 = box.y + 4;
      const y2 = box.bottom - 4;
      points.push([x1, y1], [x1, y2], [x2, y1], [x2, y2]);
    }
    const hits = points.map(([x, y]) => element.contains(document.elementFromPoint(x, y)));
    const inView = box.width > 0 && box.height > 0 && box.left >= 0 && box.right <= w
      && box.top >= (options.safe ? top : 0) - .04 && box.bottom <= h + .04;
    return { x: points[0][0], y: points[0][1], w: box.width, h: box.height, top: box.top,
      bottom: box.bottom, left: box.left, right: box.right, header: top, hits, inView };
  }, { full, safe });
}

async function bounds(page, selectors) {
  const mapped = {};
  for (const selector of selectors) {
    mapped[selector] = await hit(page, selector);
    expect(mapped[selector].inView, selector).toBe(true);
    expect(mapped[selector].hits.every(Boolean), selector).toBe(true);
  }
  return mapped;
}

async function raw(page, selector, touch) {
  const [item] = Object.values(await bounds(page, [selector]));
  if (touch) await page.touchscreen.tap(item.x, item.y);
  else await page.mouse.click(item.x, item.y);
}

async function finished(page) {
  await expect(page.locator(phase)).toHaveAttribute('data-phase', 'finished');
  await expect(page.locator('#lives')).toHaveText('0');
  await expect(page.locator('#game-status')).toHaveText('Hết ván!');
  await expect(page.locator('#round-status')).toHaveClass('sr-only');
  await expect(page.getByRole('status').and(page.locator('#round-status'))).toContainText('Hết ván!');
  await expect(page.locator('#game-summary')).toHaveText(/Bạn đã chạy \d+ m và ghi \d+ điểm\./);
  const currentBest = Number.parseInt(await page.locator('#distance').textContent(), 10);
  await expect(page.locator('.game-end-record')).toBeHidden();
  await expect(page.locator('.phi-ngua-hud #best')).toHaveText(`${currentBest} m`);
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(String(currentBest));
  const overlay = await page.locator('#game-overlay').evaluate(element =>
    ({ height: element.clientHeight, scroll: element.scrollHeight, scrollTop: element.scrollTop }));
  expect(overlay.scrollTop).toBe(0);
  expect(overlay.scroll).toBeLessThanOrEqual(overlay.height + 1);
  await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
  return currentBest;
}

async function equalToolRow(page, partner) {
  const library = '.game-toolbar-library';
  const boxes = await bounds(page, [library, partner]);
  const [first, second] = [boxes[library], boxes[partner]];
  expect(first.w).toBeGreaterThanOrEqual(44);
  expect(first.h).toBeGreaterThanOrEqual(44);
  for (const dimension of ['top', 'bottom', 'w', 'h']) {
    expect(first[dimension], dimension).toBeCloseTo(second[dimension], 1);
  }
}

for (const [width, height] of [[320, 700], [390, 844], [568, 320], [640, 360], [640, 497], [800, 600], [844, 390], [1067, 815], [1560, 918]]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`Phi ngựa fresh opening, active beat and full result at ${width}×${height} ${colorScheme}`, async ({ browser }) => {
      const touch = width < 900;
      const context = await browser.newContext({ viewport: { width, height }, colorScheme,
        hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
      const page = await context.newPage();
      try {
        await ready(page);
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        await bounds(page, ['#start', '#game-summary', '.game-guide-link', '.phi-ngua-hud']);
        await equalToolRow(page, '.game-toolbar [data-game-restart]');
        if (width === 1067 || width === 1560) {
          await bounds(page, ['.game-guide']);
          const left = await hit(page, '.phi-ngua-hud');
          const track = await hit(page, '#track', { full: false });
          const guide = await hit(page, '.game-guide');
          expect(left.right).toBeLessThan(track.left);
          expect(track.right).toBeLessThan(guide.left);
        }
        expect(await page.evaluate(() => scrollY)).toBe(0);
        await raw(page, '#start', touch);
        await expect(page.locator(phase)).toHaveAttribute('data-phase', 'playing');
        await expect(page.locator('#track')).toBeFocused();
        const trackBefore = await bounds(page, raceItems);
        const track = trackBefore['#track'];
        expect(track.x).toBeCloseTo(width / 2, 0);
        expect(track.h / track.w).toBeCloseTo(380 / 640, 3);
        const minWidth = { 320: 296, 390: 360, 568: 240, 640: 300, 800: 460, 844: 365, 1067: 665, 1560: 960 }[width];
        expect(track.w).toBeGreaterThanOrEqual(minWidth);
        const first = trackBefore['#speed-up'];
        const second = trackBefore['#jump'];
        expect(first.h).toBe(second.h);
        expect(Math.abs(first.w - second.w)).toBeLessThan(.1);
        expect(first.h).toBeGreaterThanOrEqual(48);
        expect(first.w).toBeGreaterThanOrEqual(48);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        await page.clock.runFor(406);
        await raw(page, '#speed-up', touch);
        await expect(page.locator('#round-status')).toHaveText('Đúng nhịp! Ngựa tăng tốc.');
        await page.clock.runFor(16);
        await expect(page.locator('#rhythm')).toHaveAttribute('data-hit', '');
        // Successful feedback doesn't move or clip gameplay geometry.
        expect(await bounds(page, raceItems)).toEqual(trackBefore);

        // Three genuine fence collisions, same seeded generator and rendered game engine.
        await page.clock.runFor(9500);
        const best = await finished(page);
        expect(best).toBeGreaterThanOrEqual(100);
        await expect(page.locator('#restart')).toBeFocused();
        await bounds(page, [...resultControls, '#game-summary', '.phi-ngua-hud #best']);
        await equalToolRow(page, '.game-fullscreen');
        expect(await page.evaluate(() => scrollY)).toBe(0);
        const [replay] = Object.values(await bounds(page, ['#restart']));
        await raw(page, '#restart', touch);
        expect(replay.h).toBeGreaterThanOrEqual(48);
        await expect(page.locator(phase)).toHaveAttribute('data-phase', 'playing');
        await expect(page.locator('#lives')).toHaveText('3');
        await expect(page.locator('#distance')).toHaveText('0 m');
        await expect(page.locator('#best')).toHaveText(`${best} m`);
        await bounds(page, raceItems);
        await equalToolRow(page, '.game-toolbar [data-game-restart]');
      } finally {
        await context.close();
      }
    });
  }
}

test('Phi ngựa result retains the real filtered library link and browser Back', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 700 }, reducedMotion: 'reduce', isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    const filter = '/games/?sort=score&cat=%C4%90ua&q=phi&page=1';
    await ready(page, filter);
    await raw(page, '#start', true);
    await page.clock.runFor(10000);
    await finished(page);
    const link = page.locator('.game-toolbar-library');
    const href = await link.getAttribute('href');
    expect(new URL(href, page.url()).searchParams.toString()).toBe(new URL(filter, page.url()).searchParams.toString());
    await raw(page, '.game-toolbar-library', true);
    await page.waitForURL(url => url.searchParams.get('cat') === 'Đua');
    expect(new URL(page.url()).searchParams.get('q')).toBe('phi');
    await expect(page.getByRole('link', { name: /Phi ngựa/ }).first()).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1, name: 'Phi ngựa' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('Phi ngựa native fullscreen, outside focus, and disappearing restart all retain usable focus', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  await raw(page, '#start', false);
  await page.clock.runFor(1000);
  const distance = await page.locator('#distance').textContent();
  await raw(page, '.game-fullscreen', false);
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#track')).toBeFocused();
  await expect(page.locator('#distance')).toHaveText(distance);
  await bounds(page, raceItems);
  await raw(page, '.game-fullscreen', false);
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#track')).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(page.locator('#speed-up')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#jump')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.game-toolbar-library')).toBeFocused();

  await page.clock.runFor(9000);
  await finished(page);
  await expect(page.locator('.game-toolbar-library')).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await raw(page, '#restart', false);
  for (let i = 0; i < 4; ++i) await page.keyboard.press('Tab');
  await expect(page.locator('.game-toolbar [data-game-restart]')).toBeFocused();
  await page.clock.runFor(10000);
  await finished(page);
  await expect(page.locator('#restart')).toBeFocused();
  await bounds(page, resultControls);
});

for (const [width, height] of [[608, 336], [667, 375], [844, 390]]) {
  test(`Phi ngựa keeps the longest true verdict steady under wider glyphs at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ready(page);
    // A real installed alternate face, not a mock of the stage geometry.
    await page.addStyleTag({ content: '.phi-ngua-layout { font-family: "DejaVu Sans", sans-serif; }' });
    await raw(page, '#start', false);
    const initial = await bounds(page, raceItems);
    await raw(page, '#speed-up', false);
    await expect(page.locator('#round-status')).toHaveText('Lệch nhịp. Hãy chờ lượt vạch tiếp theo.');
    expect(await bounds(page, raceItems)).toEqual(initial);
    const verdict = await page.locator('#round-status').evaluate(element => ({
      visible: element.clientHeight, content: element.scrollHeight,
    }));
    expect(verdict.content).toBe(verdict.visible);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.clock.runFor(1256);
    await raw(page, '#speed-up', false);
    await expect(page.locator('#round-status')).toHaveText('Đúng nhịp! Ngựa tăng tốc.');
    expect(await bounds(page, raceItems)).toEqual(initial);
  });
}

for (const [width, height] of [[320, 700], [640, 360]]) {
  test(`Phi ngựa ${width}×${height} at 200% text exposes the horse on deliberate start and replay`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const client = await context.newCDPSession(page);
    await client.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await ready(page);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const layout = await hit(page, '#start', { full: false });
    await page.mouse.move(3, Math.round(height * .75));
    await page.mouse.wheel(0, Math.round(layout.top - layout.header - 40));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await expect(page.locator('#start')).toBeInViewport();
    await raw(page, '#start', false);
    const horseIsHittable = () => page.locator('#track').evaluate(element => {
      const box = element.getBoundingClientRect();
      const x = box.x + box.width * .18;
      const y = box.y + box.height * .675;
      return element === document.elementFromPoint(x, y);
    });
    await expect(page.locator('#track')).toBeFocused();
    expect(await horseIsHittable()).toBe(true);
    await page.clock.runFor(10000);
    await finished(page);
    await expect(page.locator('#restart')).toBeFocused();
    await bounds(page, ['#restart']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await raw(page, '#restart', false);
    await expect(page.locator('#track')).toBeFocused();
    expect(await horseIsHittable()).toBe(true);
  });
}

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`Phi ngựa art follows the real gallop and clears the original fence with ${reducedMotion} motion`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await page.emulateMedia({ reducedMotion });
    await ready(page);
    await raw(page, '#start', false);
    const canvas = page.locator('#track');
    const horsePixels = () => canvas.evaluate(track => {
      const x0 = 48, width = 120, height = 296;
      const { data } = track.getContext('2d').getImageData(x0, 0, width, height);
      // Track, scenery and actual fences do not use the horse's ink color.
      const found = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 43 && data[i + 1] === 41 && data[i + 2] === 58) found.push(i / 4);
      }
      return { top: Math.floor(found[0] / width), detail: found };
    });
    const starting = await horsePixels();
    expect(starting.detail.length).toBeGreaterThan(100);
    const strideChanges = [];
    for (let frame = 0; frame < 3; frame++) {
      await page.clock.runFor(112);
      strideChanges.push(JSON.stringify((await horsePixels()).detail) !== JSON.stringify(starting.detail));
    }
    expect(strideChanges.some(Boolean)).toBe(reducedMotion === 'no-preference');
    await page.clock.runFor(1664);
    await raw(page, '#jump', false);
    await page.clock.runFor(340);
    const midair = await horsePixels();
    expect(midair.top).toBeLessThan(starting.top - 72);
    await page.clock.runFor(160);
    await expect(page.locator('#round-status')).toContainText('Qua rào');
    await expect(page.locator('#lives')).toHaveText('3');
    expect(Number(await page.locator('#score').textContent())).toBeGreaterThanOrEqual(13);
  });
}
