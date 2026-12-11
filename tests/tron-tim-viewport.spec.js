const { test, expect } = require('@playwright/test');
const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');

const layouts = [
  [320, 700], [390, 844], [568, 320], [640, 360], [844, 390], [1067, 815], [1560, 918],
];
const choices = '#game-actions button';
const storageKey = 'tobirift:tron-tim:best';

async function open(page, viaLibrary = false) {
  if (!viaLibrary) await page.goto('/games/tron-tim.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await expect(page.locator('main')).toHaveCSS('transform', 'none');
  await page.evaluate(() => {
    // Always hide under the table, but use its longest hint only in round one.
    let call = 0;
    Math.random = () => ++call % 2 ? .999 : call === 2 ? .55 : 0;
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

async function clickVisible(page, locator, touch) {
  const hit = await locator.evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const center = { x: x + width / 2, y: y + height / 2 };
    return { ...center, hit: element.contains(document.elementFromPoint(center.x, center.y)) };
  });
  expect(hit.hit).toBe(true);
  await (touch ? page.touchscreen.tap(hit.x, hit.y) : page.mouse.click(hit.x, hit.y));
}

async function evidence(page, name) {
  const directory = process.env.TOBI_TRON_MANGA_EVIDENCE;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: join(directory, `${name}.png`) });
}

