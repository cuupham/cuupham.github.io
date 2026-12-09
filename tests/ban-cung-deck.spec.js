const { test, expect } = require('@playwright/test');

const route = '/games/ban-cung.html';
const record = 'tobirift:ban-cung:best';
const phase = '#play-area';
const surface = '#range';
const HUD = '.ban-cung-hud';
const status = '#round-status';
const library = '.game-toolbar-library';
const full = '.game-fullscreen';
const toolbarReplay = '.game-toolbar [data-game-restart]';

async function ready(page, from = route) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(() => { Math.random = () => .5; });
  await page.goto(from);
  if (from !== route) {
    await page.locator(`.game-list a[href="${route}"]`).first().click();
    await page.waitForURL(`**${route}`);
  }
  await page.evaluate(() => document.fonts.ready);
}

async function measure(page, selector) {
  return page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect();
    const top = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    const points = [[x, y], [r.left + 4, r.top + 4], [r.right - 4, r.top + 4],
      [r.left + 4, r.bottom - 4], [r.right - 4, r.bottom - 4]];
    return {
      x, y, top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height, sticky: top,
      hit: points.every(([px, py]) => el.contains(document.elementFromPoint(px, py))),
      inView: r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth + .04
        && r.top >= top - .04 && r.bottom <= innerHeight + .04,
    };
  });
}

async function fold(page, ...selectors) {
  const out = {};
  for (const selector of selectors) {
    const r = await measure(page, selector);
    expect(r.inView, selector).toBe(true);
    out[selector] = r;
  }
  return out;
}

async function raw(page, selector, touch = false) {
  const r = (await fold(page, selector))[selector];
  expect(r.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(r.x, r.y);
  else await page.mouse.click(r.x, r.y);
}

async function roundPoint(page, logicalX, logicalY, requireHit = true) {
  const point = await page.locator(surface).evaluate((canvas, [x, y]) => {
    const r = canvas.getBoundingClientRect();
    x = r.x + r.width * x / canvas.width;
    y = r.y + r.height * y / canvas.height;
    return { x, y, hit: canvas === document.elementFromPoint(x, y) };
  }, [logicalX, logicalY]);
  if (requireHit) expect(point.hit).toBe(true);
  return { x: point.x, y: point.y };
}

async function drawArrow(page, { client, to = 292, from = to } = {}) {
  const start = await roundPoint(page, from, 393);
  if (client) await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
  }
  await expect(page.locator(status)).toHaveText('Đang kéo cung. Thả để bắn.');
  await page.clock.runFor(280);
  if (from !== to) {
    const end = await roundPoint(page, to, 393);
    if (client) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
    else await page.mouse.move(end.x, end.y);
  }
  if (client) await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await page.mouse.up();
  await expect(page.locator(status)).toHaveText('Tên đang bay…');
}

async function result(page) {
  await expect(page.locator(phase)).toHaveAttribute('data-phase', 'finished');
  await expect(page.locator('#shots-left')).toHaveText('0');
  const score = Number(await page.locator('#score').textContent());
  await expect(page.locator('#game-status')).toHaveText('Đã bắn hết 10 lượt!');
  await expect(page.locator('#game-summary')).toHaveText(`Tổng điểm của bạn là ${score}/1000.`);
  await expect(page.locator(status)).toContainText(`Tổng điểm của bạn là ${score}/1000.`);
  expect(await page.locator(status).evaluate(el => getComputedStyle(el).clipPath)).toBe('inset(50%)');
  await expect(page.locator('.game-end-record')).toHaveText(`Kỷ lục: ${score}`);
  expect(await page.evaluate(key => localStorage.getItem(key), record)).toBe(String(score));
  const overlay = await page.locator('#game-overlay').evaluate(el => [el.clientHeight, el.scrollHeight, el.scrollTop]);
  expect(overlay[2]).toBe(0);
  expect(overlay[1]).toBeLessThanOrEqual(overlay[0] + 1);
  await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
  return score;
}

