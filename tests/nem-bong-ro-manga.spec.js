const { test, expect } = require('@playwright/test');
const path = require('node:path');

const route = '/games/nem-bong-ro.html';
const artRequest = /\/src\/pages\/nem-bong-ro-art\.js(?:\?.*)?$/;
const artPixelRegion = { x: 12, y: 215, w: 31, h: 66 };

async function tap(page, selector, touch = false) {
  const target = page.locator(selector);
  const point = await target.evaluate(node => {
    const rect = node.getBoundingClientRect();
    const x = (rect.left + rect.right) / 2, y = (rect.top + rect.bottom) / 2;
    return { x, y, hit: node.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function playerPaint(page, offset = 0) {
  return page.locator('#court').evaluate((canvas, { x, y, w, h }) => {
    const density = canvas.width / 520;
    const pixels = canvas.getContext('2d').getImageData(x * density, y * density, w * density, h * density).data;
    return Array.from(pixels);
  }, { ...artPixelRegion, x: artPixelRegion.x + offset });
}

function changedPixels(before, after) {
  let changed = 0;
  for (let i = 0; i < before.length; i += 4) {
    if (before[i] !== after[i] || before[i + 1] !== after[i + 1] || before[i + 2] !== after[i + 2]) changed++;
  }
  return changed;
}

function warmPixels(pixels) {
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] > 140 && pixels[i + 1] > 75 && pixels[i] > pixels[i + 2] + 40 &&
        pixels[i] > pixels[i + 1] + 20) count++;
  }
  return count;
}

for (const motion of ['no-preference', 'reduce']) {
  test(`manga shooter drives its ${motion} pose only from a real scoring throw`, async ({ page }) => {
    await page.setViewportSize({ width: 1067, height: 815 });
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: motion });
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1_000);
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    const start = page.locator('#start');
    await expect(start).toBeEnabled();
    await tap(page, '#start');
    await expect(page.locator('#court')).toBeFocused();
    await page.locator('#power').fill('89');
    await expect.poll(async () => warmPixels(await playerPaint(page))).toBeGreaterThan(25);
    const ready = await playerPaint(page);
    await page.clock.runFor(600);
    expect(changedPixels(ready, await playerPaint(page))).toBe(0);
    const evidence = process.env.TOBI_HOOP_EVIDENCE;
    if (evidence) await page.screenshot({ path: path.join(evidence, `manga-1067-${motion}-ready.png`) });

    await tap(page, '#shoot');
    await expect(page.locator('#shot-feedback')).toHaveText('Bóng đang bay…');
    await expect(page.locator('#shot-context')).toBeEmpty();
    await page.clock.runFor(112);
    const release = await playerPaint(page);
    expect(changedPixels(ready, release)).toBeGreaterThan(100);
    if (evidence) await page.screenshot({ path: path.join(evidence, `manga-1067-${motion}-release.png`) });
    await page.clock.runFor(400);
    const follow = await playerPaint(page);
    if (motion === 'reduce') expect(changedPixels(release, follow)).toBe(0);
    else expect(changedPixels(release, follow)).toBeGreaterThan(100);
    if (evidence) await page.screenshot({ path: path.join(evidence, `manga-1067-${motion}-follow.png`) });

    await page.clock.runFor(2400);
    await expect(page.locator('#score')).toHaveText('3');
    await expect(page.locator('#hits')).toHaveText('1');
    await expect(page.locator('#round')).toHaveText('2/10');
    await expect(page.locator('#shot-context')).toHaveText('Vị trí mới: 3 điểm.');
    await expect(page.locator('#shot-feedback')).toContainText('Ném trúng! +3 điểm.');
    const next = await playerPaint(page);
    expect(changedPixels(next, follow)).toBeGreaterThan(100);
    await page.clock.runFor(600);
    expect(changedPixels(next, await playerPaint(page))).toBe(0);
    if (evidence) await page.screenshot({ path: path.join(evidence, `manga-1067-${motion}-result.png`) });
  });
}

