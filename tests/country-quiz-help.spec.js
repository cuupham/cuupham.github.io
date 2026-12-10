const { test, expect } = require('@playwright/test');

const path = '/games/doan-quoc-gia.html';
const help = '.game-guide-link';
const dialog = '.country-guide-dialog';
const close = dialog + ' button';
const record = 'tobirift:doan-quoc-gia:best';

async function open(page, { clock = true } = {}) {
  await page.addInitScript(key => {
    localStorage.setItem(key, '40');
    Math.random = () => 0;
  }, record);
  if (clock) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator(help)).toHaveAttribute('href', '#game-guide');
  await expect(page.locator('#best')).toHaveText('40');
}

async function hit(page, selector, touch = true) {
  const { x, y, on } = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    return { x, y, on: el.contains(document.elementFromPoint(x, y)) };
  });
  expect(on, selector).toBe(true);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

function scene(page) {
  return page.evaluate(() => {
    const box = selector => {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
      return [x, y, width, height];
    };
    return { scroll: [scrollX, scrollY], hash: location.hash,
      timer: box('#time'), grid: box('#answers'), field: box('#play-area'), tools: box('.clue-quiz-deck-tools') };
  });
}

async function verifyModal(page, original) {
  const panel = page.locator(dialog);
  await expect(panel).toHaveAccessibleName('Cách chơi');
  expect(await panel.evaluate(el => el.matches(':modal'))).toBe(true);
  expect(await original.evaluate(el => el.parentElement.matches('dialog'))).toBe(true);
  await expect(panel.locator('#game-hint')).toHaveCount(1);
  await expect(panel.locator('#quiz-rules')).toContainText('15 giây mỗi câu');
  await expect(page.locator('#game-guide')).toHaveCount(1);
  await expect(page.locator(close)).toBeFocused();
  expect(await page.locator(close).evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  const fits = await panel.evaluate(el => {
    const { x, y, right, bottom } = el.getBoundingClientRect();
    return x >= 0 && y >= 0 && right <= innerWidth && bottom <= innerHeight;
  });
  expect(fits).toBe(true);
}

function observeBackdrop(page, type) {
  return page.evaluate(type => {
    delete document.documentElement.dataset.backdropPrevented;
    document.addEventListener(type, event => {
      document.documentElement.dataset.backdropPrevented = String(event.defaultPrevented);
    }, { once: true });
  }, type);
}

test.describe('visible guide on a dark phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' });

  test('reading in place preserves the active grid, timer and normal replay focus', async ({ page }) => {
    await open(page);
    await hit(page, '#start');
    const before = await scene(page);
    const original = await page.locator('#game-guide').elementHandle();
    expect(await original.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
    await hit(page, help);
    await expect(page.locator('#game-guide')).toBeFocused();
    await expect(page.locator(dialog)).toBeHidden();
    expect(await scene(page)).toEqual(before);
    expect(await original.evaluate(el => el.parentElement.matches('.clue-quiz-deck-tools'))).toBe(true);
    await page.clock.runFor(1100);
    await expect(page.locator('#time')).toHaveText('14 giây');
    for (let i = 0; i < 10; i++) {
      await hit(page, '#answers button:nth-child(4)');
      await page.clock.runFor(1310);
    }
    await expect(page.locator('#start')).toHaveText('Chơi lại');
    await expect(page.locator('#start')).toBeFocused();
    await expect(page.locator('#best')).toHaveText('100');
    await hit(page, '#start');
    await expect(page.locator('#round')).toHaveText('1/10');
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#time')).toHaveText('15 giây');
  });
});

for (const [width, height, action] of [[568, 320, 'pointer'], [640, 360, 'Space'], [1067, 815, 'Escape']]) {
  const touch = width < 700;
  test.describe('clipped guide at ' + width + '×' + height, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme: 'dark', reducedMotion: 'reduce' });

    test('native modal keeps the deck steady, isolates keys, and restores the original guide and opener', async ({ page }) => {
      await open(page);
      await hit(page, '#start', touch);
      const original = await page.locator('#game-guide').elementHandle();
      expect(await original.evaluate(el => el.getBoundingClientRect().bottom > innerHeight)).toBe(true);
      const before = await scene(page);
      await hit(page, help, touch);
      await verifyModal(page, original);
      expect(await scene(page)).toEqual(before);
      for (const key of ['1', '2', '3', '4']) await page.keyboard.press(key);
      await expect(page.locator('#round')).toHaveText('1/10');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#game-status')).not.toHaveAttribute('data-result', /.+/);
      if (action === 'pointer') await hit(page, close, touch);
      else await page.keyboard.press(action);
      await expect(page.locator(dialog)).toBeHidden();
      await expect(page.locator(help)).toBeFocused();
      await expect(page.locator('.clue-quiz-deck-tools #game-guide')).toHaveCount(1);
      expect(await original.evaluate(el => el.parentElement.matches('.clue-quiz-deck-tools'))).toBe(true);
      expect(await scene(page)).toEqual(before);
      await page.keyboard.press('Tab');
      await expect(page.locator('#answers button').first()).toBeFocused();
    });
  });
}