for (const [width, height] of [[320, 700], [640, 360], [844, 390], [1560, 918]]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`Bắn cung raw start, bow and target, ten shots and replay at ${width}×${height} ${colorScheme}`, async ({ browser }) => {
      const touch = width < 900;
      const context = await browser.newContext({ viewport: { width, height }, colorScheme,
        isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });
      const page = await context.newPage();
      try {
        await ready(page);
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        await fold(page, '#start', '#game-summary', HUD, '.ban-cung-quick', '.game-guide-link');
        await raw(page, '#start', touch);
        await expect(page.locator(surface)).toBeFocused();
        await expect(page.locator(phase)).toHaveAttribute('data-phase', 'playing');
        const first = await fold(page, surface, status, HUD, '.ban-cung-quick', full);
        const track = first[surface];
        expect(track.x).toBeCloseTo(width / 2, 0);
        expect(track.h / track.w).toBeCloseTo(440 / 640, 3);
        expect(track.w).toBeGreaterThanOrEqual({ 320: 296, 640: 365, 844: 415, 1560: 870 }[width]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        const targetTop = await roundPoint(page, 320, 98);
        expect(first[status].bottom).toBeLessThan(targetTop.y);
        await roundPoint(page, 320, 393);
        expect(await page.locator(surface).evaluate(el => ({
          intrinsic: [el.width, el.height],
          target: [...el.getContext('2d').getImageData(320, 145, 1, 1).data],
          bow: [...el.getContext('2d').getImageData(320, 396, 1, 1).data],
        }))).toEqual({ intrinsic: [640, 440], target: [255, 225, 155, 255], bow: [255, 241, 211, 255] });

        const client = touch ? await context.newCDPSession(page) : undefined;
        for (let i = 0; i < 10; ++i) {
          await drawArrow(page, { client, from: i === 0 ? 380 : 292 });
          await expect(page.locator('#shots-left')).toHaveText(String(9 - i));
          if (i === 0) {
            await page.clock.runFor(120);
            await expect(page.locator(status)).toHaveText('Tên đang bay…');
            await page.clock.runFor(310);
            await expect(page.locator(status)).toHaveText('Trúng vòng ngoài, +30 điểm.');
            await expect(page.locator('#score')).toHaveText('30');
            const updated = await fold(page, surface, status, HUD, '.ban-cung-quick', full);
            for (const selector of [surface, HUD, '.ban-cung-quick', full]) expect(updated[selector]).toEqual(first[selector]);
          } else await page.clock.runFor(430);
        }
        const best = await result(page);
        expect(best).toBeGreaterThanOrEqual(30);
        await expect(page.locator('#restart')).toBeFocused();
        await fold(page, '#restart', '#game-summary', '.game-end-record', '[data-game-next]', library, full);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        await raw(page, '#restart', touch);
        await expect(page.locator(phase)).toHaveAttribute('data-phase', 'playing');
        await expect(page.locator('#shots-left')).toHaveText('10');
        await expect(page.locator('#score')).toHaveText('0');
        await expect(page.locator('#best')).toHaveText(String(best));
        await expect(page.locator(surface)).toBeFocused();
      } finally {
        await context.close();
      }
    });
  }
}

for (const [x, points, feedback] of [
  [258, 100, 'Trúng tâm bia, +100 điểm.'],
  [281, 60, 'Trúng vòng trong, +60 điểm.'],
  [500, 0, 'Trượt bia, 0 điểm.'],
]) {
  test(`Bắn cung raw pointer hit at logical x=${x} keeps ${points} points`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ready(page);
    await raw(page, '#start');
    await drawArrow(page, { to: x });
    await page.clock.runFor(500);
    await expect(page.locator('#score')).toHaveText(String(points));
    await expect(page.locator(status)).toHaveText(feedback);
    await expect(page.locator('#shots-left')).toHaveText('9');
  });
}

test('Bắn cung touch capture, keyboard release and intentional cancellation keep the original shot budget', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 700 }, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  try {
    await ready(page);
    await raw(page, '#start', true);
    const client = await context.newCDPSession(page);
    const start = await roundPoint(page, 320, 393);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await expect(page.locator(status)).toHaveText('Đang kéo cung. Thả để bắn.');
    await page.clock.runFor(280);
    await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(page.locator(status)).toHaveText('Đã hạ cung. Giữ để kéo lại.');
    await expect(page.locator('#shots-left')).toHaveText('10');

    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 2, y: 10 }] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator(status)).toHaveText('Tên đang bay…');
    await page.clock.runFor(700);
    await expect(page.locator('#shots-left')).toHaveText('9');

    await page.keyboard.down('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Tab');
    await expect(page.locator(library)).toBeFocused();
    await page.keyboard.up('Space');
    await expect(page.locator(status)).toHaveText('Đã hạ cung. Giữ để kéo lại.');
    await expect(page.locator('#shots-left')).toHaveText('9');

    await page.keyboard.press('Shift+Tab');
    await expect(page.locator(surface)).toBeFocused();
    await page.keyboard.down('Space');
    await page.keyboard.press('ArrowLeft');
    await page.clock.runFor(280);
    await page.keyboard.up('Space');
    await expect(page.locator(status)).toHaveText('Tên đang bay…');
    await page.clock.runFor(500);
    await expect(page.locator('#shots-left')).toHaveText('8');
  } finally {
    await context.close();
  }
});

