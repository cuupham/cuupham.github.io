const { test, expect } = require('@playwright/test');

const food = 'doan-mon-an';
const country = 'doan-quoc-gia';
const choices = '#answers button';
const start = '#start';
const other = slug => slug === food ? country : food;
const nextClock = page => page.clock.fastForward(1300);

async function open(page, slug, firstQuestion = null) {
  // Pick the beginning between two 16 ms animation frames.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1003);
  await page.addInitScript(({ slug, otherSlug, firstQuestion }) => {
    localStorage.setItem(`tobirift:${slug}:best`, '40');
    localStorage.setItem(`tobirift:${otherSlug}:best`, '70');
    let firstShuffle = 21;
    Math.random = () => {
      if (firstQuestion === null || firstShuffle <= 0) return 0;
      const index = firstShuffle--;
      return index === firstQuestion ? 0 : .999999;
    };
  }, { slug, otherSlug: other(slug), firstQuestion });
  await page.goto(`/games/${slug}.html`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#time')).toHaveText('15 giây');
  await expect(page.getByText('Luyện tập', { exact: true })).toHaveCount(0);
}

async function geometry(page, selector) {
  return page.locator(selector).evaluateAll(elements => {
    const header = document.querySelector('.site-header');
    const top = document.fullscreenElement ? 0 : header.getBoundingClientRect().bottom;
    return elements.map(el => {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      return {
        x, y, left: r.left, top: r.top, bottom: r.bottom, right: r.right,
        width: r.width, height: r.height,
        inView: r.left >= -.1 && r.right <= innerWidth + .1 && r.top >= top - .1 &&
          r.bottom <= innerHeight + .1 && r.width > 0 && r.height > 0,
        hit: el.contains(document.elementFromPoint(x, y)),
      };
    });
  });
}

async function press(page, selector, touch, index = 0) {
  const bounds = (await geometry(page, selector))[index];
  expect(bounds?.inView && bounds.hit, `${selector} ${index}: ${JSON.stringify(bounds)}`).toBe(true);
  if (touch) await page.touchscreen.tap(bounds.x, bounds.y);
  else await page.mouse.click(bounds.x, bounds.y);
}

async function fit(page, viewport, { scroll = 0 } = {}) {
  const boxes = await geometry(page, choices);
  const [a, b, c, d] = boxes;
  expect(boxes).toHaveLength(4);
  expect(boxes.filter(box => !box.inView || !box.hit || Math.min(box.width, box.height) < 48)).toEqual([]);
  expect(boxes.every(box => Math.abs(box.width - a.width) < .1 && Math.abs(box.height - a.height) < .1)).toBe(true);
  expect([c.x, d.x, b.y, d.y]).toEqual([a.x, b.x, a.y, c.y]);
  expect(c.top).toBeGreaterThan(a.bottom);
  expect(b.left).toBeGreaterThan(a.right);
  expect((await geometry(page, '#score,#round,#time,#best,#game-status,#clues li')).every(box => box.inView)).toBe(true);
  expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth])).toEqual([scroll, viewport.width]);
  return boxes;
}

async function ensureFullText(page) {
  const bad = await page.locator('#clues li, #answers .quiz-answer-label').evaluateAll(items =>
    items.flatMap(el => {
      const area = el.closest('li, button').getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const clips = [...range.getClientRects()].filter(r =>
        r.left < area.left - .1 || r.right > area.right + .1 ||
        r.top < area.top - .1 || r.bottom > area.bottom + .1);
      return clips.length ? [el.textContent] : [];
    }));
  expect(bad).toEqual([]);
}

