const { test, expect } = require('@playwright/test');

const path = '/games/dem-sao.html';
const phaseSelector = '#play-area';
const choicesSelector = '#choices button';
const starsSelector = '#star-field i';
const regions = ['.site-header', '.dem-sao-identity .game-heading', '.game-guide', '.dem-sao-hud', '#round-status', '#play-area', '#star-field', '#start', '.game-toolbar'];

async function openGame(page, seed = 0) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(seed => {
    let s = seed;
    Math.random = seed === 0 ? () => 0 : () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }, seed);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
  // Compare game phases, not movement from the initial page reveal.
  const main = page.locator('main');
  await expect(main).toHaveClass(/is-visible/);
  await expect(main).toHaveCSS('transform', 'none');
  return errors;
}

function metrics(page) {
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
    const { x, y, width, height, left, right, top, bottom } = document.querySelector(selector).getBoundingClientRect();
    return [selector, { x, y, width, height, left, right, top, bottom }];
  })), regions);
}

function expectSameStage(actual, expected) {
  const { y, top, bottom, height, ...geometry } = actual;
  const { y: expectedY, top: expectedTop, bottom: expectedBottom, height: expectedHeight, ...expectedGeometry } = expected;
  expect(geometry).toEqual(expectedGeometry);
  // Chromium may report 220px as 220 ± 2^-16 during phase changes. Preserve
  // horizontal geometry exactly and keep the height bound below a 1/64px layout step.
  expect(Math.abs(height - expectedHeight), 'play area height delta in CSS px').toBeLessThan(1 / 1024);
  // Keep rejecting vertical movement of 1/32 CSS px or more.
  const verticalTolerance = 1 / 32;
  for (const [edge, value, reference] of [['y', y, expectedY], ['top', top, expectedTop], ['bottom', bottom, expectedBottom]]) {
    expect(Math.abs(value - reference), 'play area ' + edge + ' offset in CSS px').toBeLessThan(verticalTolerance);
  }
}

test('stage comparison accepts measured subpixel noise but rejects real movement', () => {
  const stage = { x: 396, y: 260.9967041015625, width: 768, height: 360,
    left: 396, right: 1164, top: 260.9967041015625, bottom: 620.9967041015625 };
  const withOffset = offset => ({ ...stage, y: stage.y + offset,
    top: stage.top + offset, bottom: stage.bottom + offset });
  expectSameStage(withOffset(-0.0113525390625), stage);
  expect(() => expectSameStage(withOffset(1 / 32), stage)).toThrow();
  expect(() => expectSameStage(withOffset(1), stage)).toThrow();
  expect(() => expectSameStage({ ...stage, width: stage.width - 1 }, stage)).toThrow();

  const shortStage = { ...stage, height: 220, bottom: stage.top + 220 };
  const withHeight = height => ({ ...shortStage, height, bottom: shortStage.top + height });
  expectSameStage(withHeight(219.99998474121094), shortStage);
  expectSameStage(withHeight(220.00001525878906), shortStage);
  expect(() => expectSameStage(withHeight(220 + 1 / 1024), shortStage)).toThrow();
  expect(() => expectSameStage(withHeight(220 - 1 / 64), shortStage)).toThrow();
});

function expectInView(rect, width, height, topEdge) {
  expect(rect.width).toBeGreaterThan(0);
  expect(rect.top).toBeGreaterThanOrEqual(topEdge - .5);
  expect(rect.bottom).toBeLessThanOrEqual(height + .5);
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(width + .5);
}

async function rawCenter(page, selector, touch) {
  const hit = await page.locator(selector).first().evaluate(element => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    return { x, y, width, height, reachable: element.contains(document.elementFromPoint(x, y)) };
  });
  expect(hit.reachable).toBe(true);
  if (touch) await page.touchscreen.tap(hit.x, hit.y);
  else await page.mouse.click(hit.x, hit.y);
}

