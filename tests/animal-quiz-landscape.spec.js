const { test, expect } = require('@playwright/test');

const route = '/games/doan-con-vat.html';
const start = '#start';
const choices = '#answers button';
const recordKey = 'tobirift:doan-con-vat:best';
const foodRecordKey = 'tobirift:doan-mon-an:best';
const countryRecordKey = 'tobirift:doan-quoc-gia:best';

async function open(page, firstQuestion = null) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1003);
  await page.addInitScript(({ firstQuestion, recordKey, foodRecordKey, countryRecordKey }) => {
    localStorage.setItem(recordKey, '40');
    localStorage.setItem(foodRecordKey, '70');
    localStorage.setItem(countryRecordKey, '60');
    let index = 19;
    Math.random = () => {
      if (firstQuestion === null || index <= 0) return 0;
      return index-- === firstQuestion ? 0 : .999999;
    };
  }, { firstQuestion, recordKey, foodRecordKey, countryRecordKey });
  await page.goto(route);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.getByRole('link', { name: 'Cách chơi', exact: true })).toHaveAttribute('href', '#game-guide');
  await expect(page.getByRole('button', { name: 'Luyện tập', exact: true })).toHaveCount(0);
  await expect(page.locator('#time')).toHaveText('15 giây');
}

function boxes(page, selector) {
  return page.locator(selector).evaluateAll(elements => {
    const header = document.querySelector('.site-header');
    const safeTop = document.fullscreenElement ? 0 : header.getBoundingClientRect().bottom;
    return elements.map(el => {
      const rect = el.getBoundingClientRect();
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.height / 2;
      return {
        x, y, width: rect.width, height: rect.height,
        left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom,
        inView: rect.width > 0 && rect.height > 0 && rect.left >= -.1 && rect.right <= innerWidth + .1 &&
          rect.top >= safeTop - .1 && rect.bottom <= innerHeight + .1,
        hit: el.contains(document.elementFromPoint(x, y)),
      };
    });
  });
}

async function press(page, selector, touch, index = 0) {
  const target = (await boxes(page, selector))[index];
  expect(target?.inView && target?.hit, `${selector}[${index}]: ${JSON.stringify(target)}`).toBe(true);
  if (touch) await page.touchscreen.tap(target.x, target.y);
  else await page.mouse.click(target.x, target.y);
}

async function fit(page, width, { fullscreen = false } = {}) {
  const rects = await boxes(page, choices);
  expect(rects).toHaveLength(4);
  const [a, b, c, d] = rects;
  expect(rects.filter(rect => !rect.inView || !rect.hit || Math.min(rect.width, rect.height) < 48 ||
    Math.abs(rect.width - a.width) > .1 || Math.abs(rect.height - a.height) > .1)).toEqual([]);
  expect([c.x, d.x, b.y, d.y]).toEqual([a.x, b.x, a.y, c.y]);
  expect(c.top).toBeGreaterThan(a.bottom);
  expect(b.left).toBeGreaterThan(a.right);
  const gameElements = await boxes(page, '#score,#round,#time,#best,#game-status,#clues li');
  expect(gameElements.filter(rect => !rect.inView)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  if (!fullscreen) expect(await page.evaluate(() => scrollY)).toBe(0);
}

async function textAndArtFit(page, { sideBySide = false } = {}) {
  const images = page.locator('#answers .quiz-answer-image');
  await expect(images).toHaveCount(4);
  await expect.poll(() => images.evaluateAll(items => items.every(img => img.complete && img.naturalWidth > 0))).toBe(true);
  const issues = await page.locator('#clues li, #answers .quiz-answer-label, #answers img').evaluateAll((items, beside) =>
    items.flatMap(node => {
      const area = node.closest('li, button').getBoundingClientRect();
      const fits = r => r.top >= area.top - .1 && r.bottom <= area.bottom + .1 &&
        r.left >= area.left - .1 && r.right <= area.right + .1;
      if (node.matches('img')) {
        const rect = node.getBoundingClientRect();
        const label = node.nextElementSibling.getBoundingClientRect();
        const aligned = !beside || (rect.right <= label.left && rect.bottom > label.top && rect.top < label.bottom);
        return fits(rect) && aligned ? [] : [node.getAttribute('src')];
      }
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()].every(fits) ? [] : [node.textContent];
    }), sideBySide);
  expect(issues).toEqual([]);
}

