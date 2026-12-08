const { expect, test } = require('@playwright/test');

const sizes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'light'], [844, 390, 'dark'], [1560, 918, 'dark']];
const path = '/games/tim-so-khac.html';
const cell = i => `#number-grid button:nth-child(${i + 1})`;
const odd = cell(24);
const key = 'tobirift:tim-so-khac:best';

async function open(browser, baseURL, w, h, colorScheme) {
  const touch = w < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width: w, height: h }, colorScheme,
    isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.addInitScript(() => { Math.random = () => .999; });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { context, page, touch, errors };
}

async function measure(page) {
  return page.evaluate(() => {
    const headerBottom = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    function rect(el) {
      const r = el.getBoundingClientRect();
      const text = document.createRange();
      text.selectNodeContents(el);
      const label = text.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height, text: el.textContent.trim(),
        fit: r.y >= headerBottom - .2 && r.bottom <= innerHeight + .2 && r.left >= -.2 && r.right <= innerWidth + .2 && r.width > 0 && r.height > 0,
        labelFit: label.left >= r.left - .2 && label.right <= r.right + .2 && label.top >= r.top - .2 && label.bottom <= r.bottom + .2,
        hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      };
    }
    const get = sel => rect(document.querySelector(sel));
    const all = sel => [...document.querySelectorAll(sel)].map(rect);
    return {
      board: get('#play-area'), cells: all('#number-grid button'),
      phase: document.querySelector('#play-area').dataset.phase,
      stats: all('.tim-so-khac-hud .stat-chip'), tools: all('.game-toolbar > *'),
      status: get('#round-status'), guide: get('#game-hint'),
      start: get('#start'), replay: get('#restart'), links: all('.game-end-links a'),
      center: innerWidth / 2, scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
}

function assertDeck(state, phase, baseline, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scrollY).toBe(0);
  expect(state.overflow).toBe(false);
  if (phase !== 'playing') {
    const button = phase === 'ready' ? state.start : state.replay;
    expect(button.fit && button.hit, 'opening or result action physically available').toBe(true);
    expect(Math.min(button.w, button.h)).toBeGreaterThanOrEqual(44);
  }
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.center, 1);
  expect(state.board.fit && state.status.fit && state.guide.fit).toBe(true);
  for (const [i, piece] of state.cells.entries()) {
    expect(piece.fit && piece.labelFit && (phase !== 'playing' || piece.hit), `number cell ${i + 1}`).toBe(true);
    expect(Math.min(piece.w, piece.h)).toBeGreaterThanOrEqual(44);
    expect(piece.w).toBeCloseTo(state.cells[0].w, 1);
    expect(piece.h).toBeCloseTo(state.cells[0].h, 1);
    expect(piece.x).toBeCloseTo(state.cells[i % 5].x, 1);
    expect(piece.y).toBeCloseTo(state.cells[i - (i % 5)].y, 1);
  }
  for (const group of [state.stats, state.tools]) {
    for (const item of group) {
      expect(item.fit && item.hit && item.labelFit).toBe(true);
      expect(item.w).toBeCloseTo(group[0].w, 1);
      expect(item.h).toBeCloseTo(group[0].h, 1);
    }
  }
  for (const tool of state.tools) expect(Math.min(tool.w, tool.h)).toBeGreaterThanOrEqual(44);
  if (baseline) {
    for (const part of ['board', 'status']) {
      for (const axis of ['x', 'y', 'w', 'h']) expect(state[part][axis]).toBeCloseTo(baseline[part][axis], 1);
    }
  }
  if (phase === 'finished') {
    for (const link of state.links) expect(link.fit && link.hit && link.h >= 44).toBe(true);
  }
}

async function raw(page, touch, selector) {
  const p = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert], :disabled') };
  });
  expect(p.hit, `raw tap ${selector}`).toBe(true);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