async function tabUntil(page, control) {
  for (let i = 0; i < 30 && !await control.evaluate(el => el === document.activeElement); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(control).toBeFocused();
}

async function returnToChoices(page) {
  for (let i = 0; i < 8; i++) {
    if (await page.evaluate(selector => document.activeElement.matches(selector), choices)) return;
    await page.keyboard.press('Shift+Tab');
  }
  expect(await page.evaluate(selector => document.activeElement.matches(selector), choices)).toBe(true);
}

async function checkDeck(page, scroll = 0) {
  const facts = await page.evaluate(() => {
    const fullscreen = document.fullscreenElement;
    const sticky = fullscreen ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const rect = node => {
      const { x, y, width, height, right, bottom } = node.getBoundingClientRect();
      return { x, y, width, height, right, bottom,
        visible: x >= -.25 && right <= innerWidth + .25 && y >= sticky - .25 &&
          bottom <= innerHeight + .25 && width > 0 && height > 0,
        hit: node.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
      };
    };
    const board = rect(document.querySelector('.tron-tim-deck'));
    const tools = document.querySelector('.game-toolbar');
    const icon = rect(tools.querySelector('.game-fullscreen svg'));
    return {
      width: innerWidth, scroll: scrollY, board,
      toolbar: rect(tools),
      tools: [...tools.children].map(control => {
        const range = document.createRange();
        range.selectNodeContents(control);
        const text = range.getBoundingClientRect();
        const box = rect(control);
        return { ...box, shown: getComputedStyle(control).visibility === 'visible',
          contentFits: text.left >= box.x - .25 && text.right <= box.right + .25 &&
            text.top >= box.y - .25 && text.bottom <= box.bottom + .25 };
      }),
      icon,
      finished: document.querySelector('#play-area').dataset.phase === 'finished',
      guide: rect(document.querySelector('#game-guide')),
      content: [...document.querySelectorAll('#score, #time, #round, #best, #game-status')]
        .map(rect),
      choices: [...document.querySelectorAll('#game-actions button')].map(rect),
    };
  });
  expect(facts.board.visible).toBe(true);
  expect(Math.abs(facts.board.x + facts.board.width / 2 - facts.width / 2)).toBeLessThan(1);
  if (facts.width >= 1400) expect(facts.board.width).toBeGreaterThanOrEqual(700);
  if (facts.width === 640) expect(facts.board.width).toBeGreaterThanOrEqual(410);
  expect(facts.content.every(rect => rect.visible)).toBe(true);
  expect(facts.tools).toHaveLength(3);
  const [lead, , fullscreen] = facts.tools;
  const shows = facts.finished ? [false, false, true] : [true, true, true];
  expect(facts.tools.map(control => control.shown)).toEqual(shows);
  expect(facts.tools.every((control, index) => control.visible && control.hit === shows[index] && control.contentFits &&
    control.width >= 44 && control.height >= 44 &&
    Math.abs(control.width - lead.width) < .1 && Math.abs(control.height - lead.height) < .1)).toBe(true);
  expect(Math.abs(lead.x - facts.toolbar.x)).toBeLessThan(.1);
  expect(Math.abs(fullscreen.right - facts.toolbar.right)).toBeLessThan(.1);
  expect(Math.abs(facts.icon.x + facts.icon.width / 2 - fullscreen.x - fullscreen.width / 2)).toBeLessThan(.1);
  if (scroll === 0) expect(facts.scroll).toBe(0);
  return facts;
}

for (const [width, height] of layouts) {
  for (const colorScheme of ['light', 'dark']) {
    const touch = width < 1000;
    test.describe(`${width}×${height} ${colorScheme}`, () => {
      test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme, reducedMotion: 'reduce' });
      test('clue, timer and six equal choices stay playable without scrolling', async ({ page }) => {
        await open(page);
        await checkDeck(page);
        const label = `${width}x${height}-${colorScheme}`;
        await evidence(page, `${label}-ready`);
        await clickVisible(page, page.locator('#start'), touch);
        await expect(page.locator('#time')).toHaveText('15 giây');
        await expect(page.locator('#game-status')).toHaveText(/chỗ mọi người bày bát đĩa/);
        await expect(page.locator(choices).first()).toBeFocused();
        const live = await checkDeck(page);
        await expect(page.locator('.tron-tim-room-icon[aria-hidden=true]')).toHaveCount(6);
        await expect(page.locator('.tron-tim-reaction')).toBeHidden();
        expect(live.choices).toHaveLength(6);
        if (width === 568) expect(live.guide.visible).toBe(true);
        expect(live.choices.every(rect => rect.visible && rect.hit && rect.height >= 44 && rect.width >= 44)).toBe(true);
        expect(new Set(live.choices.map(rect => rect.x)).size).toBe(2);
        expect(new Set(live.choices.map(rect => rect.y)).size).toBe(3);
        await evidence(page, `${label}-active`);
        const areas = live.choices.map(rect => [rect.width, rect.height]);
        expect(areas.every(([w, h]) => Math.abs(w - areas[0][0]) < .1 && Math.abs(h - areas[0][1]) < .1)).toBe(true);

        await clickVisible(page, page.locator('[data-spot="table"]'), touch);
        await expect(page.locator('#score')).toHaveText('10');
        await expect(page.locator('#game-summary')).toHaveText('Đoán đúng! +10 điểm.');
        await expect(page.locator('[data-spot="table"]')).toHaveAttribute('data-result', 'correct');
        await expect(page.locator('.tron-tim-reaction')).toBeVisible();
        await expect(page.locator('.tron-tim-reaction')).toHaveCSS('animation-name', 'none');
        await expect(page.locator('.tron-tim-reaction-glee')).toBeVisible();
        await expect(page.locator('.tron-tim-reaction-anxious')).toBeHidden();
        await evidence(page, `${label}-correct`);
        expect((await checkDeck(page)).choices).toEqual(live.choices);
        await page.clock.runFor(1399);
        await expect(page.locator('#round')).toHaveText('1/10');
        await page.clock.runFor(1);
        await expect(page.locator('#round')).toHaveText('2/10');
        await expect(page.locator('.tron-tim-reaction')).toBeHidden();
        await expect(page.locator('#game-status')).toHaveText('Mình ngồi dưới mặt gỗ nơi bạn đặt sách vở.');
        expect((await checkDeck(page)).choices).toEqual(live.choices);
        await page.clock.runFor(14_999);
        await expect(page.locator('#time')).toHaveText('1 giây');
        await page.clock.runFor(1);
        await expect(page.locator('#time')).toHaveText('0 giây');
        await expect(page.locator('#game-summary')).toHaveText('Hết giờ! Chỗ trốn là Dưới gầm bàn.');
        await expect(page.locator('.tron-tim-reaction-anxious')).toBeVisible();
        expect((await checkDeck(page)).choices).toEqual(live.choices);
      });
    });
  }
}