test('Bắn cung native fullscreen preserves board/record, active result does not steal other control focus', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const filter = '/games/?sort=score&cat=Ph%E1%BA%A3n+x%E1%BA%A1&q=ban+cung&page=1';
  await ready(page, filter);
  await raw(page, '#start');
  await drawArrow(page);
  await page.clock.runFor(500);
  await expect(page.locator('#score')).toHaveText('30');
  await raw(page, full);
  await expect(page.locator(full)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#shots-left')).toHaveText('9');
  await fold(page, surface, status, HUD);
  await drawArrow(page);
  await page.clock.runFor(500);
  await expect(page.locator('#shots-left')).toHaveText('8');
  await raw(page, full);
  await expect(page.locator(full)).toHaveAttribute('aria-pressed', 'false');
  await fold(page, surface, status, HUD);

  for (let i = 0; i < 8; ++i) {
    await drawArrow(page);
    if (i === 7) {
      await page.keyboard.press('Tab');
      await expect(page.locator(library)).toBeFocused();
    }
    await page.clock.runFor(500);
  }
  await result(page);
  await expect(page.locator(library)).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const href = await page.locator(library).getAttribute('href');
  expect(new URL(href, page.url()).searchParams.toString()).toBe(new URL(filter, page.url()).searchParams.toString());
  await raw(page, library);
  await page.waitForURL(url => url.searchParams.get('cat') === 'Phản xạ' && url.searchParams.get('q') === 'ban cung');
  await expect(page.locator(`.game-list a[href="${route}"]`).first()).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Bắn cung' })).toBeVisible();
});

for (const [width, height] of [[608, 336], [667, 375], [844, 390]]) {
  test(`Bắn cung ${width}×${height} with wider glyphs keeps the whole target and tool rail`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(key => localStorage.setItem(key, '1000'), record);
    await ready(page);
    await page.addStyleTag({ content: '.ban-cung-layout { font-family: "DejaVu Sans", sans-serif; }' });
    await fold(page, '#start', HUD, '.ban-cung-quick', toolbarReplay, library, full);
    await raw(page, '#start');
    const before = await fold(page, surface, HUD, status, '.ban-cung-quick', toolbarReplay, library, full);
    for (const selector of [toolbarReplay, library, full]) {
      expect(before[selector].hit).toBe(true);
      expect(before[selector].w).toBeGreaterThanOrEqual(44);
      expect(before[selector].h).toBeGreaterThanOrEqual(44);
    }
    expect(await page.locator('#shots-left').evaluate(node => node.previousElementSibling.textContent)).toBe('Lượt bắn còn lại');
    await drawArrow(page, { to: 258 });
    await page.clock.runFor(430);
    await expect(page.locator(status)).toHaveText('Trúng tâm bia, +100 điểm.');
    await expect(page.locator('#best')).toHaveText('1000');
    await expect(page.locator('#shots-left')).toHaveText('9');
    const after = await fold(page, surface, HUD, status, '.ban-cung-quick', toolbarReplay, library, full);
    for (const selector of [surface, HUD, '.ban-cung-quick', toolbarReplay, library, full]) {
      expect(after[selector]).toEqual(before[selector]);
    }
    const targetTop = await roundPoint(page, 230, 98);
    expect(after[status].bottom).toBeLessThan(targetTop.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
}

test('Bắn cung deliberately restores the whole canvas from a physically wheel-obscured opening', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  await page.mouse.move(3, 130);
  await page.mouse.wheel(0, 50);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  expect((await measure(page, surface)).inView).toBe(false);
  await raw(page, '#start');
  await fold(page, surface, HUD, status, full);
  expect(await page.evaluate(() => scrollY)).toBeLessThan(50);
});

for (const [width, height] of [[320, 700], [640, 360]]) {
  test(`Bắn cung ${width}×${height} at 200% text has usable start, bow and replay without an inner scroll trap`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await ready(page);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const start = await measure(page, '#start');
    await page.mouse.move(3, Math.round(height * .75));
    await page.mouse.wheel(0, Math.round(start.top - start.sticky - 16));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await raw(page, '#start');
    await expect(page.locator(surface)).toBeFocused();
    for (let i = 0; i < 10; ++i) {
      await drawArrow(page);
      await page.clock.runFor(430);
    }
    await result(page);
    await expect(page.locator('#restart')).toBeFocused();
    await raw(page, '#restart');
    await expect(page.locator(surface)).toBeFocused();
    await roundPoint(page, 320, 393);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test('Bắn cung hands off only a disappearing in-game replay control on the final shot', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  await raw(page, '#start');
  for (let i = 0; i < 10; ++i) {
    await drawArrow(page);
    if (i === 9) {
      await page.keyboard.press('Tab');
      await expect(page.locator(library)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator(toolbarReplay)).toBeFocused();
    }
    await page.clock.runFor(430);
  }
  await result(page);
  await expect(page.locator(toolbarReplay)).toBeHidden();
  await expect(page.locator('#restart')).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await raw(page, '#restart');
  await expect(page.locator(surface)).toBeFocused();
  await expect(page.locator('#shots-left')).toHaveText('10');
});