async function assertStars(page, length, width, height, header) {
  const stars = await page.locator(starsSelector).evaluateAll(elements => elements.map(element => {
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
    return { left, top, right, bottom, width, height,
      seen: element === document.elementFromPoint(left + width / 2, top + height / 2) };
  }));
  expect(stars).toHaveLength(length);
  for (const [index, star] of stars.entries()) {
    expectInView(star, width, height, header);
    expect(star.seen).toBe(true);
    expect(star.width).toBeGreaterThanOrEqual(10);
    expect(star.width).toBeLessThanOrEqual(15);
    for (const other of stars.slice(index + 1)) {
      expect(star.right <= other.left || star.left >= other.right ||
        star.bottom <= other.top || star.top >= other.bottom).toBe(true);
    }
  }
}

async function assertAnswerLayout(page, stage, width, height, header) {
  const answerLayout = await page.evaluate(() => {
    const rect = selector => [...document.querySelectorAll(selector)].map(el => {
      const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
      return { left, top, right, bottom, width, height,
        hit: el.contains(document.elementFromPoint(left + width / 2, top + height / 2)) };
    });
    return { choices: rect('#choices button'), form: rect('#guess, #guess-form button') };
  });
  for (const element of [...answerLayout.choices, ...answerLayout.form]) {
    expectInView(element, width, height, header);
    expect(element.hit).toBe(true);
    expect(element.height).toBeGreaterThanOrEqual(44);
    expect(element.top).toBeGreaterThan(stage.top);
    expect(element.bottom).toBeLessThan(stage.bottom);
  }
  const [a, b, c, d] = answerLayout.choices;
  expect(a.top).toBeCloseTo(b.top, 0);
  expect(c.top).toBeCloseTo(d.top, 0);
  expect(c.top).toBeGreaterThan(a.top);
  expect(a.left).toBeCloseTo(c.left, 0);
  expect(b.left).toBeCloseTo(d.left, 0);
  for (const option of [b, c, d]) {
    expect(option.width).toBeCloseTo(a.width, 0);
    expect(option.height).toBeCloseTo(a.height, 0);
  }
}