test.describe('country help through resize and timeout', () => {
  test.use({ viewport: { width: 640, height: 360 }, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' });

  test('open help resizes and the actual 15-second clock expires behind it', async ({ page }) => {
    test.setTimeout(30_000);
    await open(page, { clock: false });
    await hit(page, '#start');
    await hit(page, help);
    await expect(page.locator(close)).toBeFocused();
    const original = await page.locator('#game-guide').elementHandle();
    const wide = await page.locator(dialog).boundingBox();
    await page.setViewportSize({ width: 390, height: 844 });
    await verifyModal(page, original);
    const narrow = await page.locator(dialog).boundingBox();
    expect(narrow.width).toBeLessThan(wide.width);
    expect((await scene(page)).scroll).toEqual([0, 0]);
    await expect(page.locator('#game-status')).toContainText('Hết giờ.', { timeout: 18_000 });
    await expect(page.locator('#time')).toHaveText('0 giây');
    await expect(page.locator(close)).toBeFocused();
    // Compare like-for-like: timeout feedback can change text or add the flag.
    const beforeClose = await scene(page);
    await page.keyboard.press('Escape');
    await expect(page.locator(help)).toBeFocused();
    const closed = await scene(page);
    expect(closed.scroll).toEqual(beforeClose.scroll);
    expect(closed.field).toEqual(beforeClose.field);
    expect(closed.grid).toEqual(beforeClose.grid);
    expect(closed.timer).toEqual(beforeClose.timer);
    await expect(page.locator('#round')).toHaveText('2/10');
  });

  test('final timeout updates the record without stealing modal focus; native replay resets the round', async ({ page }) => {
    await open(page);
    await hit(page, '#start');
    for (let i = 0; i < 9; i++) {
      await hit(page, '#answers button:nth-child(4)');
      await expect(page.locator('#game-status')).toHaveAttribute('data-result', 'right');
      await page.clock.runFor(1310);
    }
    await expect(page.locator('#round')).toHaveText('10/10');
    await hit(page, help);
    await expect(page.locator(close)).toBeFocused();
    await page.clock.runFor(16_350);
    await expect(page.locator('#start')).toHaveText('Chơi lại');
    await expect(page.locator('#best')).toHaveText('90');
    expect(await page.evaluate(key => localStorage.getItem(key), record)).toBe('90');
    await expect(page.locator(close)).toBeFocused();
    expect((await scene(page)).scroll).toEqual([0, 0]);
    await hit(page, close);
    await expect(page.locator(help)).toBeFocused();
    await expect(page.locator(help)).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Tab');
    await expect(page.locator('#start')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#round')).toHaveText('1/10');
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best')).toHaveText('90');
    await expect(page.locator('#time')).toHaveText('15 giây');
    await expect(page.locator('#answers button').first()).toBeFocused();
    expect((await scene(page)).scroll).toEqual([0, 0]);
  });

  test('native fullscreen keeps the help dialog above the board and isolates answer shortcuts', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await open(page, { clock: false });
    await hit(page, '.game-fullscreen');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.dataset.gameId)).toBe('doan-quoc-gia');
    await hit(page, '#start');
    const original = await page.locator('#game-guide').elementHandle();
    const before = await scene(page);
    await hit(page, help);
    await verifyModal(page, original);
    await page.keyboard.press('4');
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#game-status')).not.toHaveAttribute('data-result', /.+/);
    await hit(page, close);
    await expect(page.locator(help)).toBeFocused();
    await expect(page.locator(help)).toBeInViewport({ ratio: 1 });
    expect(await scene(page)).toEqual(before);
    expect(await page.evaluate(() => document.fullscreenElement?.dataset.gameId)).toBe('doan-quoc-gia');
    await hit(page, '.game-fullscreen');
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  });

  test('native backdrop swipe cannot pan the page but enlarged instructions still scroll', async ({ page, context }) => {
    await open(page, { clock: false });
    await hit(page, '#start');
    await hit(page, help);
    await expect(page.locator(close)).toBeFocused();
    const before = await scene(page);
    const devtools = await context.newCDPSession(page);
    try {
      await observeBackdrop(page, 'touchmove');
      await devtools.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 8, y: 280 }] });
      for (const y of [250, 220, 190, 160, 130, 100]) {
        await devtools.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 8, y }] });
      }
      await devtools.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(page.locator('html')).toHaveAttribute('data-backdrop-prevented', 'true');
      expect(await scene(page)).toEqual(before);

      await devtools.send('Page.setFontSizes', { fontSizes: { standard: 40 } });
      const panel = page.locator(dialog);
      await expect.poll(() => panel.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(100);
      const box = await panel.boundingBox();
      const scroll = await panel.evaluate(el => ({ top: el.scrollTop, end: el.scrollHeight - el.clientHeight }));
      await page.mouse.move(box.x + 12, box.y + 24);
      await page.mouse.wheel(0, scroll.end - scroll.top > 100 ? 210 : -210);
      await expect.poll(async () => Math.abs(await panel.evaluate(el => el.scrollTop) - scroll.top)).toBeGreaterThan(90);
      expect((await scene(page)).scroll).toEqual(before.scroll);
    } finally {
      await devtools.detach();
    }
  });
});

