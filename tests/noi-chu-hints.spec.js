const { test, expect } = require('@playwright/test');

const recordKey = 'tobirift:noi-chu:best';
const hint = page => page.locator('#hint');
const input = page => page.locator('#word-input');
const feedback = page => page.locator('#round-status');

async function openGame(page) {
  await page.addInitScript(key => {
    Math.random = () => 7.5 / 118;
    localStorage.setItem(key, '80');
  }, recordKey);
  await page.goto('/games/noi-chu.html');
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
  await (touch ? page.touchscreen.tap(point.x, point.y) : page.mouse.click(point.x, point.y));
}

async function submit(page, word) {
  await expect(input(page)).toBeFocused();
  await page.keyboard.insertText(word);
  await page.keyboard.press('Enter');
}

async function enterShortTurn(page, touch) {
  await openGame(page);
  await hit(page, page.locator('#start'), touch);
  await expect(page.locator('#current-word')).toHaveText('bạn bè');
  await expect(page.locator('#turns-left')).toHaveText('10');
  await expect(page.locator('#hints-left')).toHaveText('3');
  await expect(hint(page)).toBeEnabled();
  for (const word of ['ếch', 'hồng', 'ghế']) await submit(page, word);
  await expect(page.locator('#score')).toHaveText('30');
  await expect(page.locator('#turns-left')).toHaveText('7');
  await expect(page.locator('#next-letter')).toHaveText('E');
}

async function requestDistinctHints(page, touch) {
  await hit(page, hint(page), touch);
  await expect(feedback(page)).toHaveText('Gợi ý: em (−2 điểm).');
  await expect(page.locator('#score')).toHaveText('28');
  await expect(page.locator('#hints-left')).toHaveText('2');
  await hit(page, hint(page), touch);
  await expect(feedback(page)).toContainText('Gợi ý: êm ấm (−2 điểm).');
  await expect(page.locator('#score')).toHaveText('26');
  await expect(page.locator('#hints-left')).toHaveText('1');
}

async function assertRoundFits(page) {
  const geometry = await page.locator('#board').evaluate(board => {
    const clip = board.getBoundingClientRect();
    const targets = ['#word-input', '#word-form button[type="submit"]', '#hint'];
    const controls = targets.map(selector => {
      const group = selector === '#hint' ? board.closest('.noi-chu-deck') : board;
      const { left, right, height } = group.querySelector(selector).getBoundingClientRect();
      const bounds = group.getBoundingClientRect();
      return { selector, left, right, height, groupLeft: bounds.left, groupRight: bounds.right };
    });
    const range = document.createRange();
    range.selectNodeContents(board.querySelector('#round-status'));
    const feedback = [...range.getClientRects()].map(({ left, right }) => ({ left, right }));
    return { clip: { left: clip.left, right: clip.right }, feedback, controls };
  });
  expect(geometry.feedback).not.toHaveLength(0);
  for (const rect of geometry.feedback) {
    expect(rect.left, 'feedback text left').toBeGreaterThanOrEqual(geometry.clip.left - .5);
    expect(rect.right, 'feedback text right').toBeLessThanOrEqual(geometry.clip.right + .5);
  }
  for (const rect of geometry.controls) {
    expect(rect.left, rect.selector).toBeGreaterThanOrEqual(rect.groupLeft - .5);
    expect(rect.right, rect.selector).toBeLessThanOrEqual(rect.groupRight + .5);
    expect(rect.height, rect.selector).toBeGreaterThanOrEqual(44);
  }
}