for (const [width, height] of [[640, 360], [844, 390]]) {
  test(`${width}×${height} brings a scrolled verdict back before the next timer starts`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await clickVisible(page, page.locator('#start'), false);
    const correct = page.locator('[data-spot="table"]');
    await clickVisible(page, correct, false);
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'feedback');
    await expect(correct).toBeFocused();

    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, 110);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(100);
    expect(await page.locator('#time').evaluate(element =>
      element.getBoundingClientRect().top < document.querySelector('.site-header').getBoundingClientRect().bottom))
      .toBe(true);

    await page.clock.runFor(1399);
    await expect(page.locator('#round')).toHaveText('1/10');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'feedback');
    expect(await page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(100);

    await page.clock.runFor(1);
    await expect(page.locator('#round')).toHaveText('2/10');
    await expect(page.locator('#time')).toHaveText('15 giây');
    await expect(correct).toBeFocused();
    const next = await checkDeck(page);
    expect(next.choices).toHaveLength(6);
    expect(next.choices.every(rect => rect.visible && rect.hit)).toBe(true);

    await page.clock.runFor(14_999);
    await expect(page.locator('#time')).toHaveText('1 giây');
    await page.clock.runFor(1);
    await expect(page.locator('#time')).toHaveText('0 giây');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'feedback');
  });
}

test('pre-scrolled start, key shortcuts, native fullscreen and replay preserve the run', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(key => localStorage.setItem(key, '80'), storageKey);
  await open(page);
  await page.evaluate(() => window.scrollTo(0, 92));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.locator('#start').focus({ timeout: 1000 });
  await page.keyboard.press('Enter');
  await expect(page.locator('#time')).toHaveText('15 giây');
  await checkDeck(page, null);
  const fullscreen = page.locator('.game-fullscreen');
  await clickVisible(page, fullscreen, false);
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
  await checkDeck(page, null);
  await expect(fullscreen).toBeFocused();
  await page.evaluate(() => {
    window.fullscreenDigit = undefined;
    window.addEventListener('keydown', event => {
      if (event.key === '1') window.fullscreenDigit = event.defaultPrevented;
    }, { once:true });
  });
  await page.keyboard.press('1');
  expect(await page.evaluate(() => fullscreenDigit)).toBe(false);
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  await expect(page.locator('#game-summary')).toBeEmpty();
  await returnToChoices(page);
  await page.keyboard.press('1');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#game-summary')).toHaveText('Đoán sai. Chỗ trốn là Dưới gầm bàn.');
  await expect(page.locator('[data-spot="wardrobe"]')).toHaveAttribute('data-result', 'wrong');
  await clickVisible(page, fullscreen, false);
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
  await expect(fullscreen).toBeFocused();
  await checkDeck(page, null);
  await page.clock.runFor(1400);
  await page.keyboard.press('6');
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  await expect(page.locator('#score')).toHaveText('0');
  await returnToChoices(page);

  for (let round = 2; round <= 10; round++) {
    await expect(page.locator('#round')).toHaveText(`${round}/10`);
    await page.keyboard.press('6');
    await page.clock.runFor(1400);
  }

  await expect(page.locator('#score')).toHaveText('90');
  await expect(page.locator('#start')).toBeFocused();
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await expect(page.locator('#game-summary')).toHaveText('Đoán đúng 9/10 vòng.');
  await expect(page.locator('.game-end-record')).toBeHidden();
  await expect(page.locator('#best')).toHaveText('90');
  await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('90');
  await checkDeck(page, null);
  await evidence(page, '844x390-result');

  await clickVisible(page, page.locator('#start'), false);
  await expect(page.locator('#time')).toHaveText('15 giây');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#round')).toHaveText('1/10');
  await expect(page.locator('#best')).toHaveText('90');
  await checkDeck(page, null);
});

