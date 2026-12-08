const { test, expect } = require('@playwright/test');

const recordKey = 'tobirift:tim-kho-bau:best';
const cell = (page, index) => page.locator(`#board [data-index="${index}"]`);

async function openGame(page, randomValues = [0], record = null) {
  await page.addInitScript(({ randomValues, record, recordKey }) => {
    let calls = 0;
    Math.random = () => randomValues[calls++ % randomValues.length];
    if (record !== null) localStorage.setItem(recordKey, record);
  }, { randomValues, record, recordKey });
  await page.goto('/games/tim-kho-bau.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await expect(page.locator('#board button')).toHaveCount(64);
}

async function hit(page, locator, touch) {
  const target = element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const center = { x: x + width / 2, y: y + height / 2 };
    return { ...center, hit: element.contains(document.elementFromPoint(center.x, center.y)) };
  };
  if (!(await locator.evaluate(target)).hit) {
    await locator.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  }
  const point = await locator.evaluate(target);
  expect(point.hit).toBe(true);
  const before = await page.evaluate(() => scrollY);
  await (touch ? page.touchscreen.tap(point.x, point.y) : page.mouse.click(point.x, point.y));
  return before;
}

async function hint(locator, state, word, details) {
  await expect(locator).toHaveAttribute('data-state', state);
  await expect(locator).toHaveText(word, { useInnerText: true });
  await expect(locator).toHaveAttribute('aria-label', new RegExp(details));
  await expect(locator).toHaveAttribute('aria-disabled', 'true');
}

for (const [width, height, colorScheme] of [[390, 844, 'light'], [1560, 918, 'dark']]) {
  const touch = width < 1000;
  test.describe(`clue refresh at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    test('a previously dug clue changes from hot to warm after a chest is found', async ({ page }) => {
      await openGame(page);
      await hit(page, page.locator('#start'), touch);
      await expect(page.locator('#digs')).toHaveText('20');
      await hit(page, cell(page, 8), touch);
      await hint(cell(page, 8), 'hot', 'Nóng', 'Nóng\\. Rương gần nhất cách 1 ô');
      await expect(page.locator('#digs')).toHaveText('19');
      const hotColor = await cell(page, 8).evaluate(node => getComputedStyle(node).backgroundColor);

      const before = await hit(page, cell(page, 0), touch);
      await hint(cell(page, 8), 'warm', 'Ấm', 'Ấm\\. Rương gần nhất cách 2 ô');
      expect(await cell(page, 8).evaluate(node => getComputedStyle(node).backgroundColor)).not.toBe(hotColor);
      await expect(page.locator('#round-status')).toHaveText('Tìm được rương! +100 điểm. Đã tìm 1 / 5 rương. Gợi ý đã cập nhật.');
      await expect(page.locator('#score')).toHaveText('100');
      await expect(page.locator('#found')).toHaveText('1 / 5');
      await expect(page.locator('#digs')).toHaveText('19');
      await expect(page.locator('#board [data-state="covered"]')).toHaveCount(62);
      await expect(cell(page, 1)).toHaveAttribute('aria-label', 'Hàng 1, cột 2. Chưa đào.');
      await expect(cell(page, 0)).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(before);
    });
  });
}

test('all existing hints follow remaining chests; keyboard victory retires clues and replay resets them', async ({ page }) => {
  // The first two draws put chests at 0 and 9; the others stay at 2, 3 and 4.
  await openGame(page, [0, .13, 0, 0, 0], '200');
  await page.locator('#start').click();
  await expect(cell(page, 0)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(cell(page, 8)).toBeFocused();
  await page.keyboard.press('Space');
  await hint(cell(page, 8), 'hot', 'Nóng', 'cách 1 ô');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await hint(cell(page, 16), 'warm', 'Ấm', 'cách 2 ô');

  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await hint(cell(page, 8), 'hot', 'Nóng', 'cách 1 ô');
  await hint(cell(page, 16), 'warm', 'Ấm', 'cách 2 ô');
  await expect(page.locator('#round-status')).not.toContainText('Gợi ý đã cập nhật');
  await expect(page.locator('#digs')).toHaveText('18');

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await hint(cell(page, 8), 'cold', 'Lạnh', 'cách ít nhất 3 ô');
  await hint(cell(page, 16), 'cold', 'Lạnh', 'cách ít nhất 3 ô');
  await expect(page.locator('#score')).toHaveText('200');
  await expect(page.locator('#found')).toHaveText('2 / 5');
  await expect(page.locator('#digs')).toHaveText('18');
  await expect(page.locator('#board [data-state="covered"]')).toHaveCount(60);
  await expect(cell(page, 9)).toBeFocused();

  // Cells 2/3/4 can still be located by keyboard and all are real finds.
  await page.keyboard.press('ArrowUp');
  for (let count = 0; count < 3; count++) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#found')).toHaveText('5 / 5');
  await expect(page.locator('#score')).toHaveText('500');
  await expect(page.locator('#digs')).toHaveText('18');
  await expect(page.locator('#best')).toHaveText('500');
  await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
  await expect(page.locator('#round-status')).toHaveText('Bạn thắng! Bạn tìm đủ 5 rương và ghi 500 điểm.');
  await expect(page.locator('#board :is([data-state="hot"], [data-state="warm"], [data-state="cold"])')).toHaveCount(0);
  await hint(cell(page, 8), 'dug', '—', 'Đã đào\\. Không còn rương chưa tìm thấy');
  await expect(page.locator('#board [data-state="covered"]')).toHaveCount(57);
  await expect(page.locator('#board [data-state="revealed"]')).toHaveCount(0);
  expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('500');

  await expect(page.locator('#restart')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(cell(page, 0)).toBeFocused();
  await expect(page.locator('#board [data-state="covered"]')).toHaveCount(64);
  await expect(page.locator('#digs')).toHaveText('20');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#best')).toHaveText('500');
});

test('twenty failed digs still end the game and reveal the untouched chests', async ({ page }) => {
  await openGame(page, [0], '400');
  await page.locator('#start').click();
  for (let index = 8; index < 28; index++) await cell(page, index).click();
  await expect(page.locator('#digs')).toHaveText('0');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#found')).toHaveText('0 / 5');
  await expect(page.locator('#game-status')).toHaveText('Hết lượt đào!');
  await expect(page.locator('#board [data-state="revealed"]')).toHaveCount(5);
  await expect(cell(page, 0)).toHaveAttribute('aria-label', 'Hàng 1, cột 1. Rương chưa tìm thấy.');
  await expect(page.locator('#board [data-state="covered"]')).toHaveCount(39);
  await expect(page.locator('#board [aria-disabled="true"]')).toHaveCount(64);
  expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('400');
});
