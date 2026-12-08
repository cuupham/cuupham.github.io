const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const storage = 'tobirift:oan-tu-ti:best';
const now = Date.parse('2026-01-01T00:00:00Z');
const choice = n => `[data-choice="${n}"]`;
const arena = '.oan-tu-ti-arena';
const waiting = '#oan-hand-wait';
const artIDs = ['#oan-hand-rock', '#oan-hand-scissors', '#oan-hand-paper'];

async function open(browser, baseURL, [width, height], theme, random = .4) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce',
    isMobile: touch, hasTouch: touch, serviceWorkers: 'block',
  });
  await context.addInitScript(({ storage, random }) => {
    Math.random = () => random;
    if (!localStorage.getItem(storage)) localStorage.setItem(storage, JSON.stringify({ score: 17, streak: 4 }));
  }, { storage, random });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.url().startsWith(baseURL) && response.status() >= 400) errors.push(response.url()); });
  page.on('requestfailed', request => { if (request.url().startsWith(baseURL)) errors.push(request.url()); });
  await page.goto('/games/oan-tu-ti.html');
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
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const range = document.createRange();
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      return {
        x, y, w: r.width, h: r.height, kind: el.getAttribute('role'), text: el.textContent.trim(),
        fit: r.width > 0 && r.height > 0 && r.left >= -.25 && r.right <= innerWidth + .25 && r.top >= sticky - .25 && r.bottom <= innerHeight + .25,
        textFit: !t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit: [[x, y], [x, r.top + 2], [x, r.bottom - 2], [r.left + 2, y], [r.right - 2, y]].every(([a, b]) => el.contains(document.elementFromPoint(a, b))),
      };
    };
    const one = sel => box(document.querySelector(sel));
    const all = sel => [...document.querySelectorAll(sel)].map(box);
    return {
      scroll: scrollY, gameScroll: document.querySelector('.oan-tu-ti-game').scrollTop,
      overflow: document.documentElement.scrollWidth > innerWidth, vw: innerWidth,
      phase: document.querySelector('.oan-tu-ti-deck').dataset.phase,
      deck: one('.oan-tu-ti-deck'), arena: one('.oan-tu-ti-arena'), clock: one('#time-left'), track: one('.oan-tu-ti-track'),
      result: one('#round-result'), guide: one('summary'), board: all('.oan-tu-ti-hands p'), labels: all('.oan-tu-ti-hands strong'),
      stats: all('.oan-tu-ti-hud .stat-chip'), choices: all('[data-choice]'),
      start: one('#start'), summary: one('#game-summary'),
      tools: all('.game-toolbar > *').filter(item => item.w), links: all('.game-end-links > a'),
      motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      runningAnimations: document.querySelector('.oan-tu-ti-arena').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length,
      art: [...document.querySelectorAll('.oan-hand-art use')].map(use => {
        const { width, height } = use.getBBox();
        return { href: use.getAttribute('href'), painted: width > 0 && height > 0, ...box(use) };
      }),
    };
  });
}

function fits(item, text = true) {
  expect(item.fit && (!text || item.textFit), JSON.stringify(item)).toBe(true);
}
function target(item) {
  fits(item);
  expect(item.hit, JSON.stringify(item)).toBe(true);
  expect(Math.min(item.w, item.h)).toBeGreaterThanOrEqual(44);
}

function fit(s, phase, hands) {
  expect(s.phase).toBe(phase);
  expect(s.scroll).toBe(0);
  expect(s.gameScroll).toBe(0);
  expect(s.overflow).toBe(false);
  expect(s.motion).toBe(true);
  expect(s.runningAnimations).toBe(0);
  expect(s.deck.x).toBeCloseTo(s.vw / 2, 1);
  expect(s.arena.x).toBeCloseTo(s.vw / 2, 1);
  if (s.vw >= 896) expect(s.arena.w).toBeGreaterThan(700);
  [s.deck, s.arena, ...s.board].forEach(item => fits(item, false));
  [s.clock, s.track, s.result, ...s.labels, ...s.stats].forEach(item => fits(item));
  [s.guide, ...s.tools].forEach(target);
  expect(s.board).toHaveLength(2);
  expect(s.board[1].w).toBeCloseTo(s.board[0].w, 1);
  expect(s.board[1].h).toBeCloseTo(s.board[0].h, 1);
  expect(s.choices).toHaveLength(3);
  for (const item of s.choices) {
    fits(item);
    expect(item.w).toBeCloseTo(s.choices[0].w, 1);
    expect(item.h).toBeCloseTo(s.choices[0].h, 1);
    if (phase === 'playing' || phase === 'resolving') target(item);
  }
  for (const [i, item] of s.art.entries()) {
    expect(item.painted, JSON.stringify(item)).toBe(true);
    fits(item, false);
    expect(item.w).toBeGreaterThanOrEqual(i < 2 ? 28 : 19);
    expect(item.h).toBeGreaterThanOrEqual(i < 2 ? 35 : 23);
  }
  expect(s.art.map(a => a.href)).toEqual([...hands, ...artIDs]);
  if (phase === 'ready' || phase === 'finished') target(s.start);
  if (phase === 'finished') [s.summary, ...s.links].forEach(item => item === s.summary ? fits(item) : target(item));
}

