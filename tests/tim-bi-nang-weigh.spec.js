const { test, expect } = require('@playwright/test');

const recordKey = 'tobirift:tim-bi-nang:best';
const ball = (page, number) => page.locator('.tim-bi-nang-ball').nth(number - 1);
const weigh = page => page.locator('#weigh');
const history = page => page.locator('#history li');
const status = page => page.locator('#round-status');

async function openGame(page) {
  await page.addInitScript(key => {
    Math.random = () => 0; // Bi 1 is the heavier ball.
    localStorage.setItem(key, '100');
  }, recordKey);
  await page.goto('/games/tim-bi-nang.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
}

async function hit(page, locator, touch) {
  const atCenter = element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const cx = x + width / 2;
    const cy = y + height / 2;
    return { x: cx, y: cy, hit: element.contains(document.elementFromPoint(cx, cy)) };
  };
  if (!(await locator.evaluate(atCenter)).hit) {
    await locator.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  }
  const point = await locator.evaluate(atCenter);
  expect(point.hit).toBe(true);
  const scroll = await page.evaluate(() => scrollY);
  await (touch ? page.touchscreen.tap(point.x, point.y) : page.mouse.click(point.x, point.y));
  return scroll;
}

async function expectStatusInView(page) {
  const bounds = await status(page).evaluate(element => {
    const { top, bottom } = element.getBoundingClientRect();
    const sticky = document.querySelector('.site-header').getBoundingClientRect().bottom;
    return { top, bottom, sticky, height: window.innerHeight };
  });
  expect(bounds.top).toBeGreaterThanOrEqual(bounds.sticky - .5);
  expect(bounds.bottom).toBeLessThanOrEqual(bounds.height + .5);
}

async function assign(page, side, numbers, touch) {
  await hit(page, page.locator(`#sides input[value="${side}"]`), touch);
  for (const number of numbers) await hit(page, ball(page, number), touch);
}

async function firstComparison(page, touch) {
  // Intentionally place each pair out of numeric order.
  await assign(page, 'left', [3, 1], touch);
  await assign(page, 'right', [4, 2], touch);
  await hit(page, weigh(page), touch);
  await expect(page.locator('#weighings')).toHaveText('1 / 2');
  await expect(page.locator('#scale')).toHaveAttribute('data-tilt', 'left');
  await expect(history(page)).toHaveText(['Trái: 1, 3. Phải: 2, 4. Đĩa trái nặng hơn.']);
}

async function submitAnswer(page, touch, score) {
  const button = page.locator('#answer');
  await hit(page, button, touch);
  await expect(page.locator('#cancel-answer'))[score === '300' ? 'toBeVisible' : 'toBeHidden']();
  await hit(page, ball(page, 1), touch);
  await hit(page, button, touch);
  await expect(page.locator('#game-status')).toHaveText('Chính xác!');
  await expect(page.locator('#score')).toHaveText(score);
  await expect(page.locator('#restart')).toBeFocused();
  await expect(page.locator('#restart')).toHaveAccessibleDescription(new RegExp(`Chính xác!.*${score} điểm`));
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [1560, 918, 'dark']]) {
  const touch = width < 1000;
  test.describe(`${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    for (const swap of [false, true]) {
      test(`a ${swap ? 'pan swap' : 'repeated comparison'} keeps the remaining weighing`, async ({ page }) => {
        await openGame(page);
        await hit(page, page.locator('#start'), touch);
        await expect(page.locator('#answer')).toBeDisabled();
        await hit(page, weigh(page), touch);
        await expect(status(page)).toContainText('cùng số bi');
        await expect(page.locator('#weighings')).toHaveText('0 / 2');
        await firstComparison(page, touch);

        if (swap) {
          await assign(page, 'right', [1, 3], touch);
          await assign(page, 'left', [4, 2], touch);
          await expect(page.locator('#left-pan')).toHaveText('2 · 4');
          await expect(page.locator('#right-pan')).toHaveText('1 · 3');
        }
        const tilt = await page.locator('#scale').getAttribute('data-tilt');
        const weighTop = () => weigh(page).evaluate(element => element.getBoundingClientRect().top + scrollY);
        const controlTop = await weighTop();
        const scroll = await hit(page, weigh(page), touch);
        await expect(page.locator('#weighings')).toHaveText('1 / 2');
        await expect(history(page)).toHaveText(['Trái: 1, 3. Phải: 2, 4. Đĩa trái nặng hơn.']);
        await expect(page.locator('#scale')).toHaveAttribute('data-tilt', tilt);
        await expect(status(page)).toHaveText('Hai nhóm này đã cân. Đổi nhóm bi hoặc chọn Trả lời.');
        await expectStatusInView(page);
        expect(Math.abs(await weighTop() - controlTop)).toBeLessThan(.5);
        await expect(weigh(page)).toBeEnabled();
        await expect(page.locator('#answer')).toBeEnabled();
        await expect(page.locator('.tim-bi-nang-ball:enabled')).toHaveCount(9);
        await expect(page.locator('#score')).toHaveText('0');
        expect(await page.evaluate(() => scrollY)).toBe(scroll);

        // The same four balls split into different groups is a new comparison.
        await assign(page, 'left', [swap ? 3 : 2], touch);
        await assign(page, 'right', [swap ? 4 : 1], touch);
        await hit(page, weigh(page), touch);
        await expect(page.locator('#weighings')).toHaveText('2 / 2');
        await expect(history(page)).toHaveText([
          'Trái: 1, 3. Phải: 2, 4. Đĩa trái nặng hơn.',
          'Trái: 2, 3. Phải: 1, 4. Đĩa phải nặng hơn.',
        ]);
        await expect(page.locator('#scale')).toHaveAttribute('data-tilt', 'right');
        await expect(status(page)).toContainText('Đã dùng cả hai lần cân');
        await expect(weigh(page)).toBeDisabled();
        await expect(page.locator('.tim-bi-nang-ball:disabled')).toHaveCount(9);
        await expect(page.locator('#answer')).toBeFocused();
        await submitAnswer(page, touch, '200');
        await expect(page.locator('#best')).toHaveText('200');
        expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('200');

        await hit(page, page.locator('#restart'), touch);
        await expect(page.locator('#weighings')).toHaveText('0 / 2');
        await expect(history(page)).toHaveCount(0);
        await expect(page.locator('#history')).toBeHidden();
        await expect(page.locator('#best')).toHaveText('200');
        await firstComparison(page, touch);
        await submitAnswer(page, touch, '300');
        await expect(page.locator('#best')).toHaveText('300');
        expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('300');
      });
    }
  });
}

test('keyboard Enter keeps visible feedback and focus on the selected ball in landscape', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await openGame(page);
  await page.locator('#start').click();
  await expect(ball(page, 1)).toBeFocused();
  await page.keyboard.press('1');
  const right = page.locator('#sides input[value="right"]');
  await right.focus();
  await page.keyboard.press('Space');
  await expect(right).toBeChecked();
  await page.keyboard.press('2');
  await expect(ball(page, 2)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#weighings')).toHaveText('1 / 2');
  await ball(page, 2).evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const scroll = await page.evaluate(() => scrollY);
  await page.keyboard.press('Enter');
  await expect(page.locator('#weighings')).toHaveText('1 / 2');
  await expect(ball(page, 2)).toBeFocused();
  await expect(history(page)).toHaveCount(1);
  await expectStatusInView(page);
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  await page.keyboard.press('Space');
  await page.keyboard.press('1');
  await page.keyboard.press('Space');
  await expect(page.locator('#score')).toHaveText('300');
});
