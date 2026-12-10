const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const key = 'tobirift:nem-bong-ro:best';
const route = '/games/nem-bong-ro.html';
const buttons = ['#angle-down', '#angle-up', '#power-down', '#power-up'];
const parts = ['.nem-bong-ro-hud', '#court', '#angle', '#power', ...buttons, '#shoot', '#round-status', '#shot-feedback'];

async function open(page, seed = 0, best = 12) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.addInitScript(({ seed, best, key }) => {
    Math.random = () => seed;
    localStorage.setItem(key, String(best));
    const translate = CanvasRenderingContext2D.prototype.translate;
    CanvasRenderingContext2D.prototype.translate = function (x, y) {
      if (this.canvas.id === 'court') window.basketBall = { x, y };
      return translate.apply(this, arguments);
    };
  }, { seed, best, key });
  await page.goto(route);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
}

async function geometry(page, selectors = parts) {
  return page.evaluate(selectors => {
    const header = document.querySelector('.site-header');
    return {
      roof: document.fullscreenElement ? 0 : header.getBoundingClientRect().bottom,
      view: [innerWidth, innerHeight], scroll: [scrollX, scrollY], scrollWidth: document.documentElement.scrollWidth,
      boxes: Object.fromEntries(selectors.map(s => [s, document.querySelector(s).getBoundingClientRect().toJSON()])),
    };
  }, selectors);
}

function fit(layout, selector) {
  const box = layout.boxes[selector];
  expect(box.width, selector).toBeGreaterThan(0);
  expect(box.height, selector).toBeGreaterThan(0);
  expect(box.top, selector).toBeGreaterThanOrEqual(layout.roof - .5);
  expect(box.left, selector).toBeGreaterThanOrEqual(0);
  expect(box.right, selector).toBeLessThanOrEqual(layout.view[0] + .5);
  expect(box.bottom, selector).toBeLessThanOrEqual(layout.view[1] + .5);
  return box;
}

async function target(page, selector) {
  const measured = await geometry(page, [selector]);
  fit(measured, selector);
  const hit = await page.locator(selector).evaluate(el => {
    const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
    const x = (left + right) / 2, y = (top + bottom) / 2;
    return { x, y, width, height, reach: [[x,y],[left+4,y],[right-4,y],[x,top+4],[x,bottom-4]]
      .every(([x,y]) => el.contains(document.elementFromPoint(x, y))) };
  });
  expect(hit.width, selector).toBeGreaterThanOrEqual(44);
  expect(hit.height, selector).toBeGreaterThanOrEqual(44);
  expect(hit.reach, selector).toBe(true);
  return hit;
}