for (const [width, height, colorScheme] of [[320, 700, 'dark'], [390, 844, 'light'], [1560, 918, 'dark']]) {
  const touch = width < 1000;
  test.describe(`${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme, reducedMotion: 'reduce' });

    test('a third tap or click cannot buy a repeated hint; one hint carries to the next letter', async ({ page }) => {
      await enterShortTurn(page, touch);
      await page.clock.runFor(1_000);
      await requestDistinctHints(page, touch);
      await expect(input(page)).toBeFocused();
      await hit(page, hint(page), touch);
      await expect(page.locator('#score')).toHaveText('26');
      await expect(page.locator('#hints-left')).toHaveText('1');
      await expect(page.locator('#turns-left')).toHaveText('7');
      await expect(page.locator('#time-left')).toHaveText('19 giây');
      await expect(hint(page)).toBeDisabled();
      await expect(hint(page)).toHaveText(/Hết ở lượt này/);
      await expect(feedback(page)).toContainText('Không còn gợi ý mới ở lượt này.');
      await assertRoundFits(page);

      // An extra tap on a native disabled button can blur the input.
      // Refocus it normally, then verify unrelated feedback does not hide the reason.
      await hit(page, input(page), touch);
      await expect(input(page)).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(feedback(page)).toHaveText('Hãy nhập một từ để nối.');
      await expect(hint(page)).toHaveText(/Hết ở lượt này/);
      await page.keyboard.insertText('em');
      await hit(page, page.locator('#word-form button[type=submit]'), touch);
      await expect(page.locator('#score')).toHaveText('36');
      await expect(page.locator('#next-letter')).toHaveText('M');
      await expect(page.locator('#turns-left')).toHaveText('6');
      await expect(page.locator('#time-left')).toHaveText('20 giây');
      await expect(hint(page)).toBeEnabled();
      await expect(hint(page)).toHaveText('Gợi ý (1)');
      await expect(feedback(page)).toHaveText('Nối đúng! +10 điểm.');
      await hit(page, hint(page), touch);
      await expect(feedback(page)).toHaveText('Gợi ý: mèo (−2 điểm).');
      await expect(page.locator('#score')).toHaveText('34');
      await expect(page.locator('#hints-left')).toHaveText('0');
      await expect(hint(page)).toBeDisabled();
      await expect(hint(page)).toHaveText('Gợi ý (0)');
    });
  });
}

test('the exact timeout clears temporary exhaustion and keeps the unused hint; replay keeps the existing record', async ({ page }) => {
  await enterShortTurn(page, false);
  await requestDistinctHints(page, false);
  await expect(hint(page)).toBeDisabled();

  await page.clock.runFor(19_999);
  await expect(page.locator('#turns-left')).toHaveText('7');
  await expect(page.locator('#time-left')).toHaveText('1 giây');
  await expect(hint(page)).toBeDisabled();
  await page.clock.runFor(1);
  await expect(page.locator('#turns-left')).toHaveText('6');
  await expect(page.locator('#time-left')).toHaveText('20 giây');
  await expect(page.locator('#score')).toHaveText('26');
  await expect(page.locator('#hints-left')).toHaveText('1');
  await expect(hint(page)).toBeEnabled();
  await expect(hint(page)).toHaveText('Gợi ý (1)');
  await expect(feedback(page)).toHaveText('Hết giờ! Bạn mất lượt này.');
  await hit(page, hint(page), false);
  await expect(feedback(page)).toHaveText(/^Gợi ý: .+ \(−2 điểm\)\.$/);
  await expect(feedback(page)).not.toContainText('undefined');
  await expect(page.locator('#score')).toHaveText('24');
  await expect(hint(page)).toHaveText('Gợi ý (0)');

  for (let turns = 6; turns > 0; turns -= 1) await page.clock.fastForward(20_000);
  await expect(page.locator('#board')).toHaveAttribute('data-phase', 'ended');
  await expect(page.locator('#turns-left')).toHaveText('0');
  await expect(page.locator('#best-score')).toHaveText('80');
  await expect(page.locator('#game-summary')).toHaveText('Hết giờ! Bạn mất lượt này.');
  await expect(page.locator('#score')).toHaveText('24');
  await expect(page.locator('#longest-chain')).toHaveText('3');
  await expect(page.locator('#score')).toBeVisible();
  await expect(page.locator('#longest-chain')).toBeVisible();
  await expect(page.locator('#best-score')).toBeVisible();
  await expect(page.locator('#restart')).toBeFocused();
  expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('80');
  await page.keyboard.press('Enter');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#turns-left')).toHaveText('10');
  await expect(page.locator('#hints-left')).toHaveText('3');
  await expect(page.locator('#time-left')).toHaveText('20 giây');
  await expect(hint(page)).toBeEnabled();
  await expect(hint(page)).toHaveText('Gợi ý (3)');
  await expect(feedback(page)).toBeEmpty();
});