test.describe('basketball guide and art readiness on a real mobile viewport', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const succeeds of [true, false]) {
  test(`a real throw remains playable during slow optional art (then ${succeeds ? 'enhances at rest' : 'falls back'})`, async ({ page }) => {
    let release;
    const blocked = new Promise(resolve => { release = resolve; });
    let request;
    const seen = new Promise(resolve => { request = resolve; });
    await page.route(artRequest, async route => {
      request();
      await blocked;
      if (succeeds) await route.continue();
      else await route.abort('failed');
    });
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1_000);
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await seen;
    await expect(page.locator('#start')).toBeEnabled();
    await tap(page, '#start', true);
    await expect(page.locator('#court')).toBeFocused();
    await page.locator('#power').fill('89');
    await tap(page, '#shoot', true);
    await page.clock.runFor(112);
    expect(warmPixels(await playerPaint(page))).toBeLessThan(25);
    const sent = succeeds ? page.waitForResponse(artRequest) : page.waitForEvent('requestfailed', r => artRequest.test(r.url()));
    release();
    const artResult = await sent;
    if (succeeds) await artResult.finished();
    await page.clock.runFor(400);
    await expect(page.locator('#shot-feedback')).toHaveText('Bóng đang bay…');
    expect(warmPixels(await playerPaint(page))).toBeLessThan(25);
    await page.clock.runFor(2_500);
    await expect(page.locator('#round')).toHaveText('2/10');
    await expect(page.locator('#score')).toHaveText('3');
    const atRest = await playerPaint(page, 25);
    if (succeeds) expect(warmPixels(atRest)).toBeGreaterThan(25);
    else expect(warmPixels(atRest)).toBeLessThan(25);
  });
  }

  test('one guide makes technique, keys and mode differences findable without a duplicate side HUD', async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('#start')).toBeEnabled();
    await page.locator('#basket-mode').selectOption('practice');
    await expect(page.locator('#game-summary')).toHaveText('Ném không giới hạn. Kết quả không lưu kỷ lục.');
    await page.locator('#basket-mode').selectOption('classic');
    await expect(page.locator('#game-summary')).toContainText('10 lượt ném');
    await expect(page.locator('#game-guide')).toHaveCount(1);
    await tap(page, '.game-guide-link', true);
    await expect(page.locator('#basket-help')).toHaveJSProperty('open', true);
    await expect(page.locator('#game-guide dt')).toHaveText(['Mục tiêu:', 'Ngắm và ném:', 'Bàn phím:', 'Chế độ:']);
    const words = (await page.locator('#game-hint').innerText()).trim().split(/\s+/u).length;
    expect(words).toBeLessThanOrEqual(63);
    await expect(page.locator('#game-hint')).toContainText('Space hoặc Enter');
    await expect(page.locator('#basket-mode-help')).toContainText('đường chấm dài hơn, không lưu');
    await expect(page.locator('#shot-context')).toHaveClass('sr-only');
    await expect(page.locator('#round-status')).toHaveAttribute('aria-atomic', 'true');
    await expect(page.locator('#shot-value')).toHaveAttribute('aria-hidden', 'true');
  });

  test('a bookmarked help link still goes straight to the same guide', async ({ page }) => {
    await page.goto(route + '#game-guide');
    await expect(page.getByRole('dialog', { name: 'Cách chơi' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cách chơi' })).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await expect(page.locator('.game-guide-link')).toBeFocused();
    await tap(page, '#start', true);
    await expect(page.locator('#court')).toBeFocused();
  });
});

for (const [width, height, colorScheme] of [
  [320, 700, 'dark'], [390, 844, 'light'], [568, 320, 'light'], [640, 360, 'dark'],
  [1067, 815, 'dark'], [1560, 918, 'light'],
]) {
  test.describe(`manga shell ${width}×${height} ${colorScheme}`, () => {
    const touch = width < 1000;
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch });

    test('opens and closes fully readable help without losing the live court or focus', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('#start')).toBeEnabled();
      await tap(page, '#start', touch);
      await expect(page.locator('#court')).toBeFocused();
      const anchor = page.locator('.game-guide-link');
      const edge = await anchor.evaluate(element => {
        const r = element.getBoundingClientRect();
        const roof = document.querySelector('.site-header').getBoundingClientRect().bottom;
        return { full: r.top >= roof && r.bottom <= innerHeight, height: r.height };
      });
      expect(edge.full).toBe(true);
      expect(edge.height).toBeGreaterThanOrEqual(44);
      const matchBefore = await page.evaluate(() => [scrollY, document.querySelector('#shoot').getBoundingClientRect().top]);
      await tap(page, '.game-guide-link', touch);
      const modal = page.locator('#basket-help');
      const close = modal.getByRole('button', { name: 'Đóng' });
      await expect(modal).toHaveJSProperty('open', true);
      await expect(close).toBeFocused();
      const help = await modal.evaluate(dialog => ({
        bottom: dialog.getBoundingClientRect().bottom,
        width: document.documentElement.scrollWidth,
        fit: dialog.scrollHeight <= dialog.clientHeight,
      }));
      expect(help.bottom).toBeLessThanOrEqual(height);
      expect(help.width).toBe(width);
      expect(help.fit).toBe(true);
      await page.keyboard.press('ArrowRight'); // Dialog never forwards controls to the court.
      await expect(page.locator('#angle')).toHaveValue('55');
      await page.keyboard.press('Escape');
      await expect(modal).toHaveJSProperty('open', false);
      await expect(anchor).toBeFocused();
      await tap(page, '.game-guide-link', touch);
      await tap(page, '#basket-help button', touch);
      await expect(modal).toHaveJSProperty('open', false);
      await expect(anchor).toBeFocused();
      expect(await page.evaluate(() => [scrollY, document.querySelector('#shoot').getBoundingClientRect().top])).toEqual(matchBefore);
      await expect(page.locator('#round')).toHaveText('1/10');
      await tap(page, '#shoot', touch);
      await expect(page.locator('#shot-feedback')).toHaveText('Bóng đang bay…');
    });
  });
}

