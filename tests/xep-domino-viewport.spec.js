const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const storageKey = 'tobirift:xep-domino:best';
const pinned = '#left-end .xep-domino-pips, #right-end .xep-domino-pips';
const now = Date.parse('2026-01-01T00:00:00Z');

async function open(browser, baseURL, [width, height], theme, seed = 26) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme: theme,
    reducedMotion: 'reduce', isMobile: touch, hasTouch: touch,
  });
  await context.addInitScript(({ seed, storageKey }) => {
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    if (!localStorage.getItem(storageKey)) localStorage.setItem(storageKey, '40');
  }, { seed, storageKey });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.url().startsWith(baseURL) && response.status() >= 400) errors.push(response.url());
  });
  page.on('requestfailed', request => {
    if (request.url().startsWith(baseURL)) errors.push(request.url());
  });
  await page.goto('/games/xep-domino.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  return { page, context, touch, errors };
}

async function measure(page) {
  return page.evaluate(() => {
    const sticky = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const box = el => {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const range = document.createRange();
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      const clip = el.closest('#hand')?.getBoundingClientRect();
      return {
        x, y, w: r.width, h: r.height, top: r.top, bottom: r.bottom,
        text: el.textContent.trim(), disabled: el.disabled, label: el.getAttribute('aria-label'),
        fit: r.width > 0 && r.height > 0 && r.left >= -.25 && r.right <= innerWidth + .25 && r.top >= sticky - .25 &&
          r.bottom <= innerHeight + .25 && (!clip || (clip.top <= r.top + .25 && clip.bottom >= r.bottom - .25)),
        textFit: !t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit: [[x, y], [x, r.top + 2], [x, r.bottom - 2], [r.left + 2, y], [r.right - 2, y]]
          .every(([hitX, hitY]) => el.contains(document.elementFromPoint(hitX, hitY))),
      };
    };
    const one = sel => box(document.querySelector(sel));
    const all = sel => [...document.querySelectorAll(sel)].map(box);
    const track = document.querySelector('#track'), hand = document.querySelector('#hand');
    return {
      vw: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      gameScroll: document.querySelector('.xep-domino-game').scrollTop,
      board: one('#board'), table: one('.xep-domino-table'), track: one('#track'), feedback: one('#round-status'),
      counters: all('.xep-domino-counts > span'), stats: all('.hud .stat-chip'), guide: one('summary'),
      hand: all('#hand button'), commands: all('.xep-domino-ends button'), tools: all('.game-toolbar > *').filter(item => item.w), start: one('#start'),
      restart: one('#restart'), result: one('#game-summary'), links: all('.game-end-links a'),
      handScroll: hand.scrollTop, trackScroll: track.scrollLeft, trackMax: track.scrollWidth - track.clientWidth,
      ends: all('#left-end strong, #right-end strong').map(x => x.text),
    };
  });
}

function fits(item, text = false) {
  expect(item.fit && (!text || item.textFit), JSON.stringify(item)).toBe(true);
}
function target(item, text = true) {
  fits(item, text);
  expect(item.hit, JSON.stringify(item)).toBe(true);
  expect(Math.min(item.w, item.h)).toBeGreaterThanOrEqual(44);
}
function fit(s, phase, hand = 7) {
  expect(s.scroll).toBe(0);
  expect(s.gameScroll).toBe(0);
  expect(s.overflow).toBe(false);
  expect(s.board.x).toBeCloseTo(s.vw / 2, 1);
  if (s.vw >= 896) {
    expect(s.table.x).toBeCloseTo(s.vw / 2, 1);
    expect(s.table.w).toBeGreaterThan(700);
  }
  [s.board, s.table, s.track, ...s.counters, ...s.stats].forEach(item => fits(item));
  [s.guide, ...s.tools, ...s.commands].forEach(item => target(item));
  expect(s.commands).toHaveLength(4);
  for (const item of s.commands) {
    expect(item.w).toBeCloseTo(s.commands[0].w, 1);
    expect(item.h).toBeCloseTo(s.commands[0].h, 1);
  }
  if (phase === 'playing') {
    fits(s.feedback, true);
    expect(s.feedback.text).not.toBe('');
    if (hand <= 7) {
      expect(s.hand).toHaveLength(hand);
      s.hand.forEach(item => target(item));
      expect(s.handScroll).toBe(0);
    }
  } else if (phase === 'ready') {
    target(s.start);
    fits(s.result, true);
  } else {
    target(s.restart);
    s.links.forEach(item => target(item));
    fits(s.result, true);
  }
}