for (const [width, height, colorScheme] of [
  [320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark'],
]) {
  const touch = width < 1000;
  test.describe(`Đoán con vật ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme, reducedMotion: 'reduce' });

    test('raw start, first question and real feedback all fit without scroll', async ({ page }) => {
      await open(page);
      await expect(page.locator('#play-area .quiz-intro-art')).toBeVisible();
      await expect(page.locator('#play-area .quiz-intro-art')).toHaveAttribute('src', /doan-con-vat\/intro\.svg$/);
      expect((await boxes(page, start))[0].height).toBeGreaterThanOrEqual(48);
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await press(page, start, touch);
      await expect(page.locator(choices).first()).toBeFocused();
      await fit(page, width);
      await textAndArtFit(page, { sideBySide: width === 640 || width === 844 });
      await expect(page.getByRole('button', { name: 'Hươu cao cổ', exact: true }).locator('img'))
        .toHaveAttribute('src', /huou-cao-co\.svg$/);
      if (touch) await press(page, choices, true, 3);
      else await page.keyboard.press('4');
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#game-status')).toHaveText('Chính xác! +10 điểm.');
      await fit(page, width);
      await page.clock.runFor(1300);
      await expect(page.locator('#round')).toHaveText('2/10');
      await fit(page, width);
      await expect(page.getByRole('button', { name: 'Ngựa vằn', exact: true }).locator('img'))
        .toHaveAttribute('src', /ngua-van\.svg$/);
    });
  });
}

test.describe('Đoán con vật short-landscape game flow', () => {
  const width = 640;
  test.use({ viewport: { width, height: 360 }, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' });

  test('15-second expiry, complete game, isolated high score and raw replay', async ({ page }) => {
    await open(page);
    await press(page, start, true);
    await page.clock.runFor(14999);
    await expect(page.locator('#time')).toHaveText('1 giây');
    await expect(page.locator('#game-status')).not.toContainText('Hết giờ');
    await page.clock.runFor(1);
    await page.keyboard.press('4');
    await expect(page.locator('#time')).toHaveText('0 giây');
    await expect(page.locator('#game-status')).toContainText('Hết giờ');
    await expect(page.locator('#score')).toHaveText('0');
    await fit(page, width);
    await page.clock.fastForward(1300);

    for (let n = 2; n <= 10; n++) {
      await expect(page.locator('#round')).toHaveText(`${n}/10`);
      await expect(page.locator('#time')).toHaveText('15 giây');
      await fit(page, width);
      if (n % 2 === 0) await page.keyboard.press('4');
      else await press(page, choices, true, 3);
      await expect(page.locator('#score')).toHaveText(String((n - 1) * 10));
      await page.clock.fastForward(1300);
    }

    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
    await expect(page.locator('#game-summary')).toContainText('9/10 câu · 90 điểm');
    await expect(page.locator('.game-end-links')).toBeVisible();
    await expect(page.locator(start)).toBeFocused();
    expect(await page.evaluate(keys => keys.map(key => localStorage.getItem(key)),
      [recordKey, foodRecordKey, countryRecordKey])).toEqual(['90', '70', '60']);
    await press(page, start, true);
    await expect(page.locator('#round')).toHaveText('1/10');
    await expect(page.locator('#time')).toHaveText('15 giây');
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best')).toHaveText('90');
    await fit(page, width);
  });

  test('long clues and an illustrated wrong answer stay fully readable', async ({ page }) => {
    await open(page, 16);
    await press(page, start, true);
    await expect(page.locator('#clues')).toContainText('Di chuyển bằng những cú nhảy với hai chân sau.');
    await expect(page.locator(choices).last()).toContainText('Chuột túi');
    await fit(page, width);
    await textAndArtFit(page, { sideBySide: true });

    await expect(page.locator(choices).first()).toContainText('Hươu cao cổ');
    await press(page, choices, true);
    await expect(page.locator('#game-status')).toHaveText('Chưa đúng. Đáp án: Chuột túi.');
    await expect(page.locator(choices).first()).toHaveAttribute('data-wrong', '');
    await expect(page.locator(choices).last()).toHaveAttribute('data-correct', '');
    await expect(page.locator('#score')).toHaveText('0');
    await fit(page, width);
    const overlaps = await page.locator('#answers :is([data-correct], [data-wrong])').evaluateAll(items =>
      items.flatMap(button => {
        const badge = getComputedStyle(button, '::after');
        const card = button.getBoundingClientRect();
        const right = card.right - button.clientLeft - parseFloat(badge.right);
        const top = card.top + button.clientTop + parseFloat(badge.top);
        const left = right - parseFloat(badge.width);
        const bottom = top + parseFloat(badge.height);
        const label = button.querySelector('.quiz-answer-label');
        const glyphs = document.createRange();
        glyphs.selectNodeContents(label);
        return [...glyphs.getClientRects()].some(rect =>
          rect.left < right && rect.right > left && rect.top < bottom && rect.bottom > top) ? [label.textContent] : [];
      }));
    expect(overlaps).toEqual([]);
  });

  test('native fullscreen and its exit keep all choices clickable', async ({ page }) => {
    await open(page);
    const fullscreen = '.clue-quiz-deck-tools .game-fullscreen';
    await press(page, fullscreen, true);
    await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed', 'true');
    await press(page, start, true);
    await fit(page, width, { fullscreen: true });
    await press(page, choices, true, 3);
    await expect(page.locator('#score')).toHaveText('10');
    await press(page, fullscreen, true);
    await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed', 'false');
    await fit(page, width);
  });
});

test.describe('Đoán con vật narrow portrait content', () => {
  const width = 320;
  test.use({ viewport: { width, height: 700 }, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' });

  test('the longest individual clue leaves the entire grid visible', async ({ page }) => {
    await open(page, 6);
    await press(page, start, true);
    await expect(page.locator('#clues')).toContainText('Thường nhảy lên khỏi mặt nước khi bơi theo đàn.');
    await expect(page.locator(choices).last()).toContainText('Cá heo');
    await fit(page, width);
    await textAndArtFit(page);
  });
});