async function verifyPlayingArt(page, slug) {
  const options = page.locator('#answers .quiz-answer-image');
  const flag = page.locator('.quiz-feedback-image');
  await expect(flag).toHaveCount(0);
  if (slug === country) {
    await expect(options).toHaveCount(0);
    return;
  }
  await expect(options).toHaveCount(4);
  await expect.poll(() => options.evaluateAll(images =>
    images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
  const refs = await options.evaluateAll(images => images.map(image => image.getAttribute('src')));
  expect(new Set(refs).size).toBe(4);
  return refs;
}

for (const [width, height, colorScheme] of [
  [320,700,'dark'], [390,844,'light'], [640,360,'dark'], [844,390,'light'], [1560,918,'dark'],
]) {
  const touch = width < 1000;
  const viewport = { width, height };
  test.describe(`Clue quiz viewport ${width}×${height}`, () => {
    test.use({ viewport, isMobile: touch, hasTouch: touch, colorScheme, reducedMotion: 'reduce' });
    for (const slug of [food, country]) {
      test(`${slug}: raw start, equal full 2×2, feedback and next question fit without scrolling`, async ({ page }) => {
        await open(page, slug);
        const [startBox] = await geometry(page, start);
        expect(startBox.height).toBeGreaterThanOrEqual(48);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        await press(page, start, touch);
        await expect(page.locator(choices).first()).toBeFocused();
        await fit(page, viewport);
        await ensureFullText(page);
        const art = await verifyPlayingArt(page, slug);
        const last = page.locator(choices).last();
        await expect(last).toHaveText(slug === food ? /Bánh tráng cuốn thịt nướng/ : /Nhật Bản/);
        if (touch) await press(page, choices, true, 3);
        else await page.keyboard.press('4');
        await expect(page.locator('#score')).toHaveText('10');
        await expect(page.locator('#game-status')).toHaveText('Chính xác! +10 điểm.');
        const feedback = await fit(page, viewport);
        if (slug === country) {
          const flag = page.locator('.quiz-feedback-image');
          await expect(flag).toHaveAttribute('src', /jp\.svg$/);
          await expect.poll(() => flag.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
          expect((await geometry(page, '.quiz-feedback-image'))[0].inView).toBe(true);
        }
        await page.clock.runFor(1299);
        await expect(page.locator('#round')).toHaveText('1/10');
        await page.clock.runFor(1);
        await expect(page.locator('#round')).toHaveText('2/10');
        await expect(page.locator('#time')).toHaveText('15 giây');
        const advanced = await fit(page, viewport);
        await ensureFullText(page);
        const nextArt = await verifyPlayingArt(page, slug);
        if (slug === food) expect(nextArt).not.toEqual(art);
        if (width === 640 || width === 844) {
          // A result may use another line; the choices never jump a whole row.
          expect(Math.abs(feedback[0].top - advanced[0].top)).toBeLessThan(30);
        }
      });
    }
  });
}

test.describe('Exact short-landscape quiz rules and long content', () => {
  const viewport = { width: 640, height: 360 };
  test.use({ viewport, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' });

  for (const slug of [food, country]) {
    test(`${slug}: actual 15-second expiry, score, isolated storage and raw replay`, async ({ page }) => {
      await open(page, slug);
      await press(page, start, true);
      await expect(page.locator(choices).first()).toBeFocused();
      await page.clock.runFor(14999);
      await expect(page.locator('#time')).toHaveText('1 giây');
      await expect(page.locator('#game-status')).not.toContainText('Hết giờ');
      await page.clock.runFor(1);
      await page.keyboard.press('4');
      await expect(page.locator('#time')).toHaveText('0 giây');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#game-status')).toContainText('Hết giờ');
      if (slug === country) await expect(page.locator('.quiz-feedback-image')).toHaveAttribute('src', /jp\.svg$/);
      await fit(page, viewport);
      await nextClock(page);

      for (let round = 2; round <= 10; round++) {
        await expect(page.locator('#round')).toHaveText(`${round}/10`);
        await expect(page.locator('#time')).toHaveText('15 giây');
        await fit(page, viewport);
        if (round % 2 === 0) await page.keyboard.press('4');
        else await press(page, choices, true, 3);
        await expect(page.locator('#score')).toHaveText(String((round - 1) * 10));
        await nextClock(page);
      }
      await expect(page.locator('.play-area')).toHaveAttribute('data-phase', 'finished');
      await expect(page.locator('#game-summary')).toContainText('9/10 câu · 90 điểm');
      await expect(page.locator(start)).toBeFocused();
      await expect(page.locator(start)).toHaveText('Chơi lại');
      const records = await page.evaluate(({ slug, otherSlug }) => [
        localStorage.getItem(`tobirift:${slug}:best`), localStorage.getItem(`tobirift:${otherSlug}:best`),
      ], { slug, otherSlug: other(slug) });
      expect(records).toEqual(['90','70']);
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await press(page, start, true);
      await expect(page.locator('#round')).toHaveText('1/10');
      await expect(page.locator('#time')).toHaveText('15 giây');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('90');
      await fit(page, viewport);
    });
  }

  test('longest food clue is fully painted and all four targets remain usable', async ({ page }) => {
    await open(page, food, 9);
    await press(page, start, true);
    await expect(page.locator(choices).last()).toHaveText(/Bánh cuốn/);
    await expect(page.locator('#clues li').nth(1)).toHaveText('Cuộn khi lớp bánh còn mềm, thường có nhân mộc nhĩ và thịt băm.');
    await fit(page, viewport);
    await ensureFullText(page);
    await press(page, choices, true, 3);
    await expect(page.locator('#score')).toHaveText('10');
  });

  test('long German clue and Spain PNG feedback do not spoil the country choice', async ({ page, context }) => {
    await open(page, country, 12);
    await press(page, start, true);
    await expect(page.locator('#clues li').last()).toContainText('Oktoberfest');
    await fit(page, viewport);
    await ensureFullText(page);
    await verifyPlayingArt(page, country);
    await page.keyboard.press('1');
    await expect(page.locator('.quiz-feedback-image')).toHaveAttribute('src', /de\.svg$/);
    await fit(page, viewport);

    // A fresh page has a known Spain question. Its PNG is no clue before the answer.
    const spain = await context.newPage();
    await open(spain, country, 11);
    await press(spain, start, true);
    await expect(spain.locator(choices).last()).toHaveText(/Tây Ban Nha/);
    await verifyPlayingArt(spain, country);
    await spain.keyboard.press('4');
    const flag = spain.locator('.quiz-feedback-image');
    await expect(flag).toHaveAttribute('src', /es\.png$/);
    await expect.poll(() => flag.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    await fit(spain, viewport);
  });

  test('native fullscreen opens, stays playable and exits without hiding an answer', async ({ page }) => {
    await open(page, food);
    const fullscreen = '.clue-quiz-viewport .game-fullscreen';
    await press(page, fullscreen, true);
    await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed', 'true');
    await press(page, start, true);
    // Native fullscreen implementations can change the document scroll origin.
    const winScroll = await page.evaluate(() => scrollY);
    await fit(page, viewport, { scroll: winScroll });
    await press(page, choices, true, 3);
    await expect(page.locator('#score')).toHaveText('10');
    await press(page, fullscreen, true);
    await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed', 'false');
    const exitScroll = await page.evaluate(() => scrollY);
    await fit(page, viewport, { scroll: exitScroll });
  });
});


test.describe('Raw start and replay at the shortest portrait fixture', () => {
  const viewport = { width: 320, height: 700 };
  test.use({ viewport, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' });

  test('a long opening food clue leaves the timer below the sticky header', async ({ page }) => {
    await open(page, food, 9);
    await press(page, start, true);
    await expect(page.locator(choices).last()).toHaveText(/Bánh cuốn/);
    await expect(page.locator('#clues li').nth(1)).toContainText('mộc nhĩ và thịt băm');
    await fit(page, viewport);
    await ensureFullText(page);
    await press(page, choices, true, 3);
    await expect(page.locator('#score')).toHaveText('10');
  });

  test('food replay ignores stale end controls and keeps the timer and all four cards visible', async ({ page }) => {
    await open(page, food);
    await press(page, start, true);
    for (let round = 1; round <= 10; round++) {
      await expect(page.locator('#round')).toHaveText(`${round}/10`);
      await fit(page, viewport);
      await press(page, choices, true, 3);
      await expect(page.locator('#game-status')).toContainText('Chính xác');
      await nextClock(page);
    }
    await expect(page.locator('#game-summary')).toContainText('10/10 câu · 100 điểm');
    await expect(page.locator(start)).toBeFocused();
    await press(page, start, true);
    await expect(page.locator('#round')).toHaveText('1/10');
    await expect(page.locator('#time')).toHaveText('15 giây');
    await expect(page.locator('#best')).toHaveText('100');
    await fit(page, viewport);
  });
});