test('at 200% text the guide begins at its heading and Close remains keyboard reachable', async ({ page, context }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const devtools = await context.newCDPSession(page);
  try {
    await devtools.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await page.locator(help).focus();
    const before = (await scene(page)).scroll;
    await page.keyboard.press('Enter');
    await expect(page.locator('#game-guide')).toBeFocused();
    const view = await page.locator(dialog).evaluate(el => {
      const panel = el.getBoundingClientRect();
      const heading = el.querySelector('h2').getBoundingClientRect();
      return { top: el.scrollTop, overflows: el.scrollHeight > el.clientHeight,
        headingVisible: heading.top >= panel.top && heading.bottom <= panel.bottom };
    });
    expect(view).toEqual({ top: 0, overflows: true, headingVisible: true });
    expect((await scene(page)).scroll).toEqual(before);
    await page.keyboard.press('Tab');
    await expect(page.locator(close)).toBeFocused();
    expect(await page.locator(close).evaluate(el => {
      const button = el.getBoundingClientRect();
      const panel = el.closest('dialog').getBoundingClientRect();
      return button.height >= 44 && button.top >= panel.top && button.bottom <= panel.bottom;
    })).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator(help)).toBeFocused();
    expect((await scene(page)).scroll).toEqual(before);
  } finally {
    await devtools.detach();
  }
});

test('desktop backdrop wheel does not hide the opener or intercept browser zoom gestures', async ({ page }) => {
  await page.setViewportSize({ width: 1067, height: 815 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await open(page);
  await hit(page, '#start', false);
  const before = await scene(page);
  await hit(page, help, false);
  await expect(page.locator(close)).toBeFocused();
  await observeBackdrop(page, 'wheel');
  await page.mouse.move(8, 8);
  await page.mouse.wheel(0, 350);
  await expect(page.locator('html')).toHaveAttribute('data-backdrop-prevented', 'true');
  expect(await scene(page)).toEqual(before);
  await page.keyboard.press('Escape');
  await expect(page.locator(help)).toBeFocused();
  await expect(page.locator(help)).toBeInViewport({ ratio: 1 });
  expect(await scene(page)).toEqual(before);

  await hit(page, help, false);
  await expect(page.locator(close)).toBeFocused();
  await observeBackdrop(page, 'wheel');
  await page.keyboard.down('Control');
  try {
    await page.mouse.wheel(0, 120);
    await expect(page.locator('html')).toHaveAttribute('data-backdrop-prevented', 'false');
  } finally {
    await page.keyboard.up('Control');
  }
});

test('the original fragment remains usable if native modal support is missing', async ({ page }) => {
  await page.setViewportSize({ width: 1067, height: 815 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: undefined });
  });
  await open(page);
  await hit(page, help, false);
  await expect(page).toHaveURL(/#game-guide$/);
  await expect(page.locator('#game-guide')).toBeInViewport();
  await expect(page.locator(dialog)).toHaveCount(0);
  expect((await scene(page)).scroll[1]).toBeGreaterThan(0);
});

test('a direct #game-guide bookmark remains an inline destination', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path + '#game-guide');
  await expect(page).toHaveURL(/#game-guide$/);
  const guide = page.locator('.clue-quiz-deck-tools #game-guide');
  await expect(guide).toBeVisible();
  // The guide can already be visible before the native smooth fragment scroll.
  // Wait for the actual anchor position, including the sticky-header spacing.
  await expect.poll(() => guide.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const { scrollTop, scrollHeight, clientHeight } = document.scrollingElement;
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    const target = Math.min(scrollHeight - clientHeight, Math.max(0, scrollTop + rect.top - inset - margin));
    return {
      scrolled: scrollTop > 0,
      atAnchor: Math.abs(scrollTop - target) <= 1,
      fullyVisible: rect.top >= header.bottom - .5 && rect.bottom <= innerHeight + .5,
    };
  })).toEqual({ scrolled: true, atAnchor: true, fullyVisible: true });
  await expect(page.locator(dialog)).toBeHidden();
});
