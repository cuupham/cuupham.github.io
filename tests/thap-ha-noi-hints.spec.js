const { test, expect } = require('@playwright/test');

const recordKey = 'tobirift:thap-ha-noi:best';
const hint = page => page.locator('#hint');
const peg = (page, index) => page.locator('.thap-ha-noi-peg').nth(index);
const status = page => page.locator('#round-status');

async function openGame(page) {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({ moves: 18, score: 970 })), recordKey);
  await page.goto('/games/thap-ha-noi.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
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
  return touch ? page.touchscreen.tap(point.x, point.y) : page.mouse.click(point.x, point.y);
}

async function keyOn(page, locator, key = 'Enter') {
  await locator.evaluate(element => element.focus({ preventScroll: true }));
  await page.keyboard.press(key);
}

async function move(page, from, to) {
  await keyOn(page, peg(page, from));
  await keyOn(page, peg(page, to));
}

async function expectHint(page, label, left, from, to) {
  await expect(hint(page)).toHaveText(`${label} (${left})`);
  await expect(hint(page)).toHaveAccessibleName(`${label === 'Xem lại' ? 'Xem lại gợi ý' : 'Gợi ý'}, còn ${left} lượt mới`);
  await expect(hint(page)).toBeEnabled();
  const indexes = await page.locator('.thap-ha-noi-peg').evaluateAll(nodes =>
    nodes.flatMap((node, index) => node.classList.contains('is-hint') ? [index] : []));
  expect(indexes).toEqual([from, to].sort());
}

async function hintGeometry(page) {
  return page.evaluate(() => {
    const button = document.querySelector('#hint');
    const range = document.createRange();
    range.selectNodeContents(button);
    const buttonBox = button.getBoundingClientRect();
    const feedback = document.querySelector('#round-status').getBoundingClientRect();
    const topEdge = document.querySelector('.site-header').getBoundingClientRect().bottom;
    return {
      height: buttonBox.height, y: buttonBox.top, bottom: buttonBox.bottom,
      fits: [...range.getClientRects()].every(rect => rect.left >= buttonBox.left - .5 &&
        rect.right <= buttonBox.right + .5),
      rows: [...button.parentElement.querySelectorAll('button')].map(control =>
        control.getBoundingClientRect().top + scrollY),
      feedbackVisible: feedback.top >= topEdge - .5 && feedback.bottom <= innerHeight + .5,
      scrollY,
    };
  });
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [1560, 918, 'light']]) {
  const touch = width < 1000;
  test.describe(`${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    test('raw repeat shows the same move without buying the same hint again', async ({ page }) => {
      await openGame(page);
      await hit(page, page.locator('#start'), touch);
      await page.clock.runFor(1200);
      const initial = await hintGeometry(page);
      await hit(page, hint(page), touch);
      const firstFeedback = await status(page).textContent();
      expect(firstFeedback).toBe('Gợi ý: Chuyển đĩa số 1 từ cọc trái sang cọc giữa.');
      const first = await hintGeometry(page);
      expect(first.rows).toEqual(initial.rows);
      await hit(page, hint(page), touch);
      await hit(page, hint(page), touch);
      await expectHint(page, 'Xem lại', 2, 0, 1);
      await expect(status(page)).toHaveText(firstFeedback.replace('Gợi ý:', 'Xem lại:'));
      await expect(page.locator('#moves')).toHaveText('0');
      await expect(page.locator('#score')).toHaveText('1000');
      await expect(page.locator('#elapsed-time')).toHaveText('0:01');
      const current = await hintGeometry(page);
      expect(current.scrollY).toBe(first.scrollY);
      expect(current.rows).toEqual(first.rows);
      expect(current.height).toBeGreaterThanOrEqual(44);
      expect(current.fits).toBe(true);
      expect(current.feedbackVisible).toBe(true);
    });
  });
}

function solution(count, from, to, spare) {
  if (count === 0) return [];
  return [...solution(count - 1, from, spare, to), [from, to], ...solution(count - 1, spare, to, from)];
}

test('keyboard, Escape and undo cache only paid positions, including when quota is zero; replay resets', async ({ page }) => {
  await openGame(page);
  await keyOn(page, page.locator('#start'));
  await expect(peg(page, 0)).toBeFocused();
  await keyOn(page, hint(page));
  await expectHint(page, 'Xem lại', 2, 0, 1);

  await keyOn(page, peg(page, 0));
  await expect(peg(page, 0)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(peg(page, 0)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.thap-ha-noi-peg.is-hint')).toHaveCount(0);
  await keyOn(page, hint(page));
  await expectHint(page, 'Xem lại', 2, 0, 1);
  await expect(hint(page)).toBeFocused();
  await expect(status(page)).toHaveText('Xem lại: Chuyển đĩa số 1 từ cọc trái sang cọc giữa.');

  await move(page, 0, 1);
  await expect(hint(page)).toHaveText('Gợi ý (2)');
  await move(page, 0, 1); // The larger disc cannot follow onto the smaller one.
  await expect(status(page)).toContainText('Nước đi sai luật');
  await expect(page.locator('#moves')).toHaveText('1');
  await keyOn(page, hint(page));
  await expectHint(page, 'Xem lại', 1, 0, 2);
  await move(page, 0, 2);
  await expect(hint(page)).toHaveText('Gợi ý (1)');
  await keyOn(page, hint(page));
  await expectHint(page, 'Xem lại', 0, 1, 2);
  await page.keyboard.press('Enter');
  await expectHint(page, 'Xem lại', 0, 1, 2);
  await expect(hint(page)).toBeFocused();

  await keyOn(page, page.locator('#undo'));
  await expect(page.locator('#moves')).toHaveText('1');
  await keyOn(page, hint(page));
  await expectHint(page, 'Xem lại', 0, 0, 2);
  await keyOn(page, page.locator('#undo'));
  await expect(page.locator('#moves')).toHaveText('0');
  await keyOn(page, hint(page));
  await expectHint(page, 'Xem lại', 0, 0, 1);

  const moves = solution(4, 0, 2, 1);
  for (const [from, to] of moves.slice(0, 3)) await move(page, from, to);
  await expect(hint(page)).toHaveText('Gợi ý (0)');
  await expect(hint(page)).toBeDisabled();
  const latestMove = await status(page).textContent();
  await hit(page, hint(page), false);
  await expect(hint(page)).toHaveText('Gợi ý (0)');
  await expect(status(page)).toHaveText(latestMove);
  await expect(page.locator('.thap-ha-noi-peg.is-hint')).toHaveCount(0);
  await expect(page.locator('#moves')).toHaveText('3');
  await page.clock.runFor(2200);
  for (const [from, to] of moves.slice(3)) await move(page, from, to);
  await expect(page.locator('#moves')).toHaveText('15');
  await expect(page.locator('#score')).toHaveText('1000');
  await expect(page.locator('#elapsed-time')).toHaveText('0:02');
  await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
  await expect(page.locator('#best-score')).toHaveText('15 nước · 1000 điểm');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), recordKey)).toEqual({ moves: 15, score: 1000 });
  await expect(hint(page)).toBeDisabled();

  await expect(page.locator('#start')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(hint(page)).toHaveText('Gợi ý (3)');
  await expect(hint(page)).toBeEnabled();
  await expect(page.locator('#moves')).toHaveText('0');
  await expect(page.locator('#elapsed-time')).toHaveText('0:00');
  await expect(page.locator('#best-score')).toHaveText('15 nước · 1000 điểm');
  await keyOn(page, hint(page));
  await expectHint(page, 'Xem lại', 2, 0, 1);
});
