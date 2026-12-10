const { test, expect } = require('@playwright/test');

const path = '/games/noi-chu.html';
const recordKey = 'tobirift:noi-chu:best';
const submit = '#word-form button[type="submit"]';
const tools = ['.game-toolbar-library', '.noi-chu-guide-link', '.game-fullscreen'];
const stats = ['#score', '#turns-left', '#longest-chain', '#best-score'];
const active = ['#prompt', '#time-left', '#word-input', submit, '#hint'];
const phases = [
  [320, 700, 'dark', 'reduce'],
  [390, 844, 'light', 'no-preference'],
  [568, 320, 'light', 'reduce'],
  [640, 360, 'dark', 'no-preference'],
  [640, 497, 'light', 'reduce'],
  [800, 600, 'dark', 'reduce'],
  [1067, 815, 'light', 'no-preference'],
  [1560, 918, 'dark', 'reduce'],
];

async function open(page, seed = 0) {
  await page.addInitScript(({ seed, recordKey }) => {
    Math.random = () => seed;
    localStorage.setItem(recordKey, '80');
  }, { seed, recordKey });
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await expect(page.locator('main')).toHaveCSS('transform', 'none');
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

function geometry(page, selectors) {
  return page.evaluate(selectors => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const elems = Object.fromEntries(selectors.map(selector => {
      const element = document.querySelector(selector);
      const r = element.getBoundingClientRect();
      const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
      const points = [[x,y], [r.left+2,y], [r.right-2,y], [x,r.top+2], [x,r.bottom-2]];
      const result = { ...r.toJSON(), hits: points.map(([x,y]) => element.contains(document.elementFromPoint(x,y))) };
      return [selector, result];
    }));
    return { elems, header, width: innerWidth, height: innerHeight, scroll: scrollY, contentWidth: document.documentElement.scrollWidth };
  }, selectors);
}

function inside(state, targets = []) {
  expect(state.scroll).toBe(0);
  expect(state.contentWidth).toBe(state.width);
  for (const [selector, rect] of Object.entries(state.elems)) {
    expect(rect.width, selector).toBeGreaterThan(0);
    expect(rect.top, selector).toBeGreaterThanOrEqual(state.header - .05);
    expect(rect.bottom, selector).toBeLessThanOrEqual(state.height + .05);
    expect(rect.left, selector).toBeGreaterThanOrEqual(0);
    expect(rect.right, selector).toBeLessThanOrEqual(state.width + .05);
    if (targets.includes(selector)) {
      expect(Math.min(rect.width, rect.height), selector).toBeGreaterThanOrEqual(44 - .0001);
      expect(rect.hits, selector).toEqual([true,true,true,true,true]);
    }
  }
}

async function hit(page, selector, touch) {
  const point = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function allTextVisible(locator) {
  const rects = await locator.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const box = el.getBoundingClientRect();
    return [...range.getClientRects()].map(r => r.top >= box.top - .2 && r.bottom <= box.bottom + .2
      && r.left >= box.left - .2 && r.right <= box.right + .2);
  });
  expect(rects.length).toBeGreaterThan(0);
  expect(rects.every(Boolean)).toBe(true);
}

async function capture(page, name) {
  if (process.env.TOBI_NOI_CHU_EVIDENCE) await page.screenshot({path: `${process.env.TOBI_NOI_CHU_EVIDENCE}/${name}.png`});
}

