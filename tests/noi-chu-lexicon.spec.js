const { test, expect } = require('@playwright/test');

const pagePath = '/games/noi-chu.html';
const recordKey = 'tobirift:noi-chu:best';
const input = page => page.locator('#word-input');
const feedback = page => page.locator('#round-status');
const history = page => page.locator('#word-history li');

async function open(page, touch = false) {
  await page.addInitScript(key => {
    Math.random = () => 0;
    localStorage.setItem(key, '80');
  }, recordKey);
  await page.goto(pagePath);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  const start = page.locator('#start');
  await (touch ? start.tap() : start.click());
  await roundState(page, 'áo', 'O', 10, 20);
}

async function submit(page, word, touch = false) {
  await input(page).fill(word);
  const button = page.locator('#word-form button[type="submit"]');
  await (touch ? button.tap() : input(page).press('Enter'));
}

async function roundState(page, word, letter, turns, seconds) {
  await expect(page.locator('#current-word')).toHaveText(word);
  await expect(page.locator('#next-letter')).toHaveText(letter);
  await expect(page.locator('#turns-left')).toHaveText(String(turns));
  await expect(page.locator('#time-left')).toHaveText(`${seconds} giây`);
}

test('Nối chữ lets a correct-letter missing word be corrected without resetting the original deadline', async ({ page }) => {
  await open(page);
  await page.clock.runFor(1_100);
  await submit(page, '');
  await expect(feedback(page)).toHaveText('Hãy nhập một từ để nối.');
  await roundState(page, 'áo', 'O', 10, 19);

  for (const [word, advance, seconds] of [['ô chao', 900, 18], ['ô chao', 8_000, 10], ['ô máì', 9_999, 1]]) {
    await page.clock.runFor(advance);
    await submit(page, word);
    await expect(feedback(page)).toHaveAttribute('role', 'status');
    await expect(feedback(page)).toContainText('Chưa có từ này trong kho');
    await expect(feedback(page)).toContainText('bắt đầu bằng O');
    await roundState(page, 'áo', 'O', 10, seconds);
    await expect(input(page)).toHaveValue(word);
    await expect(input(page)).toBeFocused();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#hints-left')).toHaveText('3');
    await expect(page.locator('#longest-chain')).toHaveText('0');
    await expect(history(page)).toHaveCount(0);
  }
  // The last entry folds to the new “ô mai” key, but is neither canonical nor entirely accentless.
  await page.clock.runFor(1);
  await roundState(page, 'ăn', 'N', 9, 20);
  await expect(feedback(page)).toHaveText('Hết giờ! Bạn mất lượt này.');
  await expect(input(page)).toHaveValue('');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#hints-left')).toHaveText('3');
  await expect(history(page)).toHaveCount(0);
});

test('Nối chữ retains wrong-letter and known duplicate penalties, and protects the active streak on unknown words', async ({ page }) => {
  await open(page);
  await submit(page, '  Ô   TÔ  '.normalize('NFD'));
  await roundState(page, 'ô tô', 'O', 9, 20);
  await expect(history(page)).toHaveText(['ô tô']);
  await expect(page.locator('#score')).toHaveText('10');

  await page.clock.runFor(3_000);
  await submit(page, 'ong lau');
  await roundState(page, 'ô tô', 'O', 9, 17);
  await expect(page.locator('#longest-chain')).toHaveText('1');
  await expect(history(page)).toHaveText(['ô tô']);

  await submit(page, 'o mai');
  await roundState(page, 'ô mai', 'I', 8, 20);
  await expect(page.locator('#longest-chain')).toHaveText('2');
  await expect(history(page)).toHaveText(['ô tô', 'ô mai']);
  await expect(page.locator('#score')).toHaveText('20');

  await page.clock.runFor(2_100);
  await submit(page, 'chó'); // A known word with the wrong first letter.
  await roundState(page, 'ăn', 'N', 7, 20);
  await expect(feedback(page)).toHaveText('Từ phải bắt đầu bằng chữ I. Bạn mất lượt này.');

  await submit(page, 'nho');
  await roundState(page, 'nho', 'O', 6, 20);
  await page.clock.runFor(2_000);
  await submit(page, 'o to'); // Canonical spelling of the same prior answer after folding.
  await roundState(page, 'anh', 'H', 5, 20);
  await expect(feedback(page)).toHaveText('Từ này đã được dùng. Bạn mất lượt này.');
  await expect(page.locator('#longest-chain')).toHaveText('2');
  await expect(page.locator('#score')).toHaveText('30');
  await expect(page.locator('#hints-left')).toHaveText('3');
  await expect(history(page)).toHaveText(['ô tô', 'ô mai', 'nho']);
});

