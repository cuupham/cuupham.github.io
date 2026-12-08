const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const bestKey = 'tobirift:xep-chu:best';
const letter = index => `#letters button:nth-child(${index + 1})`;
const firstWordSet = 'HUYENAC';

async function open(browser, baseURL, w, h, colorScheme) {
  const touch = w < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width: w, height: h }, colorScheme, isMobile: touch, hasTouch: touch,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.addInitScript(() => { Math.random = () => 0; });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/games/xep-chu.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { context, page, touch, errors };
}

async function measure(page) {
  return page.evaluate(() => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    function box(el) {
      const r = el.getBoundingClientRect();
      const contents = document.createRange();
      contents.selectNodeContents(el);
      const text = contents.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height, text: el.textContent.trim(),
        fit: r.y >= header - .25 && r.left >= -.25 && r.bottom <= innerHeight + .25 && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        labelFit: !text.width || text.left >= r.left - .25 && text.right <= r.right + .25 && text.bottom <= r.bottom + .25 && text.top >= r.top - .25,
        hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      };
    }
    const one = sel => box(document.querySelector(sel));
    const all = sel => [...document.querySelectorAll(sel)].map(box);
    return {
      phase: document.querySelector('#play-area').dataset.phase,
      center: innerWidth / 2, viewport: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      board: one('#board'), letters: all('#letters button'), status: one('#round-status'), word: one('.xep-chu-word'),
      time: one('#timer'), stats: all('.xep-chu-hud > *'), guide: one('#game-hint'), tools: all('.game-toolbar > *'),
      actions: all('#board .game-actions button'), start: one('#start'), replay: one('#restart'), links: all('.game-end-links a'),
    };
  });
}

function assertDeck(state, phase, before, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  expect(state.overflow).toBe(false);
  if (phase !== 'playing') {
    const button = phase === 'ready' ? state.start : state.replay;
    expect(button.fit && button.hit, 'real Start or Replay placement').toBe(true);
    expect(Math.min(button.w, button.h)).toBeGreaterThanOrEqual(44);
  }
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.center, 1);
  expect(state.board.fit && state.word.fit && state.status.fit && state.status.labelFit && state.guide.fit && state.time.fit).toBe(true);
  expect(state.letters).toHaveLength(7);
  for (const [i, piece] of state.letters.entries()) {
    expect(piece.fit && piece.labelFit && (phase !== 'playing' || piece.hit), `letter ${i + 1}`).toBe(true);
    expect(Math.min(piece.w, piece.h)).toBeGreaterThanOrEqual(44);
    expect(piece.w).toBeCloseTo(state.letters[0].w, 1);
    expect(piece.h).toBeCloseTo(state.letters[0].h, 1);
  }
  for (const group of [state.stats, state.tools, state.actions]) {
    for (const button of group) {
      expect(button.fit && button.labelFit && (group === state.actions && phase !== 'playing' || button.hit)).toBe(true);
      expect(button.w).toBeCloseTo(group[0].w, 1);
      expect(button.h).toBeCloseTo(group[0].h, 1);
      if (group !== state.stats) expect(Math.min(button.w, button.h)).toBeGreaterThanOrEqual(44);
    }
  }
  if (state.viewport <= 390) {
    for (const row of [state.letters.slice(0, 4), state.letters.slice(4)]) {
      expect(row.every(item => item.y === row[0].y)).toBe(true);
      expect((row[0].x + row.at(-1).x + row.at(-1).w) / 2).toBeCloseTo(state.center, 1);
    }
    expect(state.letters[4].y).toBeGreaterThan(state.letters[0].y);
  } else {
    expect(state.letters.every(item => item.y === state.letters[0].y)).toBe(true);
  }
  if (before) {
    for (const part of ['board', 'word', 'status']) {
      for (const dimension of ['x', 'y', 'w', 'h']) expect(state[part][dimension]).toBeCloseTo(before[part][dimension], 1);
    }
    for (const [i, piece] of state.letters.entries()) {
      expect(piece.x).toBeCloseTo(before.letters[i].x, 1);
      expect(piece.y).toBeCloseTo(before.letters[i].y, 1);
    }
  }
  if (phase === 'finished') {
    for (const link of state.links) {
      expect(link.fit && link.hit && link.h >= 44).toBe(true);
      expect(link.w).toBeCloseTo(state.links[0].w, 1);
      expect(link.h).toBeCloseTo(state.links[0].h, 1);
    }
  }
}