for (const [width, height, colorScheme, reducedMotion] of phases) {
  test(`Nối chữ no-scroll Start, real ô mai and Replay at ${width}×${height} ${colorScheme}`, async ({ browser, baseURL }) => {
    const touch = width < 1000;
    const page = await browser.newPage({ baseURL, viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme, reducedMotion });
    const name = `${width}x${height}-${colorScheme}`;
    try {
      await open(page);
      const ready = await geometry(page, ['#board', '#start', ...stats, ...tools]);
      inside(ready, ['#start', ...tools]);
      const center = ready.elems['#board'];
      expect(center.left + center.width / 2).toBeCloseTo(width / 2, 0);
      if (width >= 568) {
        expect(center.width).toBeGreaterThanOrEqual(280);
        expect(ready.elems['#score'].right).toBeLessThan(center.left);
        expect(ready.elems['.game-fullscreen'].left).toBeGreaterThan(center.right);
      }
      for (const tool of tools) {
        expect(ready.elems[tool].width).toBeCloseTo(ready.elems[tools[0]].width, 1);
        expect(ready.elems[tool].height).toBeCloseTo(ready.elems[tools[0]].height, 1);
      }
      const input = page.getByLabel('Từ của bạn');
      const report = page.locator('#round-status');
      await capture(page, `${name}-ready`);
      await hit(page, '#start', touch);
      await expect(input).toBeFocused();
      await expect(page.locator('#current-word')).toHaveText('áo');
      await expect(page.locator('#time-left')).toHaveText('20 giây');
      await expect(report).toBeVisible();
      await expect(report).toBeEmpty();
      const playing = await geometry(page, ['#board', ...stats, ...active, ...tools, '[data-game-restart]']);
      inside(playing, ['#word-input', submit, '#hint', ...tools, '[data-game-restart]']);
      expect(playing.elems['#board']).toEqual(center);
      await capture(page, `${name}-playing`);
      await page.clock.runFor(1100);
      await page.keyboard.insertText('ô chao');
      if (touch) await hit(page, submit, touch);
      else await page.keyboard.press('Enter');
      await expect(report).toHaveText('Chưa có từ này trong kho. Thử từ khác bắt đầu bằng O.');
      await expect(input).toHaveValue('ô chao');
      await expect(input).toBeFocused();
      await expect(page.locator('#time-left')).toHaveText('19 giây');
      await expect(page.locator('#turns-left')).toHaveText('10');
      await allTextVisible(report);
      const invalid = await geometry(page, [...active, '#round-status']);
      inside(invalid, ['#word-input', submit, '#hint']);
      for (const selector of active) expect(invalid.elems[selector]).toEqual(playing.elems[selector]);
      await capture(page, `${name}-correction`);

      await page.keyboard.press('Control+a');
      await page.keyboard.insertText('ô mai');
      await hit(page, submit, touch);
      await expect(report).toHaveText('Nối đúng! +10 điểm.');
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#turns-left')).toHaveText('9');
      await expect(page.locator('#time-left')).toHaveText('20 giây');
      await expect(page.locator('#word-history li')).toHaveText(['ô mai']);
      const scored = await geometry(page, ['#board', ...active]);
      expect(scored.elems['#board']).toEqual(center);
      for (const selector of active) expect(scored.elems[selector]).toEqual(playing.elems[selector]);

      await page.clock.runFor(19_999);
      await expect(page.locator('#time-left')).toHaveText('1 giây');
      await expect(page.locator('#turns-left')).toHaveText('9');
      await page.clock.runFor(1);
      await expect(page.locator('#turns-left')).toHaveText('8');
      await expect(report).toHaveText('Hết giờ! Bạn mất lượt này.');
      for (let i = 0; i < 8; i++) await page.clock.fastForward(20_100);
      await expect(page.locator('#restart')).toBeFocused();
      await expect(page.locator('#game-summary')).toHaveText('Hết giờ! Bạn mất lượt này.');
      await expect(page.locator('#best-score')).toHaveText('80');
      await expect(page.locator('#longest-chain')).toHaveText('1');
      await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
      await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(page.locator('.game-end-record')).toBeHidden();
      expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('80');
      const result = await geometry(page, ['#board', '#restart', '#game-summary', '[data-game-next]', ...stats, ...tools]);
      inside(result, ['#restart', '[data-game-next]', ...tools]);
      expect(result.elems['#board']).toEqual(center);
      await capture(page, `${name}-result`);
      await hit(page, '#restart', touch);
      await expect(input).toBeFocused();
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#turns-left')).toHaveText('10');
      await expect(page.locator('#time-left')).toHaveText('20 giây');
      await expect(page.locator('#hints-left')).toHaveText('3');
      expect((await geometry(page, ['#board'])).elems['#board']).toEqual(center);
      await capture(page, `${name}-replay`);
    } finally {
      await page.close();
    }
  });
}

test('Nối chữ compact longest hint fits and disabling it does not shift the controls', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 7.5 / 118);
  await hit(page, '#start', false);
  await expect(page.locator('#current-word')).toHaveText('bạn bè');
  for (const word of ['ếch', 'hồng', 'ghế']) {
    await page.keyboard.insertText(word);
    await page.keyboard.press('Enter');
  }
  const baseline = await geometry(page, [...active, '#board']);
  await hit(page, '#hint', false);
  await hit(page, '#hint', false);
  await expect(page.locator('#hint')).toBeDisabled();
  await expect(page.locator('#hint')).toContainText('Hết ở lượt này');
  await expect(page.locator('#round-status')).toContainText('Không còn gợi ý mới ở lượt này.');
  await allTextVisible(page.locator('#round-status'));
  await allTextVisible(page.locator('#hint'));
  const after = await geometry(page, [...active, '#board', '#round-status', ...stats]);
  inside(after, ['#word-input', submit]);
  for (const selector of [...active, '#board']) expect(after.elems[selector]).toEqual(baseline.elems[selector]);
  await expect(page.locator('#score')).toHaveText('26');
  await expect(page.locator('#hints-left')).toHaveText('1');
  await capture(page, '568x320-hint-exhausted');
});