test('closing help never steals a newer court focus', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto(route);
  await expect(page.locator('#start')).toBeEnabled();
  await tap(page, '#start');
  await tap(page, '.game-guide-link');
  const closed = await page.locator('#basket-help').evaluate(dialog => new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(document.activeElement.id), { once: true });
    dialog.querySelector('button').click();
    document.querySelector('#court').focus({ preventScroll: true });
  }));
  expect(closed).toBe('court');
  await expect(page.locator('#court')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#angle')).toHaveValue('56');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#angle')).toHaveValue('55');
});

test('native help contains backdrop gestures and keeps its own scroll after resize and 200% text', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 520, height: 800 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(route);
    await expect(page.locator('#start')).toBeEnabled();
    await tap(page, '#start', true);
    await tap(page, '.game-guide-link', true);
    await page.setViewportSize({ width: 640, height: 360 });
    const modal = page.locator('#basket-help');
    await expect(modal).toHaveJSProperty('open', true);
    // Text-only zoom keeps the same CSS viewport and makes the content overflow.
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const before = await page.evaluate(() => ({
      scroll: scrollY,
      deck: document.querySelector('#basket-deck').getBoundingClientRect().toJSON(),
    }));
    const box = await modal.boundingBox();
    const content = await modal.evaluate(dialog => ({
      top: dialog.scrollTop,
      fits: dialog.scrollHeight <= dialog.clientHeight,
      height: dialog.clientHeight,
    }));
    expect(content.top).toBe(0);
    expect(content.fits).toBe(false);
    await page.mouse.move(3, 3);
    await page.mouse.wheel(0, 350);
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 3, y: 280 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 3, y: 160 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 3, y: 55 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
    const after = await page.evaluate(() => ({
      scroll: scrollY, deck: document.querySelector('#basket-deck').getBoundingClientRect().toJSON(),
    }));
    expect(after).toEqual(before);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 16);
    await page.mouse.wheel(0, 350);
    await expect.poll(() => modal.evaluate(dialog => dialog.scrollTop)).toBeGreaterThan(0);
    await tap(page, '#basket-help button', true);
    await expect(modal).toHaveJSProperty('open', false);
    await expect(page.locator('.game-guide-link')).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(before.scroll);
    expect(await page.evaluate(() => document.querySelector('#basket-deck').getBoundingClientRect().toJSON())).toEqual(before.deck);
  } finally {
    await context.close();
  }
});

test('native fullscreen keeps the same modal, focus return and usable court', async ({ page }) => {
  await page.setViewportSize({ width: 1067, height: 815 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(route);
  await expect(page.locator('#start')).toBeEnabled();
  await tap(page, '#start');
  await tap(page, '.game-fullscreen');
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, '.game-guide-link');
  await expect(page.locator('#basket-help')).toHaveJSProperty('open', true);
  await tap(page, '#basket-help button');
  await expect(page.locator('#basket-help')).toHaveJSProperty('open', false);
  await expect(page.locator('.game-guide-link')).toBeFocused();
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, '#shoot');
  await expect(page.locator('#shot-feedback')).toHaveText('Bóng đang bay…');
});

