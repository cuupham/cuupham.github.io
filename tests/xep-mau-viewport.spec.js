const { expect, test } = require('@playwright/test');

const sizes = [[320, 700], [390, 844], [640, 360], [844, 390], [1560, 918]];
const key = 'tobirift:xep-mau:best';
const phase = '.xep-mau-deck';
const tube = index => `#board button:nth-child(${index + 1})`;
const fixture = [[0], [1], [2, 2, 2, 3], [3, 0], [0, 2, 3, 1], [1, 3, 1, 0], [], []];
const solution = [[2, 6], [3, 0], [4, 1], [4, 3], [4, 2], [5, 0], [5, 1], [5, 3]];
const solved = [[0, 0, 0], [1, 1, 1], [2, 2, 2, 2], [3, 3, 3], [0], [1], [3], []];
const symbols = ['●', '◆', '▲', '■'];

async function open(browser, baseURL, [width, height], theme) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme: theme,
    reducedMotion: 'reduce', isMobile: touch, hasTouch: touch, serviceWorkers: 'block',
  });
  await context.addInitScript(key => {
    Math.random = () => .99999;
    if (!localStorage.getItem(key)) localStorage.setItem(key, '11');
  }, key);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (r.url().startsWith(baseURL) && r.status() >= 400) errors.push(r.url()); });
  page.on('requestfailed', r => { if (r.url().startsWith(baseURL)) errors.push(r.url()); });
  await page.goto('/games/xep-mau.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  return { page, context, touch, errors };
}

async function measure(p) {
  return p.evaluate(() => {
    const sticky = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const box = el => {
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const range = document.createRange();
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      return {
        x, y, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, text: el.textContent.trim(),
        fit: r.width > 0 && r.height > 0 && r.left >= -.25 && r.right <= innerWidth + .25 && r.top >= sticky - .25 && r.bottom <= innerHeight + .25,
        textFit: !t.width || (t.left >= r.left - .25 && t.right <= r.right + .25 && t.top >= r.top - .25 && t.bottom <= r.bottom + .25),
        hit: [[x, y], [x, r.top + 2], [x, r.bottom - 2], [r.left + 2, y], [r.right - 2, y]]
          .every(([px, py]) => el.contains(document.elementFromPoint(px, py))),
      };
    };
    const one = s => box(document.querySelector(s));
    const all = s => [...document.querySelectorAll(s)].map(box);
    const tubes = [...document.querySelectorAll('#board button')].map(el => ({
      button: box(el), glass: box(el.querySelector('.xep-mau-glass')), count: box(el.querySelector('.xep-mau-count')),
      balls: [...el.querySelectorAll('.xep-mau-ball')].map(ball => ({ color: Number(ball.dataset.color), ...box(ball) })),
    }));
    return {
      phase: document.querySelector('.xep-mau-deck').dataset.phase,
      vw: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      gameScroll: document.querySelector('.game.xep-mau').scrollTop,
      deck: one('.xep-mau-deck'), board: one('#board'), panel: one('.xep-mau-panel'), status: one('#move-status'),
      title: one('#game-title'), guide: one('summary'), hud: all('.xep-mau-hud .stat-chip'), tubes,
      start: one('#start'), result: one('#game-status'), summary: one('#game-summary'),
      actions: all('.game-actions button').filter(x => x.w), tools: all('.game-toolbar > *').filter(x => x.w), links: all('.game-end-links a'),
    };
  });
}