async function raw(page, touch, selector) {
  const p = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert], :disabled, [aria-disabled="true"]') };
  });
  expect(p.hit, `physical ${selector}`).toBe(true);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

async function rawWord(page, touch, word) {
  for (const char of word) {
    const index = firstWordSet.indexOf(char);
    await raw(page, touch, letter(index));
  }
}

for (const [w, h] of sizes) {
  for (const theme of ['dark', 'light']) {
    test(`seven letters, live verdict and the real 60s game fit at ${w}×${h} (${theme})`, async ({ browser, baseURL }) => {
      const { page, context, touch, errors } = await open(browser, baseURL, w, h, theme);
      try {
        const ready = await measure(page);
        assertDeck(ready, 'ready');
        await raw(page, touch, '#start');
        const playing = await measure(page);
        assertDeck(playing, 'playing', ready);
        expect(playing.letters.map(tile => tile.text).join('')).toBe(firstWordSet);
        await expect(page.locator('#timer')).toHaveText('60 giây');

        await rawWord(page, touch, 'AN');
        await expect(page.locator('#current-word')).toHaveText('AN');
        await raw(page, touch, '#submit-word');
        await expect(page.locator('#round-status')).toContainText('+20 điểm');
        await expect(page.locator('#score')).toHaveText('20');
        await rawWord(page, touch, 'AN');
        await raw(page, touch, '#submit-word');
        await expect(page.locator('#round-status')).toContainText('đã gửi');
        assertDeck(await measure(page), 'playing', ready);
        await rawWord(page, touch, 'YENAC');
        await raw(page, touch, '#submit-word');
        await expect(page.locator('#round-status')).toContainText('không hợp lệ');
        await expect(page.locator('#word-count')).toHaveText('1');
        await expect(page.locator('#score')).toHaveText('20');
        assertDeck(await measure(page), 'playing', ready);
        await rawWord(page, touch, 'CHUYENA');
        await expect(page.locator('#current-word')).toHaveText('CHUYENA');
        await expect(page.locator('#round-status')).toBeEmpty();
        assertDeck(await measure(page), 'playing', ready);
        await raw(page, touch, '#clear-word');
        await expect(page.locator('#current-word')).toHaveText('—');

        await page.clock.runFor(59_999);
        await expect(page.locator('#timer')).toHaveText('1 giây');
        assertDeck(await measure(page), 'playing', ready);
        await page.clock.runFor(1);
        await expect(page.locator('#timer')).toHaveText('0 giây');
        assertDeck(await measure(page), 'finished', ready);
        await expect(page.locator('#game-summary')).toContainText('20');
        await expect(page.locator('#restart')).toBeFocused();
        await expect(page.locator('#restart')).toHaveAccessibleDescription(/Hết giờ! Tổng điểm 20/);
        expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('20');
        await raw(page, touch, '#restart');
        assertDeck(await measure(page), 'playing', ready);
        expect((await measure(page)).letters.map(tile => tile.text).join('')).toBe('HUONGAT');
        await expect(page.locator('#timer')).toHaveText('60 giây');
        await expect(page.locator('#score')).toHaveText('0');
        await expect(page.locator('#best')).toHaveText('20');
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    });
  }
}

test('native keyboard buttons select instead of submitting, while focused board typing retains original scoring', async ({ browser, baseURL }) => {
  const { context, page, touch, errors } = await open(browser, baseURL, 1560, 918, 'light');
  try {
    await raw(page, touch, '#start');
    await expect(page.locator('#board')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator(letter(0))).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#current-word')).toHaveText('H');
    await page.keyboard.press('Tab');
    await expect(page.locator(letter(1))).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#current-word')).toHaveText('HU');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(page.locator('#current-word')).toHaveText('HUY');
    await page.keyboard.press('Backspace');
    await expect(page.locator('#current-word')).toHaveText('HU');
    for (const expected of [letter(1), letter(0), '#board']) {
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator(expected)).toBeFocused();
    }
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    for (const [word, score] of [['anh', 30], ['chua', 80], ['chuyen', 160]]) {
      await page.keyboard.type(word);
      await page.keyboard.press('Enter');
      await expect(page.locator('#score')).toHaveText(String(score));
    }
    await expect(page.locator('#word-count')).toHaveText('3');

    await page.keyboard.type('an');
    for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
    await expect(page.locator('#submit-word')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#score')).toHaveText('180');
    await expect(page.locator('#word-count')).toHaveText('4');
    await page.keyboard.type('an');
    await page.keyboard.press('Tab');
    await expect(page.locator('#clear-word')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#current-word')).toHaveText('—');

    await page.keyboard.press('Tab');
    await expect(page.locator('.game-toolbar-library')).toBeFocused();
    await page.keyboard.type('an');
    await page.keyboard.press('Backspace');
    await expect(page.locator('#current-word')).toHaveText('—');
    await expect(page.locator('#score')).toHaveText('180');
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

for (const [w, h] of [[640, 360], [844, 390]]) {
  test(`manual scroll and native fullscreen exit refit Start and real expiration at ${w}×${h}`, async ({ browser, baseURL }) => {
    const { context, page, touch, errors } = await open(browser, baseURL, w, h, 'dark');
    try {
      const scrollFor = async (selector, amount) => {
        await page.evaluate(({ selector, amount }) => {
          const r = document.querySelector(selector).getBoundingClientRect();
          const sticky = document.querySelector('.site-header').getBoundingClientRect().bottom;
          window.scrollBy({ top: Math.min(amount, r.top - sticky - 4), behavior: 'instant' });
        }, { selector, amount });
        expect((await measure(page)).scroll).toBeGreaterThan(0);
      };
      const enterFullscreen = async () => {
        await raw(page, touch, '.game-fullscreen');
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
        await page.clock.runFor(17);
      };
      const exitFullscreen = async () => {
        await page.evaluate(async () => {
          const nativeChange = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, {once: true}));
          await document.exitFullscreen();
          await nativeChange;
        });
        await page.clock.runFor(17);
        await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
      };

      await scrollFor('#start', 95);
      await raw(page, touch, '#start');
      assertDeck(await measure(page), 'playing', null, false);
      await expect(page.locator('#timer')).toHaveText('60 giây');
      await scrollFor('.game-fullscreen', 80);
      await enterFullscreen();
      await rawWord(page, touch, 'AN');
      await exitFullscreen();
      assertDeck(await measure(page), 'playing', null, false);
      await expect(page.locator('#current-word')).toHaveText('AN');
      await raw(page, touch, '#submit-word');
      await page.evaluate(() => window.scrollBy({ top: 130, behavior: 'instant' }));
      await page.clock.runFor(59_966);
      assertDeck(await measure(page), 'finished', null, false);
      await expect(page.locator('#best')).toHaveText('20');
      await raw(page, touch, '#restart');
      await scrollFor('.game-fullscreen', 85);
      await enterFullscreen();
      await page.clock.runFor(59_983);
      assertDeck(await measure(page), 'finished', null, false);
      await exitFullscreen();
      assertDeck(await measure(page), 'finished', null, false);
      await expect(page.locator('#restart')).toBeFocused();
      await expect(page.locator('#restart')).toHaveAccessibleDescription(/Hết giờ! Tổng điểm 0/);
      await expect(page.locator('#best')).toHaveText('20');
      await raw(page, touch, '#restart');
      assertDeck(await measure(page), 'playing', null, false);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('round expiration preserves real keyboard focus and scroll after Tab leaves the game', async ({ browser, baseURL }) => {
  const { context, page, touch } = await open(browser, baseURL, 640, 360, 'light');
  try {
    await raw(page, touch, '#start');
    await page.keyboard.type('an');
    await page.keyboard.press('Enter');
    await expect(page.locator('#score')).toHaveText('20');
    for (let i = 0; i < 13; i++) await page.keyboard.press('Tab');
    const related = page.locator('.game-related .game-card').first();
    await expect(related).toBeFocused();
    const chosenScroll = await related.evaluate(el => {
      const r = el.getBoundingClientRect();
      window.scrollBy({ top: r.top - innerHeight * .3, behavior: 'instant' });
      return scrollY;
    });
    expect(chosenScroll).toBeGreaterThan(100);

    await page.clock.runFor(60_000);
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
    await expect(page.locator('#best')).toHaveText('20');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('20');
    await expect(related).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(chosenScroll);

    // Returning to the game is deliberate and returns access to Replay.
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('.game-fullscreen')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('[data-game-restart]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#board')).toBeFocused();
    await expect(page.locator('#timer')).toHaveText('60 giây');
    assertDeck(await measure(page), 'playing', null, false);
  } finally {
    await context.close();
  }
});
