const { expect, test } = require('@playwright/test');
const { objectArt, observeArt, expectWarm } = require('./count-fast-art-fixture');

const sizes = [[320, 700, 'dark'], [390, 844, 'light'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark']];
const bestKey = 'tobirift:dem-nhanh:best';

async function openGame(browser, baseURL, width, height, colorScheme, fallback = false) {
  const touch = width < 1000;
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, colorScheme,
    isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (fallback) await page.route(objectArt, route => route.abort());
  else await observeArt(page);
  await page.addInitScript(() => {
    let calls = 0;
    Math.random = () => calls++ === 0 ? 0 : .999;
  });
  await page.goto('/games/dem-nhanh.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  return { page, context, touch, errors };
}

async function snapshot(page) {
  return page.evaluate(() => {
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    function get(el, owner = el) {
      const r = el.getBoundingClientRect();
      return {
        x: r.x, y: r.y, w: r.width, h: r.height,
        full: r.y >= header - .25 && r.bottom <= innerHeight + .25 && r.left >= -.25 && r.right <= innerWidth + .25 && r.width > 0 && r.height > 0,
        hit: owner.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
        text: el.textContent.trim(),
      };
    }
    const one = sel => get(document.querySelector(sel));
    const all = sel => Array.from(document.querySelectorAll(sel), el => get(el));
    const objects = document.querySelector('#objects');
    return {
      phase: document.querySelector('#play-area').dataset.phase,
      viewport: innerWidth, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth,
      board: one('#play-area'), start: one('#start'), restart: one('#restart'),
      stats: all('.dem-nhanh-hud .stat-chip'), tools: all('.game-toolbar > *'),
      guide: one('#game-guide'), status: one('#round-status'), time: one('#timer'), question: one('#question'),
      grid: get(objects), links: all('.game-end-links > a'),
      objects: Array.from(objects.children, el => ({
        ...get(el, objects), slot: el.style.gridArea, kind: el.localName,
        label: el.alt || el.getAttribute('aria-label'),
        drawn: el.localName === 'img'
          ? el.complete && el.naturalWidth > 0
          : el.querySelector('path').getBBox().width > 0,
      })),
      answers: Array.from(document.querySelectorAll('#answers button'), el => ({
        ...get(el), number: Number(el.lastElementChild.textContent), key: el.getAttribute('aria-keyshortcuts'),
        locked: el.getAttribute('aria-disabled') === 'true', verdict: el.dataset.result,
      })),
    };
  });
}

function assertDeck(state, phase, baseline = null, fresh = true) {
  expect(state.phase).toBe(phase);
  if (fresh) expect(state.scroll).toBe(0);
  if (phase !== 'playing') {
    const action = phase === 'ready' ? state.start : state.restart;
    expect(action.full && action.hit, 'Start or Replay is physically tappable without scrolling').toBe(true);
    expect(Math.min(action.w, action.h)).toBeGreaterThanOrEqual(44);
  } else {
    expect(state.objects.filter(item => item.full && item.hit && item.drawn), 'every counting stimulus is physically visible and drawn').toHaveLength(state.objects.length);
    expect(state.objects.length).toBeGreaterThan(0);
    expect(state.answers.every(answer => answer.hit)).toBe(true);
  }
  expect(state.board.full).toBe(true);
  expect(state.board.x + state.board.w / 2).toBeCloseTo(state.viewport / 2, 0);
  expect(state.overflow).toBe(false);
  expect(state.guide.full && state.status.full && state.time.full && state.question.full && state.grid.full).toBe(true);
  if (baseline) {
    for (const part of ['board', 'grid', 'status']) {
      expect(state[part].w).toBeCloseTo(baseline[part].w, 1);
      expect(state[part].h).toBeCloseTo(baseline[part].h, 1);
      expect(state[part].y).toBeCloseTo(baseline[part].y, 1);
    }
  }
  for (const stat of state.stats) {
    expect(stat.full && stat.hit).toBe(true);
    expect(stat.w).toBeCloseTo(state.stats[0].w, 0);
    expect(stat.h).toBeCloseTo(state.stats[0].h, 0);
  }
  for (const tool of state.tools) {
    expect(tool.full && tool.hit).toBe(true);
    expect(tool.w).toBeCloseTo(state.tools[0].w, 0);
    expect(Math.min(tool.w, tool.h)).toBeGreaterThanOrEqual(44);
  }
  expect(state.answers.map(answer => answer.key)).toEqual(['1','2','3','4']);
  for (const [i, answer] of state.answers.entries()) {
    expect(answer.full).toBe(true);
    expect(Math.min(answer.w, answer.h)).toBeGreaterThanOrEqual(44);
    expect(answer.w).toBeCloseTo(state.answers[0].w, 0);
    expect(answer.h).toBeCloseTo(state.answers[0].h, 0);
    expect(answer.x).toBeCloseTo(state.answers[i % 2].x, 0);
    expect(answer.y).toBeCloseTo(state.answers[i < 2 ? 0 : 2].y, 0);
  }
  expect(state.answers[2].y - state.answers[0].y - state.answers[0].h).toBeGreaterThan(0);
  expect(state.answers[1].x - state.answers[0].x - state.answers[0].w).toBeGreaterThan(0);
  if (phase === 'finished') {
    for (const link of state.links) {
      expect(link.full && link.hit).toBe(true);
      expect(link.h).toBeGreaterThanOrEqual(44);
    }
  }
}

async function raw(page, touch, selector) {
  const point = await page.locator(selector).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) && !el.closest('[inert], :disabled, [aria-disabled="true"]') };
  });
  expect(point.hit).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