function fitBox(item, text = true) {
  expect(item.fit && (!text || item.textFit), JSON.stringify(item)).toBe(true);
}
function fitTarget(item, text = true) {
  fitBox(item, text);
  expect(item.hit, JSON.stringify(item)).toBe(true);
  expect(Math.min(item.w, item.h)).toBeGreaterThanOrEqual(44);
}
function inside(inner, outer) {
  expect(inner.l).toBeGreaterThanOrEqual(outer.l - .25);
  expect(inner.r).toBeLessThanOrEqual(outer.r + .25);
  expect(inner.t).toBeGreaterThanOrEqual(outer.t - .25);
  expect(inner.b).toBeLessThanOrEqual(outer.b + .25);
}
function fit(s, state) {
  expect(s.phase).toBe(state);
  expect(s.scroll).toBe(0);
  expect(s.gameScroll).toBe(0);
  expect(s.overflow).toBe(false);
  expect(s.deck.x).toBeCloseTo(s.vw / 2, 1);
  if (s.vw < 560 || s.vw >= 896) expect(s.board.x).toBeCloseTo(s.vw / 2, 1);
  if (s.vw >= 896) expect(s.board.w).toBeGreaterThan(700);
  [s.deck, s.board, s.panel].forEach(x => fitBox(x, false));
  [s.title, ...s.hud].forEach(x => fitBox(x));
  [s.guide, ...s.tools, ...s.actions].forEach(x => fitTarget(x));
  expect(s.panel.l >= s.board.r || s.panel.t >= s.board.b).toBe(true);
  expect(s.tubes).toHaveLength(8);
  expect(new Set(s.tubes.map(t => t.button.y)).size).toBe(s.vw >= 896 ? 1 : 2);
  const balls = s.tubes.flatMap(t => t.balls);
  expect(balls).toHaveLength(16);
  for (const [i, symbol] of symbols.entries()) {
    expect(balls.filter(ball => ball.color === i).map(ball => ball.text)).toEqual(Array(4).fill(symbol));
  }
  for (const tube of s.tubes) {
    const { button, glass, count, balls } = tube;
    fitBox(button, false);
    fitBox(glass, false);
    fitBox(count);
    expect(count.text).toBe(`${balls.length}/4`);
    expect(button.w).toBeCloseTo(s.tubes[0].button.w, 1);
    expect(button.h).toBeCloseTo(s.tubes[0].button.h, 1);
    expect(Math.min(button.w, button.h)).toBeGreaterThanOrEqual(44);
    expect(glass.w).toBeCloseTo(s.tubes[0].glass.w, 1);
    expect(glass.h).toBeCloseTo(s.tubes[0].glass.h, 1);
    inside(glass, button);
    for (let i = 0; i < balls.length; i += 1) {
      fitBox(balls[i]);
      inside(balls[i], glass);
      if (i) expect(balls[i].b).toBeLessThan(balls[i - 1].t);
    }
    if (state === 'playing') fitTarget(button, false);
  }
  if (state === 'ready' || state === 'finished') {
    fitTarget(s.start);
    [s.result, s.summary].forEach(x => fitBox(x));
  }
  if (state === 'playing') fitBox(s.status);
  if (state === 'finished') s.links.forEach(x => fitTarget(x));
}
function sameGeometry(a, b) {
  for (const k of ['deck', 'board', 'panel', 'status', 'guide']) {
    for (const axis of ['x', 'y', 'w', 'h']) expect(b[k][axis], k + axis).toBeCloseTo(a[k][axis], 1);
  }
}

async function raw(p, touch, selector) {
  const { x, y, hit } = await p.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert],:disabled,[aria-disabled="true"]') };
  });
  expect(hit, selector).toBe(true);
  if (touch) await p.touchscreen.tap(x, y);
  else await p.mouse.click(x, y);
}
const stacks = s => s.tubes.map(t => t.balls.map(b => b.color));
const expectText = (p, s, text) => expect(p.locator(s)).toHaveText(text);
async function transfer(p, touch, from, to) {
  await raw(p, touch, tube(from));
  await raw(p, touch, tube(to));
}