test.describe('Nối chữ touch controls', () => {
  test.use({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('keeps correction visible and plays a complete ten-word round with the old scoring and record', async ({ page }) => {
    await open(page, true);
    await page.locator('#hint').tap();
    await expect(feedback(page)).toHaveText('Gợi ý: ong (−2 điểm).');
    await expect(page.locator('#hints-left')).toHaveText('2');
    await expect(page.locator('#score')).toHaveText('-2');
    await page.clock.runFor(2100);
    await submit(page, 'ô hoa', true);
    await roundState(page, 'áo', 'O', 10, 18);
    await expect(feedback(page)).toBeInViewport({ ratio: 1 });
    await expect(input(page)).toBeInViewport({ ratio: 1 });
    await expect(input(page)).toHaveValue('ô hoa');
    await expect(page.locator('#hints-left')).toHaveText('2');
    await expect(page.locator('#score')).toHaveText('-2');

    const answers = ['ô mai', 'in', 'nắng', 'gạo', 'ốc sên', 'nồi', 'ít', 'táo', 'ong mật', 'trà'];
    for (const word of answers) await submit(page, word, true);
    await expect(page.locator('#board')).toHaveAttribute('data-phase', 'ended');
    await expect(page.locator('#turns-left')).toHaveText('0');
    await expect(page.locator('#game-summary')).toHaveText('Nối đúng! +10 điểm.');
    await expect(page.locator('#score')).toHaveText('98');
    await expect(page.locator('#longest-chain')).toHaveText('10');
    await expect(page.locator('#best-score')).toHaveText('98');
    await expect(history(page)).toHaveText(answers);
    expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('98');
    await page.locator('#restart').tap();
    await roundState(page, 'áo', 'O', 10, 20);
    await expect(input(page)).toBeFocused();
    await expect(history(page)).toHaveCount(0);
    await expect(page.locator('#hints-left')).toHaveText('3');
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best-score')).toHaveText('98');
  });
});

for (const colorScheme of ['light', 'dark']) {
  test.describe(`Nối chữ correction at 390×844 (${colorScheme})`, () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme, reducedMotion: 'reduce' });

    test('reveals the whole correction without obscuring the controls', async ({ page }) => {
      await open(page, true);
      await page.clock.runFor(3_100);
      const oldScroll = await page.evaluate(() => scrollY);
      await submit(page, 'ô chao', true);
      await expect(feedback(page)).toHaveText('Chưa có từ này trong kho. Thử từ khác bắt đầu bằng O.');
      await expect(feedback(page)).toBeInViewport({ ratio: 1 });
      await expect(input(page)).toBeFocused();
      await roundState(page, 'áo', 'O', 10, 17);
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#hints-left')).toHaveText('3');

      for (const selector of ['#word-input', '#time-left', '#hint', '#word-form button[type="submit"]']) {
        const element = page.locator(selector);
        await expect(element).toBeInViewport({ ratio: 1 });
        expect(await element.evaluate(node => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return node.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        }), selector).toBe(true);
      }
      expect(await page.evaluate(() => scrollY) - oldScroll).toBeLessThanOrEqual(64);

      await submit(page, 'ô mai', false);
      await roundState(page, 'ô mai', 'I', 9, 20);
      await expect(page.locator('#score')).toHaveText('10');
    });
  });
}