function stable(a, b) {
  for (const key of ['arena', 'clock', 'result', 'guide']) {
    for (const axis of ['x','y','w','h']) expect(b[key][axis], key + axis).toBeCloseTo(a[key][axis], 1);
  }
}

async function raw(page, touch, selector) {
  const p = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert],:disabled,[aria-disabled="true"]') };
  });
  expect(p.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

async function roundAfter(page) {
  await page.clock.runFor(1200);
  await expect(page.locator('.oan-tu-ti-deck')).toHaveAttribute('data-phase', 'playing');
  await expect(page.locator('#computer-art')).toHaveAttribute('href', waiting);
}
function expectText(page, selector, text) {
  return expect(page.locator(selector)).toHaveText(text);
}
async function best(page) { return page.evaluate(key => JSON.parse(localStorage.getItem(key)), storage); }

for (const size of sizes) for (const theme of ['light', 'dark']) {
  test(`Oẳn tù tì board, count and result throughout one game at ${size.join('×')} (${theme})`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await open(browser, baseURL, size, theme);
    try {
      fit(await measure(page), 'ready', [waiting, waiting]);
      await raw(page, touch, '#start');
      const first = await measure(page);
      fit(first, 'playing', [waiting, waiting]);
      await expect(page.locator(arena)).toBeFocused();
      await expectText(page, '#time-left', '3 giây');
      await expect(page.locator('#time-left')).toHaveAttribute('aria-live', 'off');
      await expectText(page, '#lives', '3');
      await expectText(page, '#best-score', '17 điểm');
      await expectText(page, '#best-streak', 'Chuỗi 4 lượt');
      for (const [i, label] of ['Búa', 'Kéo', 'Bao'].entries()) {
        await expect(page.locator(choice(i))).toHaveAccessibleName(label);
        await expect(page.locator(choice(i))).toHaveAttribute('aria-keyshortcuts', String(i + 1));
      }
      await page.clock.runFor(1016);
      await expectText(page, '#time-left', '2 giây');
      await page.clock.runFor(1000);
      await expectText(page, '#time-left', '1 giây');
      await page.clock.runFor(983);
      await expectText(page, '#lives', '3');
      await expectText(page, '#player-hand', '—');
      await expectText(page, '#computer-hand', '—');
      await page.clock.runFor(1);
      await expectText(page, '#time-left', '0 giây');
      await expectText(page, '#lives', '2');
      await expectText(page, '#round-result', 'Hết giờ! Mất 1 mạng.');
      await expectText(page, '#player-hand', 'Hết giờ');
      await expectText(page, '#computer-hand', 'Kéo');
      const timeout = await measure(page);
      fit(timeout, 'resolving', [waiting, artIDs[1]]);
      stable(first, timeout);
      await page.clock.runFor(1199);
      await expectText(page, '#round-result', 'Hết giờ! Mất 1 mạng.');
      await page.clock.runFor(1);
      await expectText(page, '#time-left', '3 giây');
      await expect(page.locator('#computer-art')).toHaveAttribute('href', waiting);

      await raw(page, touch, choice(0));
      await expectText(page, '#round-result', 'Thắng! +10 điểm (×1).');
      await expectText(page, '#score', '10');
      await expectText(page, '#streak', '1');
      await expect(page.locator(choice(0))).toHaveAttribute('data-selected', '');
      fit(await measure(page), 'resolving', [artIDs[0], artIDs[1]]);
      await roundAfter(page);
      await raw(page, touch, choice(1));
      await expectText(page, '#round-result', 'Hòa! Chuỗi thắng được giữ.');
      await expectText(page, '#lives', '2');
      await expectText(page, '#streak', '1');
      fit(await measure(page), 'resolving', [artIDs[1], artIDs[1]]);
      await roundAfter(page);
      await raw(page, touch, choice(2));
      await expectText(page, '#round-result', 'Thua! Mất 1 mạng.');
      await expectText(page, '#lives', '1');
      await expectText(page, '#streak', '0');
      fit(await measure(page), 'resolving', [artIDs[2], artIDs[1]]);
      await roundAfter(page);
      await page.clock.runFor(3000);
      await expectText(page, '#game-status', 'Hết mạng!');
      await expectText(page, '#game-summary', '10 điểm · Thắng 1 lượt');
      await expectText(page, '#round-result', 'Hết giờ! Mất 1 mạng.');
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.locator('.oan-tu-ti-deck').getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
      const result = await measure(page);
      stable(first, result);
      fit(result, 'finished', [waiting, artIDs[1]]);
      expect(await best(page)).toEqual({ score: 17, streak: 4 });
      await raw(page, touch, '#start');
      const replay = await measure(page);
      fit(replay, 'playing', [waiting, waiting]);
      stable(first, replay);
      await expectText(page, '#score', '0');
      await expectText(page, '#lives', '3');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('a legal last-millisecond input, the original ×1/×2/×3 ladder, and persistent best', async ({ browser, baseURL }) => {
  const { page, context, touch } = await open(browser, baseURL, [640, 360], 'dark');
  try {
    await raw(page, touch, '#start');
    await page.clock.runFor(2999);
    await raw(page, touch, choice(0));
    await expectText(page, '#round-result', 'Thắng! +10 điểm (×1).');
    await page.clock.runFor(1);
    await expectText(page, '#lives', '3');
    await page.clock.runFor(1199);
    for (const [i, score, points, multiplier] of [[2, 20, 10, 1], [3, 40, 20, 2], [4, 60, 20, 2], [5, 90, 30, 3]]) {
      if (i === 4) {
        await page.keyboard.press('2');
        await expectText(page, '#streak', '3');
        await roundAfter(page);
      }
      await page.keyboard.press('1');
      await expectText(page, '#round-result', `Thắng! +${points} điểm (×${multiplier}).`);
      await expectText(page, '#streak', String(i));
      await expectText(page, '#score', String(score));
      await roundAfter(page);
    }
    expect(await best(page)).toEqual({ score: 90, streak: 5 });
    await page.reload();
    await expectText(page, '#best-score', '90 điểm');
    await expectText(page, '#best-streak', 'Chuỗi 5 lượt');
  } finally { await context.close(); }
});

for (const size of [[640, 360], [844, 390]]) {
  test(`native fullscreen choice and replay at ${size.join('×')}`, async ({ browser, baseURL }) => {
    const { page, context, touch } = await open(browser, baseURL, size, 'light', .8);
    try {
      await raw(page, touch, '#start');
      await raw(page, touch, '.game-fullscreen');
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
      fit(await measure(page), 'playing', [waiting, waiting]);
      await expect(page.locator('.game-fullscreen')).toBeFocused();
      await page.keyboard.press('1');
      fit(await measure(page), 'resolving', [artIDs[0], artIDs[2]]);
      await expectText(page, '#round-result', 'Thua! Mất 1 mạng.');
      await roundAfter(page);
      await raw(page, touch, choice(0));
      await roundAfter(page);
      await raw(page, touch, choice(0));
      fit(await measure(page), 'finished', [artIDs[0], artIDs[2]]);
      await page.evaluate(async () => { await document.exitFullscreen(); });
      await page.clock.runFor(32);
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
      fit(await measure(page), 'finished', [artIDs[0], artIDs[2]]);
      await raw(page, touch, '#start');
      fit(await measure(page), 'playing', [waiting, waiting]);
    } finally { await context.close(); }
  });
}

test('Tab navigation outside does not select a hand or steal focus when the game ends', async ({ browser, baseURL }) => {
  const { page, context, touch } = await open(browser, baseURL, [640, 360], 'dark');
  try {
    await raw(page, touch, '#start');
    const related = page.locator('.game-related a').first();
    for (let i = 0; i < 15 && !(await related.evaluate(el => document.activeElement === el)); i++) await page.keyboard.press('Tab');
    await expect(related).toBeFocused();
    const scroll = await page.evaluate(() => scrollY);
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await page.keyboard.press('3');
    await expectText(page, '#player-hand', '—');
    await expectText(page, '#computer-hand', '—');
    await expectText(page, '#score', '0');
    await page.clock.runFor(11400);
    await expectText(page, '#lives', '0');
    await expect(related).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
  } finally { await context.close(); }
});