for (const size of sizes) for (const theme of ['light', 'dark']) {
  test(`Xếp màu eight usable tubes, actual solve, undo and shuffle at ${size.join('×')} (${theme})`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await open(browser, baseURL, size, theme);
    try {
      const ready = await measure(page);
      fit(ready, 'ready');
      expect(stacks(ready)).toEqual(fixture);
      expect(ready.tubes.filter(t => t.balls.length)).toHaveLength(6);
      await raw(page, touch, '#start');
      const first = await measure(page);
      fit(first, 'playing');
      await expect(page.locator(tube(0))).toBeFocused();
      await expectText(page, '#moves', '0');
      await expectText(page, '#score', '1000');
      await expectText(page, '#best-score', '11');
      await expect(page.locator('#undo')).toBeDisabled();
      const enabledBackground = await page.locator('#replay').evaluate(el => getComputedStyle(el).backgroundColor);
      expect(await page.locator('#undo').evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(enabledBackground);
      await page.keyboard.press('Enter');
      await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed', 'true');
      await expectText(page, '#move-status', 'Đã chọn ống 1, bóng đỏ.');
      await raw(page, touch, tube(1));
      await expectText(page, '#move-status', 'Hai bóng trên cùng khác màu.');
      await raw(page, touch, tube(2));
      await expectText(page, '#move-status', 'Ống đích đã đầy.');
      await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed', 'true');
      await expectText(page, '#moves', '0');
      await expectText(page, '#score', '1000');
      const invalid = await measure(page);
      fit(invalid, 'playing');
      sameGeometry(first, invalid);
      expect(stacks(invalid)).toEqual(fixture);
      await raw(page, touch, tube(0));
      await expectText(page, '#move-status', 'Đã bỏ chọn ống 1.');
      await raw(page, touch, tube(6));
      await expectText(page, '#move-status', 'Ống 7 đang trống.');
      await transfer(page, touch, 2, 6);
      await expectText(page, '#move-status', 'Đã chuyển bóng xanh dương từ ống 3 sang ống 7.');
      await expectText(page, '#moves', '1');
      await expectText(page, '#score', '990');
      const moved = await measure(page);
      fit(moved, 'playing');
      sameGeometry(first, moved);
      expect(stacks(moved)[6]).toEqual([3]);
      expect(stacks(moved)[2]).toEqual([2, 2, 2]);
      await raw(page, touch, '#undo');
      await expectText(page, '#move-status', 'Đã hoàn tác một nước đi.');
      await expectText(page, '#moves', '0');
      await expectText(page, '#score', '1000');
      await expect(page.locator('#undo')).toBeDisabled();
      expect(stacks(await measure(page))).toEqual(fixture);

      for (const [from, to] of solution) await transfer(page, touch, from, to);
      await expect(page.locator(phase)).toHaveAttribute('data-phase', 'finished');
      await expectText(page, '#game-status', 'Bạn thắng!');
      await expectText(page, '#game-summary', '8 nước đi, 920 điểm.');
      await expectText(page, '#move-status', 'Bạn thắng! 8 nước đi, 920 điểm.');
      await expectText(page, '#score', '920');
      await expectText(page, '#best-score', '8');
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.locator(phase).getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(page.locator(phase).getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
      const final = await measure(page);
      fit(final, 'finished');
      expect(stacks(final)).toEqual(solved); // Several monochrome tubes are deliberately not full.
      for (const prop of ['x', 'y', 'w', 'h']) expect(final.board[prop]).toBeCloseTo(first.board[prop], 1);
      await raw(page, touch, '#start');
      const replay = await measure(page);
      fit(replay, 'playing');
      expect(stacks(replay)).toEqual(fixture);
      await expectText(page, '#moves', '0');
      await expectText(page, '#score', '1000');
      await expectText(page, '#best-score', '8');
      await transfer(page, touch, 2, 6);
      await raw(page, touch, '#replay');
      expect(stacks(await measure(page))).toEqual(fixture);
      await raw(page, touch, '#shuffle');
      await expectText(page, '#move-status', 'Đã xáo ván mới. Chọn một ống có bóng.');
      const shuffled = await measure(page);
      fit(shuffled, 'playing');
      expect(stacks(shuffled)).not.toEqual(fixture);
      expect(shuffled.tubes.filter(t => !t.balls.length)).toHaveLength(2);
      await expectText(page, '#score', '1000');
      expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('8');
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('Tab and Space control tubes but do not select when focus leaves the board', async ({ browser, baseURL }) => {
  const { page, context, touch } = await open(browser, baseURL, [320, 700], 'dark');
  try {
    await raw(page, touch, '#start');
    await raw(page, touch, '.xep-mau-guide summary');
    await expect(page.locator('#game-hint')).toBeVisible();
    await raw(page, touch, '.xep-mau-guide summary');
    await expect(page.locator('#game-hint')).toBeHidden();
    await raw(page, touch, tube(0));
    await page.keyboard.press('Tab');
    await expect(page.locator(tube(1))).toBeFocused();
    await expect(page.locator(tube(1))).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Space');
    await expectText(page, '#move-status', 'Hai bóng trên cùng khác màu.');
    const related = page.locator('.game-related a').first();
    for (let i = 0; i < 20 && !(await related.evaluate(el => document.activeElement === el)); i++) await page.keyboard.press('Tab');
    await expect(related).toBeFocused();
    const scroll = await page.evaluate(() => scrollY);
    await page.keyboard.press('1');
    await page.keyboard.press('ArrowLeft');
    await expect(related).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
    await expect(page.locator(tube(0))).toHaveAttribute('aria-pressed', 'true');
    expect(stacks(await measure(page))).toEqual(fixture);
  } finally { await context.close(); }
});

test('native fullscreen and subsequent resize preserve the selected source, score and visible replay', async ({ browser, baseURL }) => {
  const { page, context, touch } = await open(browser, baseURL, [640, 360], 'light');
  try {
    await raw(page, touch, '#start');
    await raw(page, touch, tube(2));
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    fit(await measure(page), 'playing');
    await expect(page.locator(tube(2))).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(async () => { await document.exitFullscreen(); });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
    fit(await measure(page), 'playing');
    await expect(page.locator(tube(2))).toHaveAttribute('aria-pressed', 'true');
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await raw(page, touch, tube(6));
    for (const [from, to] of solution.slice(1)) await transfer(page, touch, from, to);
    fit(await measure(page), 'finished');
    await page.evaluate(async () => { await document.exitFullscreen(); });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    fit(await measure(page), 'finished');
    await raw(page, touch, '#start');
    fit(await measure(page), 'playing');
    expect(stacks(await measure(page))).toEqual(fixture);
  } finally { await context.close(); }
});