test('Nối chữ timeout preserves actual outside focus and document position', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await hit(page, '#start', false);
  await page.keyboard.insertText('ô mai');
  await page.keyboard.press('Enter');
  await page.evaluate(() => scrollTo({ top: 120, behavior: 'instant' }));
  await hit(page, '.theme-toggle', false);
  const outside = page.locator('.theme-toggle');
  await expect(outside).toBeFocused();
  const scroll = await page.evaluate(() => scrollY);
  expect(scroll).toBe(120);
  for (let i = 0; i < 9; i++) await page.clock.fastForward(20_100);
  await expect(page.locator('#game-summary')).toHaveText('Hết giờ! Bạn mất lượt này.');
  await expect(outside).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
});

test('Nối chữ short guide takes native focus and does not pause an active turn', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await hit(page, '#start', false);
  await hit(page, '.noi-chu-guide-link', false);
  const hint = page.locator('#game-hint');
  await expect(page).toHaveURL(/#game-hint$/);
  await expect(hint).toBeFocused();
  await expect(hint).toBeInViewport({ ratio: 1 });
  await expect(hint).toContainText('áo → ô mai');
  await page.clock.runFor(1100);
  await expect(page.locator('#time-left')).toHaveText('19 giây');
  await expect(page.locator('#turns-left')).toHaveText('10');
});

test('Nối chữ enters and exits real fullscreen without losing the prompt, timer or record', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await hit(page, '#start', false);
  await page.clock.runFor(1100);
  const fs = page.locator('.game-fullscreen');
  await hit(page, '.game-fullscreen', false);
  await expect(fs).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.fullscreenElement?.matches('.noi-chu-game'))).toBe(true);
  inside(await geometry(page, [...stats, ...active, ...tools]), ['#word-input', submit, '#hint', ...tools]);
  await expect(page.locator('#time-left')).toHaveText('19 giây');
  await hit(page, '.game-fullscreen', false);
  await expect(fs).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
  inside(await geometry(page, [...stats, ...active, ...tools]), ['#word-input', submit, '#hint', ...tools]);
  await expect(page.locator('#time-left')).toHaveText('19 giây');
  await expect(page.locator('#best-score')).toHaveText('80');
  await hit(page, '#word-input', false);
  await page.keyboard.insertText('ô mai');
  await hit(page, submit, false);
  await expect(page.locator('#score')).toHaveText('10');
});

test('Nối chữ compact category opens actual library filters and round return retains them', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const category = '.game-meta > .game-category-link';
  inside(await geometry(page, [category]), [category]);
  await hit(page, category, false);
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await expect(page).toHaveURL(url => url.pathname === '/games/' && url.searchParams.get('cat') === 'Trí tuệ'
    && url.searchParams.get('page') === '1' && url.hash === '#game-library-title');
  await expect(page.getByRole('button', { name: /^Trí tuệ \(/ })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/games/?cat=Tr%C3%AD+tu%E1%BB%87&q=n%E1%BB%91i+ch%E1%BB%AF&sort=score');
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await expect(page).toHaveURL(url => url.searchParams.get('page') === '1');
  const library = page.url();
  await page.locator('.game-list a[href="/games/noi-chu.html"]').click();
  await expect(page.locator('.game-toolbar-library')).toHaveAttribute('href', library);
  await expect(page.locator('main')).toHaveCSS('transform', 'none');
  await hit(page, '#start', false);
  await page.keyboard.insertText('ô mai');
  await page.keyboard.press('Enter');
  for (let i = 0; i < 9; i++) await page.clock.fastForward(20_100);
  await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
  await hit(page, '.game-toolbar-library', false);
  await expect(page).toHaveURL(library);
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await expect(page.locator('#game-search')).toHaveValue('nối chữ');
  await expect(page.locator('.game-list a[href="/games/noi-chu.html"]')).toBeVisible();
});

test('Nối chữ reflows at 200% default text without reducing native controls', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const session = await page.context().newCDPSession(page);
  await session.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
  await open(page);
  expect(await page.locator('html').evaluate(el => getComputedStyle(el).fontSize)).toBe('32px');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const center = selector => page.locator(selector).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await center('#start');
  await hit(page, '#start', false);
  await expect(page.locator('#word-input')).toBeFocused();
  const controls = await geometry(page, ['#word-input', submit]);
  for (const control of Object.values(controls.elems)) expect(Math.min(control.height, control.width)).toBeGreaterThanOrEqual(44);
  expect(controls.contentWidth).toBe(320);
  await page.keyboard.insertText('ô mai');
  await page.keyboard.press('Enter');
  await expect(page.locator('#score')).toHaveText('10');
  await expect(page.locator('#round-status')).toHaveText('Nối đúng! +10 điểm.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
