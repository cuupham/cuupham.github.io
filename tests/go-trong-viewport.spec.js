const { expect, test } = require('@playwright/test');

const sizes = [[568, 320, 'light'], [320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];
const bestKey = 'tobirift:go-trong:best';
const dPad = '.go-trong-lane[aria-keyshortcuts="D"] kbd';
const fPad = '.go-trong-lane[aria-keyshortcuts="F"] kbd';

async function openGame(browser, baseURL, width, height, colorScheme) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, isMobile: touch, hasTouch: touch,
    colorScheme, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/games/go-trong.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { page, context, touch, errors };
}

async function raw(page, touch, selector) {
  const point = await page.locator(selector).evaluate(el => {
    const b = el.getBoundingClientRect();
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    return { x, y, available: !el.closest('[inert], :disabled') && el.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.available, selector).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function snapshot(page) {
  return page.evaluate(() => {
    const above = document.querySelector('.site-header').getBoundingClientRect().bottom;
    const b = document.querySelector('#drum-board').getBoundingClientRect();
    const get = (el, line = false) => {
      const box = el.getBoundingClientRect();
      const y = line ? box.bottom - parseFloat(getComputedStyle(el).borderBottomWidth) : box.top;
      const hit = document.elementFromPoint(box.x + box.width / 2, (y + box.bottom) / 2);
      return {
        x: box.x, y, width: box.width, h: box.bottom - y, bottom: box.bottom,
        full: y >= above - .2 && box.bottom <= innerHeight + .2 && box.width > 0 && box.bottom > y,
        stage: y >= b.top - .2 && box.bottom <= b.bottom + .2,
        hit: (line ? el.parentNode : el).contains(hit),
        text: el.textContent.trim(),
      };
    };
    const one = sel => get(document.querySelector(sel));
    const all = sel => Array.from(document.querySelectorAll(sel), el => get(el));
    return {
      width: innerWidth, scroll: scrollY, phase: document.querySelector('#play-area').dataset.phase,
      overflow: document.documentElement.scrollWidth > innerWidth,
      board: one('#drum-board'), pads: all('.go-trong-lane kbd'), feedback: all('.go-trong-feedback'),
      lines: Array.from(document.querySelectorAll('.go-trong-track'), el => get(el, true)),
      stats: all('.go-trong-hud .stat-chip'), controls: all('.game-toolbar > *'),
      start: one('#start'), tempo: one('#drum-tempo'), practice: one('#drum-practice'),
      count: one('#drum-count-in'), resume: one('#drum-resume'), status: one('#round-status'),
      guide: one('.drum-guide-link'),
      links: all('.game-end-links > a'),
    };
  });
}

function assertDeck(state, phase, baseline, fresh = true) {
  expect(state.phase).toBe(phase);
  expect(state.board.full).toBe(true);
  expect(state.board.x + state.board.width / 2).toBeCloseTo(state.width / 2, 0);
  expect(state.overflow).toBe(false);
  if (state.guide.width > 0) {
    expect(state.guide.full && state.guide.hit, 'short landscape keeps Cách chơi in reach').toBe(true);
    expect(state.guide.h).toBeGreaterThanOrEqual(44);
    expect(state.status.text).not.toBe('');
  } else {
    expect(state.status.full).toBe(true);
  }
  if (fresh) expect(state.scroll).toBe(0);
  if (baseline) {
    expect(state.board.width).toBeCloseTo(baseline.board.width, 1);
    expect(state.board.h).toBeCloseTo(baseline.board.h, 1);
    expect(state.board.y).toBeCloseTo(baseline.board.y, 1);
  }
  for (const stat of state.stats) {
    expect(stat.full && stat.hit).toBe(true);
    expect(stat.width).toBeCloseTo(state.stats[0].width, 0);
    expect(stat.h).toBeCloseTo(state.stats[0].h, 0);
  }
  for (const tool of state.controls) {
    expect(tool.full && tool.hit).toBe(true);
    expect(tool.width).toBeCloseTo(state.controls[0].width, 0);
    expect(tool.h).toBeGreaterThanOrEqual(44);
  }
  if (phase === 'playing') {
    for (const pad of state.pads) {
      expect(pad.full && pad.hit).toBe(true);
      expect(Math.min(pad.width, pad.h)).toBeGreaterThanOrEqual(44);
    }
    for (const line of state.lines) {
      expect(line.full && line.hit).toBe(true);
      expect(line.h).toBe(3);
      expect(line.y).toBeCloseTo(state.lines[0].y, 1);
    }
  } else if (phase === 'count-in') {
    expect(state.count.full && state.count.stage).toBe(true);
  } else {
    const actions = phase === 'paused' ? [state.resume] : [state.start, state.tempo, state.practice];
    if (phase === 'finished') actions.push(...state.links);
    for (const action of actions) {
      expect(action.full && action.hit && action.stage, action.text).toBe(true);
      expect(action.h).toBeGreaterThanOrEqual(44);
    }
  }
}

for (const [w, h, scheme] of sizes) {
  test(`Gõ trống: all phases and real timing controls fit ${w}×${h} ${scheme}`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await openGame(browser, baseURL, w, h, scheme);
    const score = page.locator('#score');
    const feedback = key => page.locator(`[aria-keyshortcuts="${key}"] .go-trong-feedback`);
    try {
      const ready = await snapshot(page);
      assertDeck(ready, 'ready');
      expect(ready.board.width).toBeGreaterThanOrEqual(({ 568: 322, 320: 294, 390: 364, 640: 380, 844: 450, 1560: 770 })[w]);
      expect(ready.board.h).toBeGreaterThanOrEqual(({ 568: 242, 320: 288, 390: 350, 640: 253, 844: 273, 1560: 448 })[w]);
      await raw(page, touch, '#start');
      for (const [ms, beat] of [[0, 3], [1020, 2], [1000, 1]]) {
        await page.clock.runFor(ms);
        const state = await snapshot(page);
        assertDeck(state, 'count-in', ready);
        expect(state.count.text).toBe(`Đếm vào: ${beat}`);
      }
      await page.keyboard.press('d');
      await expect(score).toHaveText('0');
      await page.clock.runFor(1010);
      assertDeck(await snapshot(page), 'playing', ready);
      await page.clock.runFor(1560);
      const note = await page.locator('[aria-keyshortcuts="D"] .go-trong-note').first().boundingBox();
      const line = (await snapshot(page)).lines[0];
      expect(Math.abs(note.y + note.height / 2 - line.bottom)).toBeLessThan(18);
      await raw(page, touch, fPad);
      await expect(score).toHaveText('0');
      await expect(feedback('F')).toHaveText('Sai làn');
      await raw(page, touch, dPad);
      await expect(score).toHaveText('10');
      await expect(feedback('D')).toHaveText('Đúng nhịp +10');
      const verdict = await snapshot(page);
      for (const index of [0, 1]) {
        expect(verdict.feedback[index].full && verdict.feedback[index].stage).toBe(true);
        expect(verdict.feedback[index].y).toBeGreaterThan(verdict.pads[index].bottom + 1);
      }
      await page.clock.runFor(600);
      await expect(feedback('D')).toHaveText('Đúng nhịp +10');
      await page.clock.runFor(35);
      await expect(feedback('D')).toHaveText('');
      await page.clock.runFor(35);
      await page.keyboard.press('d');
      await expect(score).toHaveText('20');
      await expect(page.locator('#hits')).toHaveText('2');

      await raw(page, touch, '#drum-pause');
      assertDeck(await snapshot(page), 'paused', ready);
      await expect(page.locator('#drum-resume')).toBeFocused();
      await page.clock.fastForward(20_000);
      await expect(page.locator('#round')).toHaveText('1/10');
      await raw(page, touch, '#drum-resume');
      assertDeck(await snapshot(page), 'playing', ready);
      await expect(page.locator('[aria-keyshortcuts="D"]')).toBeFocused();

      for (let round = 1; round <= 10; round++) await page.clock.fastForward(8000);
      assertDeck(await snapshot(page), 'finished', ready);
      await expect(page.locator('#game-summary')).toContainText('20 điểm');
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('20');
      await raw(page, touch, '#start');
      assertDeck(await snapshot(page), 'count-in', ready);
      await expect(score).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('20');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Gõ trống: pre-scrolled short landscape brings back the full deck before count-in, preserving slow mode and record', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'light');
  try {
    await page.evaluate(key => {
      localStorage.setItem(key, '40');
      scrollTo(0, 91);
    }, bestKey);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
    const tempo = page.getByLabel('Tốc độ luyện');
    await tempo.selectOption('very-slow');
    await raw(page, touch, '#drum-practice');
    const ready = await snapshot(page);
    assertDeck(ready, 'count-in', undefined, false);
    expect(ready.count.text).toBe('Đếm vào: 3');
    await page.clock.runFor(3030);
    await page.clock.fastForward(2740);
    await raw(page, touch, dPad);
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#round')).toHaveText('1/3');
    for (let round = 1; round <= 3; round++) await page.clock.fastForward(12_000);
    assertDeck(await snapshot(page), 'finished', ready, false);
    await expect(page.locator('#game-summary')).toContainText('không ghi vào kỷ lục');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('40');
    await expect(page.locator('#drum-practice')).toBeFocused();
    await raw(page, touch, '#drum-practice');
    assertDeck(await snapshot(page), 'count-in', ready, false);
  } finally {
    await context.close();
  }
});

test('Gõ trống: fullscreen exit retains a reachable paused game and keyboard continuation', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 844, 390, 'dark');
  try {
    const ready = await snapshot(page);
    await raw(page, touch, '#start');
    // Native fullscreenchange must be delivered independently of the game clock.
    await page.clock.resume();
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await raw(page, touch, '#drum-pause');
    await expect(page.locator('#drum-resume')).toBeFocused();
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    await assertDeck(await snapshot(page), 'paused', ready, false);
    await expect(page.locator('#drum-resume')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('[aria-keyshortcuts="D"]')).toBeFocused();
    await expect(page.locator('#play-area')).not.toHaveAttribute('data-phase', 'paused');
  } finally {
    await context.close();
  }
});

for (const [w, h] of [[640, 360], [844, 390]]) {
  test(`Gõ trống: Resume restores a deck hidden by scrolling at ${w}×${h} before the clock continues`, async ({ browser, baseURL }) => {
    const { page, context, touch } = await openGame(browser, baseURL, w, h, 'dark');
    async function scrollWhilePaused() {
      await page.evaluate(() => scrollTo({ top: 100, behavior: 'instant' }));
      const obscured = await snapshot(page);
      expect(obscured.scroll).toBe(100);
      expect(obscured.board.full).toBe(false);
      expect(obscured.stats[0].full).toBe(false);
      expect(obscured.resume.hit).toBe(true);
      await raw(page, touch, '#drum-resume');
    }

    try {
      await raw(page, touch, '#start');
      await page.clock.runFor(1020);
      await raw(page, touch, '#drum-pause');
      await page.clock.fastForward(20_000);
      await scrollWhilePaused();
      assertDeck(await snapshot(page), 'count-in', undefined, false);
      await expect(page.locator('#drum-count-in')).toHaveText('Đếm vào: 2');
      await expect(page.locator('[aria-keyshortcuts="D"]')).toBeFocused();

      await page.clock.runFor(2010);
      await page.clock.runFor(1560);
      const note = page.locator('[aria-keyshortcuts="D"] .go-trong-note').first();
      const position = () => note.evaluate(el => Number.parseFloat(el.style.top));
      const previousPosition = await position();
      await raw(page, touch, '#drum-pause');
      await page.clock.fastForward(20_000);
      expect(await position()).toBe(previousPosition);
      await scrollWhilePaused();
      assertDeck(await snapshot(page), 'playing', undefined, false);
      // Resume's synchronous redraw can catch up less than one 16 ms frame.
      expect(Math.abs(await position() - previousPosition)).toBeLessThanOrEqual(1);

      await expect(page.locator('#round')).toHaveText('1/10');
      await expect(page.locator('#score')).toHaveText('0');
      await raw(page, touch, dPad);
      await expect(page.locator('#score')).toHaveText('10');
    } finally {
      await context.close();
    }
  });
}

for (const [w, h, theme] of [[568, 320, 'light'], [640, 360, 'dark']]) {
  test(`Gõ trống: compact guide opens in place and freezes the existing beat at ${w}×${h}`, async ({ browser, baseURL }) => {
    const { page, context, touch, errors } = await openGame(browser, baseURL, w, h, theme);
    const trigger = page.getByRole('link', { name: 'Cách chơi' });
    const modal = page.getByRole('dialog', { name: 'Cách chơi' });
    const phase = page.locator('#play-area');
    const count = page.locator('#drum-count-in');
    const score = page.locator('#score');
    const board = page.locator('#drum-board');
    try {
      const opening = await snapshot(page);
      assertDeck(opening, 'ready');
      await raw(page, touch, '.drum-guide-link');
      await expect(modal).toBeVisible();
      await expect(modal.getByRole('button', { name: 'Đóng' })).toBeFocused();
      await expect(modal).toContainText('tâm nốt chạm vạch trắng');
      await expect(modal).toContainText('hơi sớm hoặc trễ +5');
      expect(await board.boundingBox()).toMatchObject({ x: opening.board.x, y: opening.board.y });
      await page.mouse.move(3, 3);
      await page.mouse.wheel(0, 360);
      expect(await page.evaluate(() => scrollY)).toBe(opening.scroll);
      await page.keyboard.press('Escape');
      await expect(modal).toHaveCount(0);
      await expect(trigger).toBeFocused();
      await expect(page.locator('#game-guide')).toHaveCount(1);

      await raw(page, touch, '#start');
      await page.clock.runFor(1020);
      await expect(count).toHaveText('Đếm vào: 2');
      await raw(page, touch, '.drum-guide-link');
      await expect(modal).toBeVisible();
      await expect(phase).toHaveAttribute('data-phase', 'paused');
      await page.clock.fastForward(12000);
      await modal.getByRole('button', { name: 'Đóng' }).click();
      await expect(trigger).toBeFocused();
      await expect(phase).toHaveAttribute('data-phase', 'paused');
      await raw(page, touch, '#drum-resume');
      await expect(count).toHaveText('Đếm vào: 2');

      await page.clock.runFor(2010);
      await page.clock.runFor(1560);
      const note = page.locator('[aria-keyshortcuts="D"] .go-trong-note').first();
      const position = () => note.evaluate(el => Number.parseFloat(el.style.top));
      await raw(page, touch, '.drum-guide-link');
      const before = await position();
      await page.clock.fastForward(12000);
      expect(await position()).toBe(before);
      await expect(score).toHaveText('0');
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
      await raw(page, touch, '#drum-resume');
      await raw(page, touch, dPad);
      await expect(score).toHaveText('10');
      await expect(page.locator('[aria-keyshortcuts="D"]')).toHaveAttribute('data-hit', 'yes');
      expect(await board.boundingBox()).toMatchObject({ x: opening.board.x, y: opening.board.y });
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Gõ trống: fullscreen guide fits enlarged instructions and returns to the opener', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'dark');
  try {
    await page.clock.resume();
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    const trigger = page.getByRole('link', { name: 'Cách chơi' });
    const dialog = page.getByRole('dialog', { name: 'Cách chơi' });
    await raw(page, touch, '.drum-guide-link');
    await expect(dialog).toBeVisible();
    await page.addStyleTag({ content: '#drum-help .game-guide p { font-size: 2rem; line-height: 1.45; }' });
    const geometry = await dialog.evaluate(el => ({
      topLayer: el.matches(':modal'),
      inside: document.fullscreenElement.contains(el),
      scroll: el.scrollHeight > el.clientHeight,
      noHorizontal: el.scrollWidth <= el.clientWidth + 1,
      full: el.getBoundingClientRect().bottom <= innerHeight,
    }));
    expect(geometry).toEqual({ topLayer: true, inside: true, scroll: true, noHorizontal: true, full: true });
    await expect(dialog.getByRole('button', { name: 'Đóng' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await context.close();
  }
});

test('Gõ trống: changing orientation with the guide open keeps a useful keyboard destination', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'light');
  const modal = page.getByRole('dialog', { name: 'Cách chơi' });
  try {
    await raw(page, touch, '#start');
    await page.clock.runFor(1020);
    await raw(page, touch, '.drum-guide-link');
    await expect(modal).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.drum-guide-link')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await expect(page.locator('#drum-resume')).toBeFocused({ timeout: 1500 });
    await page.keyboard.press('Enter');
    await expect(page.locator('#drum-count-in')).toHaveText('Đếm vào: 2');
    await expect(page.locator('[aria-keyshortcuts="D"]')).toBeFocused();
  } finally {
    await context.close();
  }
});