async function tap(page, selector, touch) {
  const { x, y } = await target(page, selector);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function measureAim(page, touch, expectedCourtWidth) {
  const layout = await geometry(page);
  for (const selector of parts) fit(layout, selector);
  for (const selector of [...buttons, '#shoot']) await target(page, selector);
  expect(layout.scrollWidth).toBe(layout.view[0]);
  const court = layout.boxes['#court'];
  if (expectedCourtWidth) expect(court.width).toBeCloseTo(expectedCourtWidth, 1);
  const field = layout.boxes['#angle'];
  expect(field.left).toBeGreaterThan(layout.boxes['#angle-down'].right);
  expect(field.right).toBeLessThan(layout.boxes['#angle-up'].left);
  expect(court.height / court.width).toBeCloseTo(310 / 520, 3);
  if (touch && layout.view[0] === 320) {
    expect(field.width).toBeGreaterThanOrEqual(170);
    expect(field.top).toBeGreaterThan(court.bottom);
    expect(layout.boxes['#power'].top).toBeGreaterThan(field.bottom);
  } else if (layout.view[0] >= 640) {
    expect(field.left).toBeGreaterThan(court.right);
    expect(field.width).toBeGreaterThanOrEqual(65);
  }
  if (layout.view[0] === 1560) expect(court.left + court.width / 2).toBeCloseTo(780, 0);
  return layout;
}

async function evidence(page, width, theme, state) {
  const out = process.env.TOBI_HOOP_EVIDENCE;
  if (!out) return;
  fs.mkdirSync(out, { recursive: true });
  const base = path.join(out, `hoop-${width}-${theme}-${state}`);
  const stateGeometry = await geometry(page, [...parts, '#start', '#restart', '#finish-practice']);
  fs.writeFileSync(base + '.json', JSON.stringify({ ...stateGeometry, text: await page.locator('#round-status').innerText() }, null, 2));
  await page.screenshot({ path: base + '.png' });
}

async function shoot(page, touch, secondClick = false) {
  await tap(page, '#shoot', touch);
  await expect(page.locator('#shoot')).toHaveAttribute('aria-disabled', 'true');
  if (secondClick) await tap(page, '#shoot', touch);
  await page.clock.runFor(2_500);
}

for (const [width, height, expectedCourtWidth] of [[320, 700, 296], [640, 360, 372.390625], [1560, 918, null]]) {
  for (const colorScheme of ['light', 'dark']) {
    test.describe(`basket precision ${width}×${height} ${colorScheme}`, () => {
      const touch = width < 1000;
      test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch });
      test('one true touch or mouse step at the score boundary, with court and all aim tools visible', async ({ page }) => {
        await open(page);
        await tap(page, '#start', touch);
        await expect(page.locator('#angle')).toHaveValue('55');
        await expect(page.locator('#power')).toHaveValue('70');
        expect(await page.evaluate(() => window.basketBall.x)).toBe(54);
        await expect(page.locator('#shot-feedback')).toHaveText('Đang chơi.');
        const before = await measureAim(page, touch, expectedCourtWidth);
        await evidence(page, width, colorScheme, 'aim');
        const plus = colorScheme === 'light';
        const initial = plus ? '87' : '92', chosen = plus ? '88' : '91';
        const step = plus ? '#power-up' : '#power-down';
        await page.locator('#power').fill(initial);
        await tap(page, step, touch);
        await expect(page.locator('#power')).toHaveValue(chosen);
        await expect(page.locator('#angle')).toHaveValue('55');
        await expect(page.locator('#power-value')).toHaveText(`${chosen}%`);
        await expect(page.locator('#aim-announcement')).toHaveText(`Lực ném: ${chosen} phần trăm.`);
        await expect(page.locator(step)).toHaveAccessibleName(`${plus ? 'Tăng' : 'Giảm'} lực ném 1 phần trăm`);
        await shoot(page, touch, true);
        await expect(page.locator('#round')).toHaveText('2/10');
        await expect(page.locator('#score')).toHaveText('3');
        await expect(page.locator('#hits')).toHaveText('1');
        await expect(page.locator('#shot-feedback')).toHaveText('Cú trước · Ném trúng! +3 điểm.');
        await expect(page.locator('#shot-context')).toHaveText('Vị trí mới: 3 điểm.');
        await expect(page.locator('#shot-context')).toHaveClass('sr-only');
        await expect(page.locator('#shot-value')).toHaveAttribute('aria-hidden', 'true');
        await expect(page.locator('#best')).toHaveText('12');
        const after = await measureAim(page, touch, expectedCourtWidth);
        expect(after.boxes['#court']).toEqual(before.boxes['#court']);
        expect(after.boxes['#round-status']).toEqual(before.boxes['#round-status']);
        await evidence(page, width, colorScheme, 'three');
      });
    });
  }
}