for (const [w, h, theme] of sizes) {
  test(`all 25 equal cells and true 15-second rounds stay in view at ${w}×${h}`, async ({ browser, baseURL }) => {
    const { context, page, touch, errors } = await open(browser, baseURL, w, h, theme);
    try {
      const ready = await measure(page);
      assertDeck(ready, 'ready');
      await raw(page, touch, '#start');
      const first = await measure(page);
      assertDeck(first, 'playing', ready);
      expect(first.cells.slice(0, 24).every(item => item.text === first.cells[0].text)).toBe(true);
      expect(first.cells[24].text).not.toBe(first.cells[0].text);
      await expect(page.locator(cell(0))).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator('.game-toolbar-library')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator(cell(0))).toBeFocused();
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowUp');
      await expect(page.locator(cell(0))).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowDown');
      await expect(page.locator(cell(6))).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator(cell(6))).toHaveAttribute('data-wrong', '');
      await expect(page.locator('#timer')).toHaveText('10 giây');
      await expect(page.locator('#round-status')).toContainText('mất 5 giây');
      await raw(page, touch, odd);
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#round')).toHaveText('2/10');
      await expect(page.locator('#round-status')).toContainText('Đúng rồi!');
      await page.clock.runFor(14999);
      await expect(page.locator('#timer')).toHaveText('1 giây');
      await expect(page.locator('#round')).toHaveText('2/10');
      await page.clock.runFor(1);
      await expect(page.locator('#timer')).toHaveText('15 giây');
      await expect(page.locator('#round')).toHaveText('3/10');
      await expect(page.locator('#round-status')).toContainText('Hết giờ.');
      for (let round = 3; round <= 10; round++) {
        await expect(page.locator('#round')).toHaveText(`${round}/10`);
        if (round === 10) {
          const hard = await measure(page);
          assertDeck(hard, 'playing', ready);
          expect(hard.cells.every(item => /^\d{4}$/.test(item.text))).toBe(true);
          expect(new Set(hard.cells.slice(0, 24).map(item => item.text)).size).toBe(1);
          expect(hard.cells[24].text).not.toBe(hard.cells[0].text);
        }
        await raw(page, touch, odd);
      }
      assertDeck(await measure(page), 'finished', ready);
      await expect(page.locator('#game-summary')).toContainText('90');
      await expect(page.locator('#restart')).toBeFocused();
      expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('90');
      await raw(page, touch, '#restart');
      assertDeck(await measure(page), 'playing', ready);
      await expect(page.locator('#timer')).toHaveText('15 giây');
      await expect(page.locator('#round')).toHaveText('1/10');
      await expect(page.locator('#best')).toHaveText('90');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

for (const [w, h] of [[640, 360], [844, 390]]) {
  test(`manual scroll and native fullscreen exit preserve active board and final replay at ${w}×${h}`, async ({ browser, baseURL }) => {
    const { context, page, touch, errors } = await open(browser, baseURL, w, h, 'dark');
    try {
      const preScroll = async (selector, amount) => {
        await page.evaluate(({ selector, amount }) => {
          const r = document.querySelector(selector).getBoundingClientRect();
          const sticky = document.querySelector('.site-header').getBoundingClientRect().bottom;
          window.scrollBy({ top: Math.min(amount, r.top - sticky - 4), behavior: 'instant' });
        }, { selector, amount });
        expect((await measure(page)).scrollY).toBeGreaterThan(0);
      };
      const enterFullscreen = async () => {
        await raw(page, touch, '.game-fullscreen');
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
        await page.clock.runFor(17);
      };
      const exitFullscreen = async () => {
        await page.evaluate(async () => {
          const nativeChange = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
          await document.exitFullscreen();
          await nativeChange;
        });
        await page.clock.runFor(17);
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
      };

      await preScroll('#start', 105);
      await raw(page, touch, '#start');
      assertDeck(await measure(page), 'playing', null, false);
      await expect(page.locator('#timer')).toHaveText('15 giây');
      await preScroll('.game-fullscreen', 65);
      await enterFullscreen();
      await raw(page, touch, odd);
      await expect(page.locator('#score')).toHaveText('10');
      await exitFullscreen();
      assertDeck(await measure(page), 'playing', null, false);
      await expect(page.locator(odd)).toBeFocused();
      await expect(page.locator('#timer')).toHaveText('15 giây');

      for (let round = 2; round < 10; round++) await raw(page, touch, odd);
      await preScroll(odd, 100);
      await raw(page, touch, odd);
      assertDeck(await measure(page), 'finished', null, false);
      await expect(page.locator('#restart')).toBeFocused();

      await raw(page, touch, '#restart');
      await preScroll('.game-fullscreen', 65);
      await enterFullscreen();
      for (let round = 1; round <= 10; round++) await raw(page, touch, odd);
      assertDeck(await measure(page), 'finished', null, false);
      await exitFullscreen();
      assertDeck(await measure(page), 'finished', null, false);
      await expect(page.locator('#restart')).toBeFocused();
      await expect(page.locator('#best')).toHaveText('100');
      await raw(page, touch, '#restart');
      await expect(page.locator('#timer')).toHaveText('15 giây');
      assertDeck(await measure(page), 'playing', null, false);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('a wrong choice with less than 5 seconds advances immediately and keeps the verdict visible', async ({ browser, baseURL }) => {
  const { context, page, touch } = await open(browser, baseURL, 640, 360, 'dark');
  try {
    const ready = await measure(page);
    await raw(page, touch, '#start');
    await page.clock.runFor(10_500);
    await expect(page.locator('#timer')).toHaveText('5 giây');
    await raw(page, touch, cell(0));
    await expect(page.locator('#round')).toHaveText('2/10');
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#timer')).toHaveText('15 giây');
    await expect(page.locator('#round-status')).toHaveText('Sai rồi, mất 5 giây. Hết giờ.');
    assertDeck(await measure(page), 'playing', ready);
  } finally {
    await context.close();
  }
});