const allSlots = Array.from({ length: 16 }, (_, i) => `${Math.floor(i / 4) + 1} / ${i % 4 + 1}`);
const topRow = allSlots.slice(0, 4);

function assertObjects(state, slots, label) {
  expect(state.objects.map(item => item.slot)).toEqual(slots);
  expect(state.objects.every(item => item.label === label)).toBe(true);
  expect(new Set(state.objects.map(item => item.kind)).size).toBe(1);
  const actual = state.objects.map(item => [item.x + item.w / 2, item.y + item.h / 2]);
  expect(new Set(actual.map(point => point.join(','))).size).toBe(slots.length);
  return actual;
}

for (const [w, h, scheme] of sizes) {
  test(`Đếm nhanh: 16 and 4 same-slot stimuli, answers, timer and raw replay fit ${w}×${h}`, async ({ browser, baseURL }) => {
    const fallback = w === 640 || w === 320;
    const { page, context, touch, errors } = await openGame(browser, baseURL, w, h, scheme, fallback);
    try {
      const ready = await snapshot(page);
      assertDeck(ready, 'ready');
      if (!fallback) await expectWarm(page, 'apple');
      await raw(page, touch, '#start');
      await expect(page.locator(fallback ? '#objects > svg' : '#objects > img')).toHaveCount(16);
      const first = await snapshot(page);
      assertDeck(first, 'playing', ready);
      expect(first.time.text).toBe('10 giây');
      const originalCenters = assertObjects(first, allSlots, 'quả táo');
      const correct = first.answers.find(answer => answer.number === 16);
      await raw(page, touch, `#answers [aria-keyshortcuts="${correct.key}"]`);
      const graded = await snapshot(page);
      assertDeck(graded, 'playing', ready);
      expect(graded.status.text).toBe('Chính xác! +20 điểm.');
      expect(graded.answers.every(answer => answer.locked)).toBe(true);
      await expect(page.locator('#score')).toHaveText('20');
      await page.clock.runFor(849);
      await expect(page.locator('#question-number')).toHaveText('1/10');
      if (!fallback) await expectWarm(page, 'star');
      await page.clock.runFor(1);
      await expect(page.locator(fallback ? '#objects > svg' : '#objects > img')).toHaveCount(4);
      const second = await snapshot(page);
      assertDeck(second, 'playing', ready);
      expect(second.time.text).toBe('10 giây');
      expect(assertObjects(second, topRow, 'ngôi sao')).toEqual(originalCenters.slice(0, 4));
      await page.clock.runFor(9999);
      const last = await snapshot(page);
      assertDeck(last, 'playing', ready);
      expect(last.time.text).toBe('1 giây');
      expect(last.answers.every(answer => !answer.locked)).toBe(true);
      await page.clock.runFor(1);
      const expired = await snapshot(page);
      assertDeck(expired, 'playing', ready);
      expect(expired.time.text).toBe('0 giây');
      expect(expired.status.text).toBe('Hết giờ! Đáp án đúng là 4.');
      await expect(page.locator('#timer-bar')).toHaveJSProperty('value', 0);
      expect(expired.answers.every(answer => answer.locked)).toBe(true);
      await page.keyboard.press('1');
      await expect(page.locator('#score')).toHaveText('20');

      for (let i = 2; i < 10; i++) {
        await page.clock.runFor(850);
        const state = await snapshot(page);
        await page.keyboard.press(state.answers.find(answer => answer.number !== state.objects.length).key);
        await expect(page.locator('#round-status')).toContainText('Chưa đúng.');
      }
      await page.clock.runFor(850);
      assertDeck(await snapshot(page), 'finished', ready);
      await expect(page.locator('#game-summary')).toContainText('20');
      await expect(page.locator('#restart')).toBeFocused();
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('20');
      await raw(page, touch, '#restart');
      assertDeck(await snapshot(page), 'playing', ready);
      await expect(page.locator('#timer')).toHaveText('10 giây');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('20');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Đếm nhanh: after pre-scrolling, real rephase and both fullscreen exits preserve the counted grid, clock and replay', async ({ browser, baseURL }) => {
  const { page, context, touch } = await openGame(browser, baseURL, 640, 360, 'light', true);
  async function enter() {
    await raw(page, touch, '.game-fullscreen');
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(17);
  }
  async function exit() {
    await page.evaluate(async () => {
      const changed = new Promise(resolve => document.addEventListener('fullscreenchange', resolve, { once: true }));
      await document.exitFullscreen();
      await changed;
    });
    await page.clock.runFor(17);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
  }
  try {
    await page.evaluate(() => scrollTo({ top: 110, behavior: 'instant' }));
    expect((await snapshot(page)).board.full).toBe(false);
    await raw(page, touch, '#start');
    const began = await snapshot(page);
    assertDeck(began, 'playing', null, false);
    expect(began.time.text).toBe('10 giây');
    assertObjects(began, allSlots, 'quả táo');

    await enter();
    const expanded = await snapshot(page);
    assertDeck(expanded, 'playing', null, false);
    assertObjects(expanded, allSlots, 'quả táo');
    await exit();
    const restored = await snapshot(page);
    assertDeck(restored, 'playing', null, false);
    expect(restored.time.text).toBe('10 giây');
    await raw(page, touch, `#answers [aria-keyshortcuts="${restored.answers.find(answer => answer.number === 16).key}"]`);
    await expect(page.locator('#score')).toHaveText('20');
    await page.evaluate(() => scrollTo({ top: 110, behavior: 'instant' }));
    expect((await snapshot(page)).board.full).toBe(false);
    await page.clock.runFor(850);
    const rephased = await snapshot(page);
    assertDeck(rephased, 'playing', null, false);
    expect(rephased.time.text).toBe('10 giây');
    assertObjects(rephased, topRow, 'ngôi sao');

    await enter();
    for (let i = 1; i < 10; i++) {
      const active = await snapshot(page);
      const correct = active.answers.find(answer => answer.number === active.objects.length);
      if (i === 1) await raw(page, touch, `#answers [aria-keyshortcuts="${correct.key}"]`);
      else await page.keyboard.press(correct.key);
      await page.clock.runFor(850);
    }
    assertDeck(await snapshot(page), 'finished', null, false);
    await expect(page.locator('#game-summary')).toContainText('Đúng 10/10 câu');
    await expect(page.locator('#restart')).toBeFocused();
    await exit();
    assertDeck(await snapshot(page), 'finished', null, false);
    await expect(page.locator('#restart')).toBeFocused();
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('200');
    await raw(page, touch, '#restart');
    assertDeck(await snapshot(page), 'playing', null, false);
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best')).toHaveText('200');
    await expect(page.locator('#timer')).toHaveText('10 giây');
  } finally {
    await context.close();
  }
});

for (const [width, height, scroll, finish] of [[640, 360, 141, 'answer'], [844, 390, 148, 'answer'], [640, 360, 141, 'timeout']]) {
  test(`Đếm nhanh: a manually scrolled final ${finish} brings back result and replay at ${width}×${height}`, async ({ browser, baseURL }) => {
    const { page, context, touch } = await openGame(browser, baseURL, width, height, 'dark', true);
    try {
      await raw(page, touch, '#start');
      for (let index = 0; index < 9; index++) {
        const active = await snapshot(page);
        await page.keyboard.press(active.answers.find(answer => answer.number === active.objects.length).key);
        await page.clock.runFor(850);
      }
      await expect(page.locator('#question-number')).toHaveText('10/10');
      await expect(page.locator('#score')).toHaveText('180');
      await page.evaluate(scroll => scrollTo({ top: scroll, behavior: 'instant' }), scroll);
      const clipped = await snapshot(page);
      expect(clipped.scroll).toBe(scroll);
      expect(clipped.board.full).toBe(false);
      if (finish === 'answer') {
        expect(clipped.answers[3].hit).toBe(true);
        await raw(page, touch, '#answers [aria-keyshortcuts="4"]');
      } else {
        await page.clock.runFor(9999);
        await expect(page.locator('#timer')).toHaveText('1 giây');
        await page.clock.runFor(1);
        await expect(page.locator('#round-status')).toContainText('Hết giờ!');
      }
      const score = await page.locator('#score').textContent();
      await page.clock.runFor(849);
      expect((await snapshot(page)).board.full).toBe(false);
      await page.clock.runFor(1);
      assertDeck(await snapshot(page), 'finished', null, false);
      await expect(page.locator('#restart')).toBeFocused();
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe(score);
      await raw(page, touch, '#restart');
      assertDeck(await snapshot(page), 'playing', null, false);
      await expect(page.locator('#timer')).toHaveText('10 giây');
      await expect(page.locator('#best')).toHaveText(score);
    } finally {
      await context.close();
    }
  });
}