for (const [power, reason] of [
  [0, 'bóng thấp hơn vành'], [85, 'bóng rơi trước rổ'],
  [87, 'sát vành, chưa lọt'], [92, 'sát vành, chưa lọt'], [93, 'bóng bay quá xa'],
]) {
  test(`basket actually misses at 55°/${power}% and states ${reason} separately from the next stance`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 640, height: 360 }, colorScheme: 'dark', hasTouch: true, isMobile: true });
    try {
      const page = await context.newPage();
      await open(page);
      await tap(page, '#start', true);
      const before = await measureAim(page, true, 372.390625);
      await page.locator('#power').fill(String(power));
      await shoot(page, true);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#round')).toHaveText('2/10');
      await expect(page.locator('#shot-feedback')).toHaveText(`Cú trước · Ném trượt: ${reason}.`);
      await expect(page.locator('#shot-context')).toHaveText('Vị trí mới: 3 điểm.');
      const after = await measureAim(page, true, 372.390625);
      expect(after.boxes['#court']).toEqual(before.boxes['#court']);
      expect(after.boxes['#round-status']).toEqual(before.boxes['#round-status']);
      await evidence(page, 640, 'dark', `miss-${power}`);
    } finally { await context.close(); }
  });
}

for (const [seed, location, angle, power, step, count] of [
  [.4, 154, 55, 72, '#power-up', 2], [.9999, 304, 68, 50, '#angle-up', 1],
]) {
  test(`basket preserves the real ${count}-point result from x${location}`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await open(page, seed);
    await tap(page, '#start', false);
    expect(await page.evaluate(() => window.basketBall.x)).toBe(location);
    await page.locator('#angle').fill(String(angle));
    await page.locator('#power').fill(String(power));
    await tap(page, step, false);
    await expect(page.locator('#angle')).toHaveValue(String(angle + Number(step === '#angle-up')));
    await expect(page.locator('#power')).toHaveValue(String(power + Number(step === '#power-up')));
    await shoot(page, false);
    await expect(page.locator('#score')).toHaveText(String(count));
    await expect(page.locator('#hits')).toHaveText('1');
    await expect(page.locator('#shot-feedback')).toHaveText(`Cú trước · Ném trúng! +${count} điểm.`);
  });
}

test('basket native keyboard and actual touch drag coexist with the four one-unit steps and boundary focus', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await open(page);
    await tap(page, '#start', true);
    const angle = page.locator('#angle'), power = page.locator('#power');
    await angle.press('ArrowRight');
    await expect(angle).toHaveValue('56');
    await expect(power).toHaveValue('70');
    await tap(page, '#angle-down', true);
    await expect(angle).toHaveValue('55');
    await expect(page.locator('#aim-announcement')).toHaveText('Góc ném: 55 độ.');
    await angle.fill('69');
    const angleUp = page.locator('#angle-up');
    await tap(page, '#angle-up', true);
    await expect(angle).toHaveValue('70');
    await expect(angleUp).toBeFocused();
    await expect(angleUp).toHaveAttribute('aria-disabled', 'true');
    await tap(page, '#angle-up', true);
    await expect(angle).toHaveValue('70');
    await expect(angleUp).toBeFocused();
    await angle.press('Home');
    await expect(angle).toHaveValue('30');
    await expect(page.locator('#aim-announcement')).toHaveText('');
    await expect(page.locator('#angle-down')).toHaveAttribute('aria-disabled', 'true');

    // Physical drag on the native range; it is still useful for coarse aiming.
    const cdp = await context.newCDPSession(page);
    const { boxes } = await geometry(page, ['#power']);
    const r = boxes['#power'], y = r.top + r.height / 2, initial = r.left + r.width * .70;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: initial, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.left + 5, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(Number(await power.inputValue())).toBeLessThan(50);
    await cdp.detach();
    await power.fill('1');
    await tap(page, '#power-down', true);
    await expect(power).toHaveValue('0');
    await expect(page.locator('#power-down')).toBeFocused();
    await expect(page.locator('#power-down')).toHaveAttribute('aria-disabled', 'true');
    await power.fill('99');
    await tap(page, '#power-up', true);
    await expect(power).toHaveValue('100');
    await expect(page.locator('#power-up')).toBeFocused();
    await expect(page.locator('#power-up')).toHaveAttribute('aria-disabled', 'true');
    await measureAim(page, true, 372.390625);
  } finally { await context.close(); }
});