async function raw(page, touch, selector) {
  const point = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert], :disabled, [aria-disabled="true"]') };
  });
  expect(point.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

const end = slot => slot ? '#right-end' : '#left-end';
const index = slot => `#hand button:nth-child(${slot})`;
async function place(page, touch, slot, side) {
  await raw(page, touch, index(slot));
  await raw(page, touch, end(side));
}
async function afterTurn(page) {
  await page.clock.runFor(5000);
  await expect(page.locator('#left-end')).toBeEnabled();
}

for (const size of sizes) for (const theme of ['light', 'dark']) {
  test(`ready, hand, invalid move, pinned ends and original AI at ${size.join('×')} (${theme})`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await open(browser, baseURL, size, theme);
    try {
      fit(await measure(page), 'ready');
      await raw(page, touch, '#start');
      const hand = await measure(page);
      fit(hand, 'playing');
      await expect(page.locator('#board')).toBeFocused();
      await expect(page.locator('#best')).toHaveText('40');
      await expect(page.locator('#stock-count')).toHaveText('14');
      await expect(page.locator('#opponent-count')).toHaveText('7');
      await expect(page.locator('#hand-count')).toHaveText('7');
      await expect(page.locator(index(1))).toHaveAccessibleName('Quân 1, 4 và 5 chấm');
      await expect(page.locator(index(6))).toHaveAccessibleName('Quân 6, 0 và 4 chấm');
      await expect(page.locator('#draw')).toBeDisabled();
      await expect(page.locator('#pass')).toBeDisabled();
      await raw(page, touch, index(1));
      await expect(page.locator(index(1))).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#left-end')).toHaveClass(/is-match/);
      await expect(page.locator('#right-end')).toHaveClass(/is-match/);
      await raw(page, touch, '#left-end');
      await expect(page.locator('#chain li')).toHaveCount(1);
      await expect(page.locator('#round-status')).toHaveText('Bạn đã đặt quân 4–5. Đến lượt máy.');
      expect((await measure(page)).ends).toEqual(['4', '5']);
      await page.clock.runFor(419);
      await expect(page.locator('#stock-count')).toHaveText('14');
      await page.clock.runFor(1);
      await expect(page.locator('#round-status')).toHaveText('Máy đang rút quân.');
      await expect(page.locator('#stock-count')).toHaveText('13');
      await page.clock.runFor(239);
      await expect(page.locator('#stock-count')).toHaveText('13');
      await page.clock.runFor(1);
      await expect(page.locator('#stock-count')).toHaveText('12');
      await page.clock.runFor(240);
      await expect(page.locator('#stock-count')).toHaveText('11');
      await expect(page.locator('#chain li')).toHaveCount(1);
      await page.clock.runFor(240);
      const turned = await measure(page);
      fit(turned, 'playing', 6);
      expect(turned.ends).toEqual(['4', '2']);
      await raw(page, touch, index(1));
      await expect(page.locator('#right-end')).not.toHaveClass(/is-match/);
      await raw(page, touch, '#right-end');
      await expect(page.locator('#round-status')).toHaveText('Quân 1–5 không khớp đầu phải.');
      await expect(page.locator('#chain li')).toHaveCount(2);
      await expect(page.locator('#hand-count')).toHaveText('6');
      await expect(page.locator('#stock-count')).toHaveText('11');
      fit(await measure(page), 'playing', 6);
      await page.keyboard.press('2');
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#right-end')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#right-end')).toHaveAccessibleName('Đầu phải, 2 chấm, khớp quân đã chọn');
      await page.keyboard.press('Enter');
      await expect(page.locator('#chain li')).toHaveCount(3);
      expect((await measure(page)).ends).toEqual(['4', '0']);
      await expect(page.locator('#score')).toHaveText('0');
      await afterTurn(page);
      for (const [slot, side] of [[3, 0], [4, 1], [3, 1], [2, 1]]) {
        await place(page, touch, slot, side);
        await afterTurn(page);
      }
      await raw(page, touch, '#draw');
      await raw(page, touch, '#draw');
      for (const slot of [3, 1]) {
        await place(page, touch, slot, 1);
        await afterTurn(page);
      }
      await place(page, touch, 1, 0);
      await expect(page.locator('#score')).toHaveText('100');
      await expect(page.locator('#restart')).toBeFocused();
      fit(await measure(page), 'ended');
      await raw(page, touch, '#restart');
      fit(await measure(page), 'playing');
      await expect(page.locator('#best')).toHaveText('100');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('17 legal placements, a +100 win and replay keep pinned ends and old records', async ({ browser, baseURL }) => {
  const { page, context, touch, errors } = await open(browser, baseURL, [640, 360], 'dark');
  try {
    await raw(page, touch, '#start');
    for (const [slot, side] of [[1, 0], [2, 1], [3, 0], [4, 1], [3, 1], [2, 1]]) {
      await place(page, touch, slot, side);
      await afterTurn(page);
    }
    await expect(page.locator('#draw')).toBeEnabled();
    await expect(page.locator('#pass')).toBeDisabled();
    await page.keyboard.press('r');
    await expect(page.locator('#round-status')).toContainText('Bạn rút được quân 0–1.');
    await raw(page, touch, '#draw');
    await expect(page.locator('#round-status')).toContainText('Bạn rút được quân 1–6.');
    await place(page, touch, 3, 1);
    await afterTurn(page);
    await place(page, touch, 1, 1);
    await afterTurn(page);
    await expect(page.locator('#chain li')).toHaveCount(16);
    await expect(page.locator('#board')).toHaveAttribute('data-phase', 'playing');
    const right = page.locator('#right-end');
    await raw(page, touch, '#right-end');
    const scrolledRight = await measure(page);
    expect(scrolledRight.trackScroll).toBeGreaterThan(0);
    const pinnedEnd = await page.locator(pinned).allTextContents();
    await page.locator('#track').evaluate(track => { track.scrollLeft = 0; });
    expect((await measure(page)).trackScroll).toBe(0);
    expect(await page.locator(pinned).allTextContents()).toEqual(pinnedEnd);
    fit(await measure(page), 'playing', 1);
    await expect(right).toBeEnabled();
    await place(page, touch, 1, 0);
    await expect(page.locator('#chain li')).toHaveCount(17);
    await expect(page.locator('#game-status')).toHaveText('Bạn thắng! +100 điểm.');
    await expect(page.locator('#game-summary')).toHaveText('Bạn đã đánh hết quân.');
    await expect(page.locator('#score')).toHaveText('100');
    await expect(page.locator('#wins')).toHaveText('1');
    await expect(page.locator('#best')).toHaveText('100');
    expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('100');
    fit(await measure(page), 'ended');
    await raw(page, touch, '#restart');
    fit(await measure(page), 'playing');
    await expect(page.locator('#score')).toHaveText('100');
    await expect(page.locator('#wins')).toHaveText('1');
    await expect(page.locator('#best')).toHaveText('100');
    await expect(page.locator('#chain li')).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});

for (const size of [[320, 700], [640, 360]]) {
  test(`hand grows to 11, latest tile is hittable, zero stock and a +50 result at ${size.join('×')}`, async ({ browser, baseURL }) => {
    const { page, context, touch } = await open(browser, baseURL, size, 'light', 18105);
    try {
      await raw(page, touch, '#start');
      await place(page, touch, 1, 0);
      await afterTurn(page);
      await place(page, touch, 5, 0);
      await afterTurn(page);
      for (const [i, label] of ['1–1','1–6','5–6','3–6','3–3','4–6'].entries()) {
        await expect(page.locator('#draw')).toBeEnabled();
        await expect(page.locator('#pass')).toBeDisabled();
        await raw(page, touch, '#draw');
        expect((await measure(page)).scroll).toBe(0);
        const state = await measure(page);
        expect(state.hand).toHaveLength(6 + i);
        target(state.hand.at(-1));
        expect(state.feedback.text).toContain(`Bạn rút được quân ${label}.`);
      }
      expect((await measure(page)).handScroll).toBeGreaterThan(0);
      await expect(page.locator('#draw')).toBeDisabled();
      await expect(page.locator('#pass')).toBeDisabled();
      await place(page, touch, 11, 0);
      await afterTurn(page);
      for (const [slot, side] of [[7, 0], [1, 0], [3, 0], [2, 0], [4, 0], [1, 1], [1, 0], [2, 0], [1, 1]]) {
        // Use keyboard for older rows in the expanded hand and touch for newly visible tiles.
        await page.locator('#board').focus();
        await page.keyboard.press(String(slot));
        await page.keyboard.press(side ? 'ArrowRight' : 'ArrowLeft');
        await page.keyboard.press('Enter');
        await afterTurn(page);
      }
      await expect(page.locator('#stock-count')).toHaveText('1');
      await expect(page.locator('#pass')).toBeDisabled();
      await raw(page, touch, '#draw');
      await expect(page.locator('#stock-count')).toHaveText('0');
      await expect(page.locator('#pass')).toBeDisabled();
      await place(page, touch, 2, 0);
      await afterTurn(page);
      await expect(page.locator('#draw')).toBeDisabled();
      await expect(page.locator('#pass')).toBeEnabled();
      await raw(page, touch, '#pass');
      await page.clock.runFor(419);
      await expect(page.locator('#round-status')).toHaveText('Bạn đã bỏ lượt. Đến lượt máy.');
      const related = page.locator('.game-related a').first();
      if (size[0] === 320) await related.evaluate(el => el.focus({ preventScroll: true }));
      await page.clock.runFor(1);
      if (size[0] === 320) await expect(related).toBeFocused();
      await expect(page.locator('#game-status')).toHaveText('Bạn thắng! +50 điểm.');
      await expect(page.locator('#game-summary')).toHaveText('Hai bên cùng kẹt. Bạn còn 6 chấm, máy còn 10 chấm.');
      await expect(page.locator('#score')).toHaveText('50');
      fit(await measure(page), 'ended');
    } finally { await context.close(); }
  });
}

test('native fullscreen keeps selection; controls outside the game do not receive game shortcuts or forced focus', async ({ browser, baseURL }) => {
  const { page, context, touch } = await open(browser, baseURL, [640, 360], 'light');
  try {
    await raw(page, touch, '#start');
    await page.keyboard.press('2');
    await page.keyboard.press('ArrowLeft');
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    fit(await measure(page), 'playing');
    await expect(page.locator(index(2))).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#left-end')).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(async () => { await document.exitFullscreen(); });
    await page.clock.runFor(32);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator(index(2))).toHaveAttribute('aria-pressed', 'true');
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    fit(await measure(page), 'playing');
    await page.evaluate(async () => { await document.exitFullscreen(); });
    await page.clock.runFor(32);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
    fit(await measure(page), 'playing');
    const related = page.locator('.game-related a').first();
    for (let i = 0; i < 25 && !(await related.evaluate(el => document.activeElement === el)); i++) await page.keyboard.press('Tab');
    await expect(related).toBeFocused();
    const scroll = await page.evaluate(() => scrollY);
    await page.keyboard.press('3');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('r');
    await expect(related).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
    await expect(page.locator(index(2))).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#left-end')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#chain li')).toHaveCount(0);
  } finally { await context.close(); }
});