async function answerIndex(page, match) {
  const options = (await page.locator(choicesSelector).allTextContents()).map(Number);
  expect(new Set(options).size).toBe(4);
  const index = options.findIndex(match) + 1;
  expect(index).toBeGreaterThan(0);
  return index;
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light']]) {
  test.describe(`Đếm sao touch ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true, colorScheme });

    test('all stars and equal raw 2×2 choices share the same fully visible stage before and after the exact timers', async ({ page }) => {
      const errors = await openGame(page);
      const timer = page.getByRole('timer', { name: 'Còn lại' });
      await expect(timer).toHaveText('—');
      const ready = await metrics(page);
      const header = ready['.site-header'].bottom;
      expectInView(ready['#start'], width, height, header);
      expect(ready['#start'].height).toBeGreaterThanOrEqual(44);
      await page.evaluate(y => window.scrollTo(0, y), ready['.dem-sao-identity .game-heading'].top - header + 20);
      expect((await metrics(page))['.dem-sao-identity .game-heading'].top).toBeLessThan(header);
      await rawCenter(page, '#start', true);
      const watching = await metrics(page);
      const stage = watching['#play-area'];
      for (const key of ['.dem-sao-hud', '#play-area', '.game-toolbar', '#round-status', '.game-guide']) expectInView(watching[key], width, height, header);
      const playScroll = await page.evaluate(() => scrollY);
      expect(Math.abs((stage.left + stage.right) / 2 - width / 2)).toBeLessThan(1);
      await expect(page.locator('#answer-panel')).toBeHidden();
      await expect(page.locator('#round-status')).toBeFocused();
      await page.keyboard.press('1'); // No answers accepted while stars show.
      await expect(timer).toHaveText('3,0 giây');
      await page.clock.runFor(100);
      await expect(timer).toHaveText('2,9 giây');
      await page.clock.runFor(900);
      await expect(timer).toHaveText('2,0 giây');
      await page.clock.runFor(1999);
      await expect(timer).toHaveText('0,1 giây');
      await expect(page.locator(phaseSelector)).toHaveAttribute('data-phase', 'watching');
      await assertStars(page, 4, width, height, header);
      await expect(page.locator('#answer-panel')).toBeHidden();
      await expect(page.locator('#score')).toHaveText('0');
      await page.clock.runFor(1);

      await expect(page.locator(phaseSelector)).toHaveAttribute('data-phase', 'guessing');
      await expect(timer).toHaveText('—');
      await page.clock.runFor(250);
      await expect(timer).toHaveText('—');
      await expect(page.locator(starsSelector)).toHaveCount(0);
      await expect(page.getByRole('spinbutton', { name: 'Nhập số sao' })).not.toBeFocused();
      expect((await metrics(page))['#play-area']).toEqual(stage);
      await assertAnswerLayout(page, stage, width, height, header);
      const exact = await answerIndex(page, value => value === 4);
      await rawCenter(page, `${choicesSelector}:nth-of-type(${exact})`, true);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#answer-panel')).toBeHidden();
      await expect(page.locator('#start')).toBeFocused();
      expect((await metrics(page))['#play-area']).toEqual(stage);
      expect(await page.evaluate(() => scrollY)).toBe(playScroll);
      await rawCenter(page, '#start', true);

      await expect(timer).toHaveText('2,9 giây');
      await page.clock.runFor(50);
      await expect(timer).toHaveText('2,8 giây');
      await page.clock.runFor(2799);
      await expect(timer).toHaveText('0,1 giây');
      await expect(page.locator(phaseSelector)).toHaveAttribute('data-phase', 'watching');
      await assertStars(page, 5, width, height, header);
      await page.clock.runFor(1);
      await expect(timer).toHaveText('—');
      const near = await answerIndex(page, value => Math.abs(value - 5) === 1);
      await page.keyboard.press(String(near));
      await expect(page.locator('#score')).toHaveText('15');
      await expect(page.locator('#game-status')).toHaveText('Lệch 1 sao!');
      expect(errors).toEqual([]);
    });
  });
}

test.describe('Đếm sao: previous bottom-edge fixture at 320px', () => {
  test.use({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true, colorScheme: 'dark' });

  test('LCG seed15 retains the previously clipped star and admits only explicit manual input', async ({ page }) => {
    const errors = await openGame(page, 15);
    await rawCenter(page, '#start', true);
    await page.clock.runFor(2999);
    const live = await metrics(page);
    const field = live['#star-field'];
    const edge = await page.locator(starsSelector).evaluateAll(elements => {
      return Math.max(...elements.map(el => el.getBoundingClientRect().bottom));
    });
    expect(edge).toBeGreaterThan(field.top + .85 * field.height);
    await assertStars(page, 5, 320, 700, live['.site-header'].bottom);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.clock.runFor(1);
    await expect(page.locator('#guess')).not.toBeFocused();
    await rawCenter(page, '#guess', true);
    await expect(page.getByRole('spinbutton', { name: 'Nhập số sao' })).toBeFocused();
    await page.keyboard.insertText('5');
    await rawCenter(page, '#guess-form button', true);
    await expect(page.locator('#score')).toHaveText('10');
    expect(errors).toEqual([]);
  });
});

for (const [width, height, colorScheme] of [[1560, 918, 'dark'], [1560, 918, 'light'], [640, 360, 'dark']]) {
  const touch = width < 800;
  test.describe(`Đếm sao full game ${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, isMobile: touch, hasTouch: touch });

    test('large centered stage stays in place through all ten timings, spectrum of scores, result and Replay', async ({ page }) => {
      const errors = await openGame(page);
      await rawCenter(page, '#start', touch);
      const live = await metrics(page);
      const stage = live['#play-area'];
      const header = live['.site-header'].bottom;
      expect(stage.width).toBeGreaterThanOrEqual(touch ? 380 : 740);
      expect(stage.height).toBeGreaterThanOrEqual(touch ? 210 : 350);
      expectInView(stage, width, height, header);
      expect(stage.left + stage.width / 2).toBeCloseTo(width / 2, 0);
      for (let round = 1; round <= 10; round++) {
        const duration = 3000 - (round - 1) * 150;
        await page.clock.runFor(duration - 1);
        await expect(page.locator(starsSelector)).toHaveCount(3 + round);
        if (round === 10) await assertStars(page, 13, width, height, header);
        await expect(page.locator('#answer-panel')).toBeHidden();
        await page.clock.runFor(1);
        await expect(page.locator(starsSelector)).toHaveCount(0);
        expectSameStage((await metrics(page))['#play-area'], stage);
        const answer = await answerIndex(page, value => round === 1 ? value === 4 :
          round === 2 ? Math.abs(value - 5) === 1 : Math.abs(value - (round + 3)) >= 2);
        await rawCenter(page, `${choicesSelector}:nth-of-type(${answer})`, touch);
        await expect(page.locator('#score')).toHaveText(round === 1 ? '10' : '15');
        expectSameStage((await metrics(page))['#play-area'], stage);
        if (round < 10) await rawCenter(page, '#start', touch);
      }
      await expect(page.locator('#game-status')).toHaveText('Hết 10 vòng!');
      await expect(page.locator('#game-summary')).toHaveText('15 điểm · Đúng 1/10 vòng');
      await expect(page.locator('#game-overlay .game-end-record')).toContainText('Kỷ lục: 15');
      expect(await page.evaluate(() => localStorage.getItem('tobirift:dem-sao:best'))).toBe('15');
      await rawCenter(page, '#start', touch);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#round')).toHaveText('1/10');
      await expect(page.locator('#best')).toHaveText('15');
      await expect(page.locator(starsSelector)).toHaveCount(4);
      expect(await page.evaluate(() => scrollY)).toBe(0);
      expect(errors).toEqual([]);
    });
  });
}