test('basket classic consumes exactly ten shots, restarts at 55°/70% and keeps the legacy best', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  await tap(page, '#start', false);
  await page.locator('#power').fill('87');
  await tap(page, '#power-up', false);
  await shoot(page, false, true);
  await expect(page.locator('#score')).toHaveText('3');
  await page.locator('#power').fill('0');
  for (let i = 2; i <= 10; i++) {
    await expect(page.locator('#round')).toHaveText(`${i}/10`);
    await shoot(page, false, true);
    if (i < 10) await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  }
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
  await expect(page.locator('#game-summary')).toHaveText('Tổng điểm 3 · Trúng 1/10 · Kỷ lục 12');
  await expect(page.locator('#restart')).toBeFocused();
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('12');
  await tap(page, '#restart', false);
  await expect(page.locator('#round')).toHaveText('1/10');
  await expect(page.locator('#best')).toHaveText('12');
  await expect(page.locator('#angle')).toHaveValue('55');
  await expect(page.locator('#power')).toHaveValue('70');
  await expect(page.locator('#court')).toBeFocused();
});

test('basket practice finish is reachable during flight and does not count or record the unfinished shot', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page);
  await page.locator('#basket-mode').selectOption('practice');
  await tap(page, '#start', false);
  await page.locator('#power').fill('87');
  await tap(page, '#power-up', false);
  await shoot(page, false);
  await expect(page.locator('#score')).toHaveText('3');
  await tap(page, '#shoot', false);
  await expect(page.locator('#shot-feedback')).toHaveText('Bóng đang bay…');
  await tap(page, '#finish-practice', false);
  await page.clock.runFor(3_000);
  await expect(page.locator('#game-summary')).toHaveText('Tổng điểm 3 · Trúng 1/1 · Không ghi kỷ lục');
  await expect(page.locator('#restart')).toBeFocused();
  await expect(page.locator('#best')).toHaveText('12');
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('12');
});

async function clickHeaderTheme(page) {
  const external = page.locator('.theme-toggle');
  const box = await external.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(external).toBeFocused();
  return external;
}

test('basket completing the real tenth shot leaves the header theme control focused without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page);
  await tap(page, '#start', false);
  await page.locator('#power').fill('0');
  for (let i = 1; i < 10; i++) await shoot(page, false);
  await expect(page.locator('#round')).toHaveText('10/10');
  await tap(page, '#shoot', false);
  await expect(page.locator('#shot-feedback')).toHaveText('Bóng đang bay…');
  const external = await clickHeaderTheme(page);
  const viewportScroll = await page.evaluate(() => [scrollX, scrollY]);
  const activeTheme = await page.locator('html').getAttribute('data-theme');
  await page.clock.runFor(2_500);
  await expect(page.locator('#game-status')).toHaveText('Đã ném hết 10 lượt!');
  await expect(external).toBeFocused();
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual(viewportScroll);
  await page.keyboard.press('Space');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', activeTheme);
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
});

test('basket practice aborted while focus is outside does not take it or scroll', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await open(page);
  await page.locator('#basket-mode').selectOption('practice');
  await tap(page, '#start', false);
  await tap(page, '#shoot', false);
  const external = await clickHeaderTheme(page);
  const viewportScroll = await page.evaluate(() => [scrollX, scrollY]);
  await page.locator('#finish-practice').evaluate(button => button.click());
  await page.clock.runFor(3_000);
  await expect(page.locator('#game-summary')).toHaveText('Tổng điểm 0 · Trúng 0/0 · Không ghi kỷ lục');
  await expect(external).toBeFocused();
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual(viewportScroll);
  await expect(page.locator('#restart')).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('12');
});