for (const { width, height, tool } of [
  { width: 1067, height: 815, tool: '.game-toolbar-library' },
  { width: 640, height: 360, tool: '.game-toolbar [data-game-restart]' },
]) {
  test(`Finishing transfers the focused duplicate to its visible equivalent at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const inLibrary = tool.includes('library');
    const filter = { cat: 'Trí tuệ', q: 'Trốn tìm', sort: 'title', page: '1' };
    if (inLibrary) {
      await page.goto(`/games/?${new URLSearchParams(filter)}#game-library-title`);
      const card = page.locator('.game-card[href="/games/tron-tim.html"]');
      await expect(card).toHaveCount(1);
      await card.click();
      await expect(page).toHaveURL(/\/games\/tron-tim\.html$/);
    }
    await open(page, inLibrary);
    await clickVisible(page, page.locator('#start'), false);
    const target = page.locator(tool);
    for (let round = 1; round <= 10; round++) {
      await expect(page.locator('#round')).toHaveText(`${round}/10`);
      await page.keyboard.press(round > 1 ? '6' : '1');
      if (round === 1) {
        await expect(page.locator('.tron-tim-reaction-anxious')).toBeVisible();
        await evidence(page, `${width}x${height}-wrong`);
      }
      if (round === 10) await tabUntil(page, target);
      await page.clock.runFor(1400);
    }
    await expect(page.locator('#best')).toHaveText('90');
    await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Toàn màn hình' })).toBeInViewport();
    const successor = inLibrary
      ? page.getByRole('link', { name: 'Về thư viện', exact: true })
      : page.getByRole('button', { name: 'Chơi lại', exact: true });
    await expect(successor).toBeFocused();
    await evidence(page, `${width}x${height}-result`);
    await clickVisible(page, successor, false);
    if (inLibrary) {
      await expect(page.locator('#game-search')).toHaveValue(filter.q);
      await expect.poll(() => Object.fromEntries(new URL(page.url()).searchParams)).toEqual(filter);
      await expect(page.locator('.game-card[href="/games/tron-tim.html"]')).toHaveCount(1);
    } else {
      await expect(page.locator(choices).first()).toBeFocused();
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('90');
      await evidence(page, `${width}x${height}-replay`);
    }
  });
}

test('normal motion verdict reacts only when a real answer resolves, then clears', async ({ page }) => {
  await page.setViewportSize({ width: 1067, height: 815 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await open(page);
  await clickVisible(page, page.locator('#start'), false);
  const reaction = page.locator('.tron-tim-reaction');
  await expect(reaction).toBeHidden();
  await clickVisible(page, page.locator('[data-spot="wardrobe"]'), false);
  await expect(reaction).toBeVisible();
  await expect(reaction).toHaveCSS('animation-name', 'tron-tim-ink-in');
  await expect(reaction).toHaveCSS('animation-duration', '0.12s');
  await expect(page.locator('.tron-tim-reaction-anxious')).toBeVisible();
  await expect(page.locator('#score')).toHaveText('0');
  await page.clock.runFor(1400);
  await expect(reaction).toBeHidden();
  await clickVisible(page, page.locator('[data-spot="table"]'), false);
  await expect(page.locator('.tron-tim-reaction-glee')).toBeVisible();
  await expect(page.locator('#score')).toHaveText('10');
});

test('200% text, keyboard choice and replay do not require horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const assertNoHorizontalScroll = async () => {
    await expect.poll(() => page.evaluate(() => ({
      fit: document.documentElement.scrollWidth === innerWidth, x: scrollX,
    }))).toEqual({ fit: true, x: 0 });
  };
  await assertNoHorizontalScroll();
  const timerWordLines = await page.locator('#time').evaluate(el => {
    const text = el.firstChild;
    const range = document.createRange();
    range.setStart(text, text.textContent.indexOf('giây'));
    range.setEnd(text, text.length);
    return range.getClientRects().length;
  });
  expect(timerWordLines).toBe(1);
  const start = page.locator('#start');
  await tabUntil(page, start);
  await page.keyboard.press('Enter');
  await expect(page.locator(choices).first()).toBeFocused();
  await assertNoHorizontalScroll();
  await evidence(page, '390x844-200-percent');
  for (let round = 1; round <= 10; round++) {
    await expect(page.locator('#round')).toHaveText(`${round}/10`);
    await page.keyboard.press('6');
    await page.clock.runFor(1400);
  }
  await expect(start).toBeFocused();
  await assertNoHorizontalScroll();
  await expect(page.locator('#best')).toHaveText('100');
  await page.keyboard.press('Enter');
  await expect(page.locator('#time')).toHaveText('15 giây');
});