test('Ctrl-click keeps the normal help link behavior and the current round untouched', async ({ page }) => {
  await page.goto(route);
  await expect(page.locator('#start')).toBeEnabled();
  const link = page.locator('.game-guide-link');
  await expect(link).toHaveAttribute('href', '#game-guide');
  const spawned = page.context().waitForEvent('page');
  await link.click({ modifiers: ['Control'] });
  const helpTab = await spawned;
  await expect(helpTab).toHaveURL(/#game-guide$/);
  await expect(helpTab.getByRole('dialog', { name: 'Cách chơi' })).toBeVisible();
  await expect(page.locator('#basket-help')).toHaveJSProperty('open', false);
  await helpTab.close();
});

test.describe('basketball cached pre-manga shell', () => {
  test.use({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true });

  test('the legacy stylesheet and controller URLs still allow a real raw shot', async ({ page }) => {
    const oldCss = '71504aff1da1', oldController = '373d6e42f221';
    await page.clock.install();
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.route('**/games/nem-bong-ro.html', async request => {
      const fresh = await request.fetch();
      // Restore the old shell's compatibility surface. GitHub Pages serves
      // latest bytes even when a cached document requests the old query.
      const legacy = (await fresh.text())
        .replace(/\s*<div id="basket-help-rail"><\/div>/, '')
        .replace(/\s*<dialog[^>]+id="basket-help"[\s\S]*?<\/dialog>/, '')
        .replace(/nem-bong-ro.css\?v=\w+/, 'nem-bong-ro.css?v=' + oldCss)
        .replace(/nem-bong-ro.js\?v=\w+/, 'nem-bong-ro.js?v=' + oldController);
      await request.fulfill({ response: fresh, body: legacy });
    });
    const legacyController = page.waitForResponse(r => r.url().endsWith('nem-bong-ro.js?v=' + oldController));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(route);
    expect((await legacyController).ok()).toBe(true);
    await expect(page.locator('#basket-help')).toHaveCount(0);
    await expect(page.locator('#basket-help-rail')).toHaveCount(0);
    await expect(page.locator('#start')).toBeEnabled();
    await tap(page, '#start', true);
    await expect(page.locator('#court')).toBeFocused();
    await tap(page, '#power-up', true);
    await expect(page.locator('#power')).toHaveValue('71');
    await page.locator('#power').fill('89');
    await tap(page, '#shoot', true);
    await page.clock.runFor(2500);
    await expect(page.locator('#score')).toHaveText('3');
    await expect(page.locator('#round')).toHaveText('2/10');
    expect(errors).toEqual([]);
  });
});

for (const [width, height] of [[568, 320], [640, 360]]) {
  test(`the entire compact Ready court and controls fit at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('#start')).toBeEnabled();
    const geometry = () => page.evaluate(() => {
      const ids = ['#game-title', '#basket-mode', '.game-guide-link', '#start', '#court', '.nem-bong-ro-hud'];
      return {
        roof: document.querySelector('.site-header').getBoundingClientRect().bottom,
        scroll: scrollY,
        rect: Object.fromEntries(ids.map(id => [id, document.querySelector(id).getBoundingClientRect().toJSON()])),
      };
    });
    const ready = await geometry();
    expect(ready.scroll).toBe(0);
    for (const [id, r] of Object.entries(ready.rect)) {
      expect(r.top, id).toBeGreaterThanOrEqual(ready.roof);
      expect(r.bottom, id).toBeLessThanOrEqual(height);
      expect(r.left, id).toBeGreaterThanOrEqual(0);
      expect(r.right, id).toBeLessThanOrEqual(width);
    }
    await tap(page, '#start');
    const live = await geometry();
    expect(live.rect['#court'].width).toEqual(ready.rect['#court'].width);
    expect(Math.abs(live.rect['#court'].y - ready.rect['#court'].y)).toBeLessThan(12);
  });
}

test('touch result only offers the visible overlay links once and preserves fullscreen', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await page.clock.install();
    await page.goto(route);
    await expect(page.locator('#start')).toBeEnabled();
    await tap(page, '.game-guide-link', true);
    await expect(page.locator('#basket-help')).toHaveJSProperty('open', true);
    await tap(page, '#basket-help button', true);
    await tap(page, '#start', true);
    for (let n = 0; n < 10; n++) {
      await tap(page, '#shoot', true);
      await page.clock.runFor(2500);
    }
    await expect(page.locator('#restart')).toBeFocused();
    await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
    await expect(page.locator('.game-fullscreen')).toBeVisible();
    await expect(page.locator('#shoot')).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
    await expect(page.locator('.game-guide-link')).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
    await tap(page, '#restart', true);
    await expect(page.locator('.game-toolbar-library')).toBeVisible();
    await expect(page.locator('.game-toolbar [data-game-restart]')).toBeVisible();
  } finally {
    await context.close();
  }
});