async function tabTo(page, target, direction = 'Tab') {
  for (let i = 0; i < 14 && !await target.evaluate(el => el === document.activeElement); i++) {
    await page.keyboard.press(direction);
  }
  await expect(target).toBeFocused();
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [640, 360, 'light'], [1560, 918, 'dark']]) {
  const touch = width < 800;
  test.describe(`Đếm sao keyboard ownership at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme, isMobile: touch, hasTouch: touch });

    test('outside focus and digit survive the real preview boundary; Tab reentry accepts the same answer', async ({ page }) => {
      const errors = await openGame(page);
      await rawCenter(page, '#start', touch);
      await expect(page.locator('#round-status')).toBeFocused();
      const theme = page.locator('.theme-toggle');
      await tabTo(page, theme, 'Shift+Tab');
      const startScroll = await page.evaluate(() => scrollY);
      await page.clock.runFor(2999);
      await expect(page.locator(phaseSelector)).toHaveAttribute('data-phase', 'watching');
      await expect(page.locator('#time')).toHaveText('0,1 giây');
      await expect(theme).toBeFocused();
      await page.clock.runFor(1);
      await expect(page.locator(phaseSelector)).toHaveAttribute('data-phase', 'guessing');
      await expect(theme).toBeFocused();
      const key = String(await answerIndex(page, value => value === 4));
      await page.evaluate(() => {
        window.outsideGuessDigits = [];
        window.addEventListener('keydown', event => {
          if (event.target.matches('.theme-toggle') && /^[1-4]$/.test(event.key)) {
            window.outsideGuessDigits.push([event.key, event.defaultPrevented]);
          }
        });
      });

      await page.keyboard.press(key);
      await expect(theme).toBeFocused();
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#answer-panel')).toBeVisible();
      await expect(page.locator('#time')).toHaveText('—');
      expect(await page.evaluate(() => window.outsideGuessDigits)).toEqual([[key, false]]);
      expect(await page.evaluate(() => scrollY)).toBe(startScroll);

      // Guessing is intentionally untimed, even if the player left the game.
      await page.clock.runFor(20_000);
      await expect(page.locator(phaseSelector)).toHaveAttribute('data-phase', 'guessing');
      await expect(theme).toBeFocused();
      await tabTo(page, page.locator(choicesSelector).first());
      await page.keyboard.press(key);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator(phaseSelector)).toHaveAttribute('data-phase', 'feedback');
      await expect(page.locator('#start')).toHaveText('Vòng tiếp theo');
      await expect(page.locator('#start')).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(startScroll);
      expect(errors).toEqual([]);
    });
  });
}

test('status only takes live digits while focused; consumed, composing, repeated and modified keys cannot score', async ({ page }) => {
  await openGame(page);
  await rawCenter(page, '#start', false);
  await page.clock.runFor(3000);
  const status = page.locator('#round-status');
  await expect(status).toBeFocused();
  const key = String(await answerIndex(page, value => value === 4));

  const results = await status.evaluate((el, key) => {
    const dispatch = init => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const untouched = [
      dispatch({ isComposing: true }), dispatch({ repeat: true }), dispatch({ altKey: true }),
      dispatch({ ctrlKey: true }), dispatch({ metaKey: true }),
    ];
    el.addEventListener('keydown', event => event.preventDefault(), { capture: true, once: true });
    return { untouched, consumed: dispatch({}) };
  }, key);
  expect(results).toEqual({ untouched: [false, false, false, false, false], consumed: true });
  await expect(page.locator('#score')).toHaveText('0');

  await status.evaluate(el => el.blur());
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press(key);
  await expect(page.locator('#score')).toHaveText('0');
  await tabTo(page, page.locator('.game-toolbar-library'));
  await page.keyboard.press(key);
  await expect(page.locator('.game-toolbar-library')).toBeFocused();
  await expect(page.locator('#score')).toHaveText('0');

  // Verify that routing a key to the status is not enough when it doesn't own focus.
  const canceled = await status.evaluate((el, key) => !el.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  ), key);
  expect(canceled).toBe(false);
  await expect(page.locator('#score')).toHaveText('0');
  await status.focus();
  await page.keyboard.press(key);
  await expect(page.locator('#score')).toHaveText('10');
  await expect(page.locator('#start')).toBeFocused();
});

test('number field keeps digits until native Enter submits, and option Enter/Space activate their own choices', async ({ page }) => {
  await openGame(page);
  await rawCenter(page, '#start', false);
  await page.clock.runFor(3000);
  const input = page.locator('#guess');
  await tabTo(page, input);
  await page.keyboard.press('4');
  await expect(input).toHaveValue('4');
  await expect(page.locator(phaseSelector)).toHaveAttribute('data-phase', 'guessing');
  await expect(page.locator('#score')).toHaveText('0');
  await page.keyboard.press('Enter');
  await expect(page.locator('#score')).toHaveText('10');
  await expect(page.locator('#start')).toBeFocused();

  for (const [gameRound, buttonKey, total] of [[2, 'Enter', '20'], [3, 'Space', '30']]) {
    await page.keyboard.press('Enter');
    await expect(page.locator('#round-status')).toBeFocused();
    await page.clock.runFor(3000 - (gameRound - 1) * 150);
    const index = await answerIndex(page, value => value === gameRound + 3);
    await tabTo(page, page.locator(`${choicesSelector}:nth-of-type(${index})`));
    await page.keyboard.press(buttonKey);
    await expect(page.locator('#score')).toHaveText(total);
    await expect(page.locator('#start')).toBeFocused();
  }
});
