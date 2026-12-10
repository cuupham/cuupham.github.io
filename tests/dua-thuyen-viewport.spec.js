const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const race = '/games/dua-thuyen.html';
const record = 'tobirift:dua-thuyen:best';
const left = '[data-lane-step="-1"]';
const right = '[data-lane-step="1"]';
const pause = '[data-lane-pause]';
const lane = '[data-lane-status]';
const stage = '#board';
const restart = '.game-toolbar [data-game-restart]';
const help = '.game-meta .game-guide-link';
const category = '.game-meta .game-category-link';
const library = '.game-toolbar-library';
const fullscreen = '.game-fullscreen';
const targets = ['#boat-mode', left, pause, right, '.game-toolbar-library', restart, '.game-fullscreen'];
const visible = [
  stage, '#game-title', '#score', '#distance', '#lives', '#best',
  '#boat-mode-note', lane, '#round-status', '.dua-thuyen-quick-guide',
];
const sizes = [
  [320, 680, 300], [320, 700, 300], [390, 844, 370], [608, 336, 285],
  [568, 320, 245], [640, 360, 315], [844, 390, 335], [1067, 815, 665], [1560, 918, 665],
];

async function fixture(page, random = .5) {
  await page.addInitScript(value => { Math.random = () => value; }, random);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

async function ready(page) {
  await expect(page.locator('#river')).toHaveAttribute('data-phase', 'idle');
  await page.evaluate(() => document.fonts.ready);
}

async function open(page, random) {
  await fixture(page, random);
  await page.goto(race);
  await ready(page);
}

async function snapshot(page, selectors = [], omit = []) {
  return page.evaluate(({ selectors, omit, targets, visible, lane }) => {
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const list = [...visible, ...targets, ...selectors].filter(id => !omit.includes(id));
    const metrics = Object.fromEntries(list.map(id => {
      const el = document.querySelector(id);
      const b = el.getBoundingClientRect();
      const x = b.x + b.width / 2;
      const y = b.y + b.height / 2;
      const hits = [[x,y], [b.left+2,y], [b.right-2,y], [x,b.top+2], [x,b.bottom-2]]
        .map(([px,py]) => el.contains(document.elementFromPoint(px,py)));
      return [id, { ...b.toJSON(), hits }];
    }));
    return {
      height: window.innerHeight, width: document.documentElement.clientWidth,
      scroll: window.scrollY, scrollWidth: document.documentElement.scrollWidth,
      headerBottom: document.fullscreenElement ? 0 : header.bottom,
      metrics,
      score: document.querySelector('#score').value,
      distance: document.querySelector('#distance').value,
      lives: document.querySelector('#lives').value,
      best: document.querySelector('#best').value,
      lane: document.querySelector(lane).textContent,
      verdict: document.querySelector('#round-status').textContent,
      focus: document.activeElement.id || document.activeElement.className,
    };
  }, { selectors, omit, targets, visible, lane });
}

function expectFold(s, extraTargets = []) {
  expect(s.scroll).toBe(0);
  expect(s.scrollWidth).toBe(s.width);
  for (const [id, rect] of Object.entries(s.metrics)) {
    expect(rect.top, id).toBeGreaterThanOrEqual(s.headerBottom);
    expect(rect.bottom, id).toBeLessThanOrEqual(s.height + .05);
    expect(rect.left, id).toBeGreaterThanOrEqual(0);
    expect(rect.right, id).toBeLessThanOrEqual(s.width);
    if ([...targets, ...extraTargets].includes(id)) {
      // A 44px control at a fractional offset can report 43.99998px from
      // getBoundingClientRect(); allow only that sub-pixel rounding.
      expect(rect.width, id).toBeGreaterThanOrEqual(43.99);
      expect(rect.height, id).toBeGreaterThanOrEqual(43.99);
      expect(rect.hits, id).toEqual([true, true, true, true, true]);
    }
  }
}

function equalRow(s, items) {
  const first = s.metrics[items[0]];
  for (const id of items.slice(1)) {
    for (const dimension of ['top', 'bottom', 'height', 'width']) {
      expect(s.metrics[id][dimension], `${id} ${dimension}`).toBeCloseTo(first[dimension], 1);
    }
  }
}

function box(s, selector = stage) {
  const { x, y, width, height } = s.metrics[selector];
  return { x, y, width, height };
}

async function evidence(page, slug, data) {
  const out = process.env.TOBI_BOAT_EVIDENCE;
  if (!out) return;
  await fs.mkdir(out, { recursive: true });
  await fs.writeFile(path.join(out, `${slug}.json`), JSON.stringify(data, null, 2));
  await page.screenshot({ path: path.join(out, `${slug}.png`) });
}

async function raw(page, selector, touch, xScale = .5, yScale = .5) {
  const { x, y, hit } = await page.locator(selector).evaluate((el, input) => {
    const r = el.getBoundingClientRect();
    const x = input.xScale === 1 ? r.right - 2 : r.x + r.width * input.xScale;
    const y = r.y + r.height * input.yScale;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
  }, { xScale, yScale });
  expect(hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

for (const colorScheme of ['light', 'dark']) {
  for (const [width, height, minRiver] of sizes) {
    test(`Đua thuyền shows Start, full river, HUD and real controls at ${width}×${height} ${colorScheme}`, async ({ browser }) => {
      const touch = width < 1000;
      const page = await browser.newPage({
        viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme, reducedMotion: 'reduce',
      });
      try {
        await open(page);
        expect(await page.locator('html').getAttribute('data-theme')).toBe(colorScheme);
        const foldedHelp = [390,568,640,844,1067,1560].includes(width) ? [help, category] : [];
        const idle = await snapshot(page, ['#start', ...foldedHelp]);
        expectFold(idle, ['#start', ...foldedHelp]);
        equalRow(idle, [library, restart, fullscreen]);
        if (foldedHelp.length) equalRow(idle, foldedHelp);
        expect(idle.metrics[stage].width).toBeGreaterThanOrEqual(minRiver);
        expect(idle.metrics[stage].width * 352 / 400).toBeCloseTo(idle.metrics[stage].height, 1);
        expect(idle.metrics[stage].left + idle.metrics[stage].width / 2).toBeCloseTo(width / 2, 1);
        await expect(page.locator(left)).toBeDisabled();
        await expect(page.locator(pause)).toBeDisabled();
        await expect(page.locator('#lives')).toHaveText('3');
        await evidence(page, `ready-${width}-${height}-${colorScheme}`, idle);

        await raw(page, '#start', touch, 1);
        await expect(page.locator(stage)).toBeFocused();
        await expect(page.locator('#boat-mode')).toBeDisabled();
        const playing = await snapshot(page, foldedHelp);
        expectFold(playing, foldedHelp);
        equalRow(playing, [library, restart, fullscreen]);
        expect(playing.metrics[stage].hits).toEqual([true, true, true, true, true]);
        expect(box(playing)).toEqual(box(idle));
        expect(playing.lane).toBe('Làn 3/5');
        const buttons = [left, pause, right].map(id => playing.metrics[id]);
        for (const button of buttons) {
          expect(button.width).toBeCloseTo(buttons[0].width, 1);
          expect(button.height).toBeCloseTo(buttons[0].height, 1);
        }

        await raw(page, left, touch, 1);
        await expect(page.locator(lane)).toHaveText('Làn 2/5');
        await page.keyboard.press('d');
        await expect(page.locator(lane)).toHaveText('Làn 3/5');
        await raw(page, stage, touch, 332 / 400, .65);
        await expect(page.locator(lane)).toHaveText('Làn 5/5');
        await raw(page, right, touch, 1);
        await expect(page.locator(lane)).toHaveText('Làn 5/5');
        await page.clock.runFor(600);
        const live = await snapshot(page);
        expectFold(live);
        expect(box(live)).toEqual(box(idle));
        expect(live.distance).not.toBe('0 m');
        await evidence(page, `active-${width}-${height}-${colorScheme}`, live);

        await raw(page, pause, touch, 1);
        await expect(page.locator('#river')).toHaveAttribute('data-phase', 'paused');
        await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toHaveCount(1);
        await expect(page.locator(pause)).toHaveText('Tiếp tục');
        await expect(page.locator(left)).toBeDisabled();
        await page.clock.runFor(900);
        const held = await snapshot(page, foldedHelp);
        expectFold(held, foldedHelp);
        equalRow(held, [library, restart, fullscreen]);
        expect(box(held)).toEqual(box(live));
        expect(held.distance).toBe(live.distance);
        expect(held.lives).toBe(live.lives);
        await evidence(page, `paused-${width}-${height}-${colorScheme}`, held);
        await raw(page, pause, touch, 1);
        await expect(page.locator(stage)).toBeFocused();
        await page.clock.runFor(500);
        expect(Number.parseInt((await snapshot(page)).distance)).toBeGreaterThan(Number.parseInt(live.distance));
      } finally {
        await page.close();
      }
    });
  }
}

async function swipe(page) {
  const r = await page.locator(stage).boundingBox();
  const x = r.x + r.width * .5;
  const y = r.y + r.height * .7;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 52, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('Đua thuyền native swipe counts one lane, shows a real +20 buoy, and P/Tab resumes once', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
  });
  try {
    await open(page);
    await raw(page, '#start', true);
    const idlePosition = box(await snapshot(page));
    await swipe(page);
    await expect(page.locator(lane)).toHaveText('Làn 4/5');
    await raw(page, stage, true, 266 / 400, .7);
    await page.clock.runFor(3100);
    const buoy = await snapshot(page);
    expectFold(buoy);
    expect(buoy.verdict).toBe('Nhặt được phao, thêm 20 điểm.');
    expect(Number(buoy.score)).toBe(Math.floor(Number.parseInt(buoy.distance) / 10) + 20);
    expect(buoy.lives).toBe('3');
    expect(box(buoy)).toEqual(idlePosition);
    await evidence(page, 'buoy-640-touch', buoy);

    await page.keyboard.press('p');
    await expect(page.locator('#river')).toHaveAttribute('data-phase', 'paused');
    await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toHaveCount(1);
    expect((await snapshot(page)).distance).toBe(buoy.distance);
    await page.keyboard.press('Tab');
    await expect(page.locator(pause)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('#river')).toHaveAttribute('data-phase', 'playing');
    await expect(page.locator(stage)).toBeFocused();
    expect((await snapshot(page)).distance).toBe(buoy.distance);
  } finally {
    await page.close();
  }
});

test('Đua thuyền real adjacent hazards wait through the original .6s damage protection', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 0);
  await raw(page, '#start', false);
  await raw(page, stage, false, 266 / 400, .65);
  await page.clock.runFor(52000);
  let current = await snapshot(page);
  expect(current.lives).toBe('3');
  expect(Number.parseInt(current.distance)).toBeGreaterThan(1700);
  // The constant-zero generator places the high-distance hazards at 61 + 28n.
  // Wait until the previous contact window passed but the next one has not started.
  const slot = distance => (Number.parseInt(distance) - 61) % 28;
  for (let frame = 0; frame < 60 && (slot(current.distance) < 9 || slot(current.distance) > 13); frame++) {
    await page.clock.runFor(16);
    current = await snapshot(page);
  }
  expect(slot(current.distance)).toBeGreaterThanOrEqual(9);
  expect(slot(current.distance)).toBeLessThanOrEqual(13);
  await page.evaluate(() => {
    window.boatHits = [];
    const display = document.querySelector('#lives');
    new MutationObserver(() => boatHits.push({ lives: display.value, time: performance.now() }))
      .observe(display, { subtree: true, childList: true, characterData: true });
  });
  await raw(page, stage, false, 200 / 400, .65);
  await expect(page.locator(lane)).toHaveText('Làn 3/5');
  let events = [];
  for (let frame = 0; frame < 54; frame++) {
    await page.clock.runFor(16);
    events = await page.evaluate(() => boatHits);
    if (events.length) break;
  }
  expect(events).toHaveLength(1);
  expect(events[0].lives).toBe('2');
  const elapsed = await page.evaluate(() => performance.now() - boatHits[0].time);
  await page.clock.runFor(584 - elapsed);
  await expect(page.locator('#lives')).toHaveText('2');
  await page.clock.runFor(66);
  events = await page.evaluate(() => boatHits);
  expect(events).toHaveLength(2);
  const separation = events[1].time - events[0].time;
  expect(separation).toBeGreaterThanOrEqual(599);
  expect(separation).toBeLessThanOrEqual(635);
  expect(events[1].lives).toBe('1');
  await evidence(page, 'protection-640', { ...await snapshot(page), separation, events });
});

for (const width of [320, 390, 568, 640, 844, 1067, 1560]) {
  test(`Đua thuyền seeded result is visible, preserves native Theme focus and replays at ${width}`, async ({ browser }) => {
    const height = { 320: 700, 390: 844, 568: 320, 640: 360, 844: 390, 1067: 815, 1560: 918 }[width];
    const touch = width < 1000;
    const page = await browser.newPage({
      viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
    });
    try {
      await open(page);
      await raw(page, '#start', touch);
      await raw(page, '.theme-toggle', touch);
      await expect(page.locator('.theme-toggle')).toBeFocused();
      await page.clock.runFor(9500);
      await expect(page.locator('#river')).toHaveAttribute('data-phase', 'over');
      await expect(page.locator('.theme-toggle')).toBeFocused();
      const endActions = ['#restart', '[data-game-next]'];
      const result = await snapshot(page, endActions, [restart]);
      expectFold(result, endActions);
      equalRow(result, [library, fullscreen]);
      await expect(page.locator('.game-end-record')).toBeHidden();
      expect(result.distance).toBe('121 m');
      expect(result.score).toBe('12');
      expect(result.lives).toBe('0');
      expect(result.best).toBe('121 m');
      expect(result.verdict).toBe('Đã hết mạng. Ván chơi kết thúc.');
      expect(await page.evaluate(key => localStorage.getItem(key), record)).toBe('121');
      const layout = page.locator('.dua-thuyen-layout');
      await expect(layout.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(layout.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
      await evidence(page, `result-${width}`, result);
      await raw(page, '#restart', touch, 1);
      await expect(page.locator(stage)).toBeFocused();
      expect(await page.locator('#distance').textContent()).toBe('0 m');
      expect(await page.locator('#lives').textContent()).toBe('3');
      expect(await page.locator('#best').textContent()).toBe('121 m');
    } finally {
      await page.close();
    }
  });
}

for (const [name, target, handsOff] of [
  ['toolbar Replay', restart, true],
  ['Library', '.game-toolbar-library', false],
  ['fullscreen', '.game-fullscreen', false],
]) {
  test(`Đua thuyền final collision keeps keyboard focus usable from ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await raw(page, '#start', false);
    await page.clock.runFor(5400);
    await expect(page.locator('#river')).toHaveAttribute('data-phase', 'playing');
    await expect(page.locator('#lives')).toHaveText('1');
    await expect(page.locator(stage)).toBeFocused();

    for (const selector of [left, pause, right, '.game-toolbar-library', restart, '.game-fullscreen']) {
      await page.keyboard.press('Tab');
      await expect(page.locator(selector)).toBeFocused();
      if (selector === target) break;
    }
    await page.clock.runFor(500);
    await expect(page.locator('#river')).toHaveAttribute('data-phase', 'over');
    await expect(page.locator(restart)).toBeHidden();
    await expect(page.locator(handsOff ? '#restart' : target)).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    if (handsOff) {
      await page.keyboard.press('Tab');
      await expect(page.locator('[data-game-next]')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator('#restart')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#river')).toHaveAttribute('data-phase', 'playing');
      await expect(page.locator(stage)).toBeFocused();
    }
  });
}

test('Đua thuyền real filtered card return and existing practice mode stay independent of records', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(key => localStorage.setItem(key, '77'), record);
  await fixture(page);
  await page.goto('/games/?sort=score&cat=%C4%90ua&q=thuyen');
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await expect(page).toHaveURL(url => url.searchParams.get('page') === '1');
  const filtered = page.url();
  await page.locator('.game-list a[href="/games/dua-thuyen.html"]').click();
  await ready(page);
  const mode = page.locator('#boat-mode');
  await mode.selectOption('practice');
  await expect(page.locator('#boat-mode-note')).toContainText('5 mạng');
  await expect(page.locator('#boat-mode-note')).toContainText('Không ghi kỷ lục');
  expectFold(await snapshot(page, ['#start']), ['#start']);
  await raw(page, '#start', false);
  await expect(page.locator('#lives')).toHaveText('5');
  await page.clock.runFor(21000);
  await expect(page.locator('#river')).toHaveAttribute('data-phase', 'over');
  await expect(page.locator('#restart')).toBeFocused();
  await expect(page.locator('#game-summary')).toContainText('Ván luyện không ghi kỷ lục.');
  await expect(page.locator('#best')).toHaveText('77 m');
  expect(await page.evaluate(key => localStorage.getItem(key), record)).toBe('77');
  expectFold(await snapshot(page, ['#restart', '[data-game-next]'], [restart]), ['#restart','[data-game-next]']);
  await expect(page.locator('.dua-thuyen-layout').getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
  await expect(page.locator('.game-toolbar-library')).toHaveAttribute('href', filtered);
  await raw(page, '.game-toolbar-library', false, 1);
  await expect(page).toHaveURL(filtered);
  await expect(page.locator('#game-search')).toHaveValue('thuyen');
  await expect(page.locator('#game-sort')).toHaveValue('score');
  await expect(page.getByRole('button', { name: /^Đua \(/ })).toHaveAttribute('aria-pressed', 'true');
});

test('Đua thuyền actual native fullscreen and exit keep lane, score, lives and pause', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await raw(page, '#start', false);
  await raw(page, right, false);
  await page.clock.runFor(700);
  await raw(page, pause, false);
  const prior = await snapshot(page);
  await raw(page, '.game-fullscreen', false);
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.fullscreenElement?.matches('.dua-thuyen-game'))).toBe(true);
  await page.clock.runFor(600);
  const full = await snapshot(page);
  expectFold(full);
  expect(full.metrics[stage].width).toBeGreaterThan(prior.metrics[stage].width);
  expect(full.metrics[stage].height).toBeGreaterThan(prior.metrics[stage].height);
  expect(full.distance).toBe(prior.distance);
  expect(full.score).toBe(prior.score);
  expect(full.lives).toBe(prior.lives);
  expect(full.lane).toBe(prior.lane);
  await evidence(page, 'fullscreen-640-paused', full);
  await raw(page, '.game-fullscreen', false);
  await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
  expect(box(await snapshot(page))).toEqual(box(prior));
  await raw(page, pause, false);
  await expect(page.locator(stage)).toBeFocused();
  await page.clock.runFor(400);
  expect(Number.parseInt((await snapshot(page)).distance)).toBeGreaterThan(Number.parseInt(prior.distance));
});

test('Đua thuyền alternate font metrics and existing practice hint fit small first folds', async ({ page }) => {
  for (const [width, height] of [[320, 700], [568, 320], [608, 336], [640, 360]]) {
    await page.setViewportSize({ width, height });
    await page.goto(race);
    await ready(page);
    await page.addStyleTag({ content: '.dua-thuyen-game :is(#boat-mode-note, .dua-thuyen-quick-guide) { font-family: system-ui, sans-serif; letter-spacing: .035em; }' });
    await page.locator('#boat-mode').selectOption('practice');
    await expect(page.locator('#boat-mode-note')).toContainText('Không ghi kỷ lục');
    const foldedHelp = width > 320 ? [help, category] : [];
    expectFold(await snapshot(page, ['#start', ...foldedHelp]), ['#start', ...foldedHelp]);
  }
});

for (const [width, height, largeFont] of [[320, 700, true], [640, 300, false]]) {
  test(`Đua thuyền stacked ${width}×${height}: Start, Resume and owned Replay reveal their targets`, async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    try {
      if (largeFont) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
      }
      await open(page);
      if (largeFont) expect(await page.locator('html').evaluate(el => getComputedStyle(el).fontSize)).toBe('32px');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await page.locator('#game-overlay').evaluate(el => getComputedStyle(el).position)).toBe('static');

      async function expectBoardVisible() {
        await expect(page.locator(stage)).toBeFocused();
        const frame = await snapshot(page);
        const center = frame.metrics[stage].y + frame.metrics[stage].height / 2;
        expect(frame.metrics[stage].hits[0]).toBe(true);
        expect(center).toBeGreaterThan(frame.headerBottom);
        expect(center).toBeLessThan(frame.height);
        expect(frame.scrollWidth).toBe(width);
        if (largeFont) {
          expect(frame.metrics[stage].top).toBeGreaterThanOrEqual(frame.headerBottom);
          expect(frame.metrics[stage].bottom).toBeLessThan(frame.height);
          expect(frame.metrics[pause].hits[0]).toBe(true);
        }
        return frame;
      }

      await page.locator('#start').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await raw(page, '#start', true);
      await expectBoardVisible();

      await page.locator(pause).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const control = await page.locator(pause).boundingBox();
      expect(control.width).toBeGreaterThanOrEqual(43.99);
      expect(control.height).toBeGreaterThanOrEqual(43.99);
      await raw(page, pause, true);
      await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toHaveCount(1);
      await page.locator(pause).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await raw(page, pause, true);
      await expect(page.locator('#river')).toHaveAttribute('data-phase', 'playing');
      await evidence(page, `fallback-${width}-${height}-resumed`, await expectBoardVisible());

      await page.clock.runFor(9500);
      await expect(page.locator('#river')).toHaveAttribute('data-phase', 'over');
      await expect(page.locator('#restart')).toBeFocused();
      const result = await snapshot(page, ['#restart']);
      const replay = result.metrics['#restart'];
      expect(replay.top).toBeGreaterThan(result.headerBottom);
      expect(replay.bottom).toBeLessThan(result.height);
      expect(replay.hits.every(Boolean)).toBe(true);
      await evidence(page, `fallback-${width}-${height}-owned-result`, result);
      await raw(page, '#restart', true);
      expect((await expectBoardVisible()).lives).toBe('3');
    } finally {
      await page.close();
    }
  });
}

test('Đua thuyền stacked automatic finish does not reveal Replay or move an outside header focus', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 640, height: 300 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
  });
  try {
    await open(page);
    await page.locator('#start').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await raw(page, '#start', true);
    await raw(page, '.theme-toggle', true);
    await expect(page.locator('.theme-toggle')).toBeFocused();
    const scrolled = await page.evaluate(() => window.scrollY);
    expect(scrolled).toBeGreaterThan(0);
    await page.clock.runFor(9500);
    await expect(page.locator('#river')).toHaveAttribute('data-phase', 'over');
    await expect(page.locator('.theme-toggle')).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  } finally {
    await page.close();
  }
});

for (const [width,height,reducedMotion] of [[640,360,'no-preference'],[1067,815,'reduce']]) {
  test(`Đua thuyền paints the paddler on its physical trajectory at ${width}×${height}, motion ${reducedMotion}`, async ({ page }) => {
    await page.setViewportSize({ width,height });
    await page.emulateMedia({ reducedMotion });
    await page.addInitScript(() => {
      const originalTranslate = CanvasRenderingContext2D.prototype.translate;
      const originalRotate = CanvasRenderingContext2D.prototype.rotate;
      window.boatPoses = [];
      CanvasRenderingContext2D.prototype.translate = function(x,y) {
        if (this.canvas.id === 'board' && y === 276) window.boatPoses.push({ x, angles:[] });
        return originalTranslate.call(this,x,y);
      };
      CanvasRenderingContext2D.prototype.rotate = function(angle) {
        if (this.canvas.id === 'board') window.boatPoses.at(-1)?.angles.push(angle);
        return originalRotate.call(this,angle);
      };
    });
    await open(page);
    const pose = () => page.evaluate(() => window.boatPoses.at(-1));
    await raw(page, '#start', false);
    expect(await pose()).toEqual({ x:200, angles:[0,0] });
    await page.keyboard.press('ArrowRight');
    await expect(page.locator(lane)).toHaveText('Làn 4/5');
    expect(await pose()).toEqual({ x:200, angles:[0,0] });
    await page.clock.runFor(72);
    const middle = await pose();
    expect(middle.x).toBeGreaterThan(215);
    expect(middle.x).toBeLessThan(250);
    expect(middle.angles[0]).toBeGreaterThan(0); // Hull banks.
    expect(middle.angles[1]).toBeGreaterThan(middle.angles[0]); // Paddle plants farther.
    const painted = await page.locator(stage).evaluate((canvas, x) => {
      // Warm pixels at the actual hull, not at its requested destination.
      const slice = left => {
        const {data} = canvas.getContext('2d').getImageData(left,252,20,43);
        let count = 0;
        for (let i=0; i<data.length; i+=4) {
          if (data[i] === 229 && data[i+1] === 163 && data[i+2] === 94) count++;
        }
        return count;
      };
      return [slice(Math.round(x)-10),slice(256)];
    }, middle.x);
    expect(painted[0]).toBeGreaterThan(20);
    expect(painted[1]).toBe(0);
    await evidence(page, `turn-${width}-${reducedMotion}`, { ...await snapshot(page), pose:middle, painted });
    await page.clock.runFor(128);
    expect(await pose()).toEqual({ x:266, angles:[0,0] });
    await page.keyboard.press('ArrowLeft');
    await page.clock.runFor(48);
    const leftward = await pose();
    expect(leftward.x).toBeLessThan(266);
    expect(leftward.x).toBeGreaterThan(200);
    expect(leftward.angles.every(angle => angle < 0)).toBe(true);
    await page.keyboard.press('p');
    const paused = await pose();
    await page.clock.runFor(300);
    expect(await pose()).toEqual(paused);
    await raw(page, pause, false);
    await page.clock.runFor(180);
    expect(await pose()).toEqual({ x:200, angles:[0,0] });
  });
}

for (const [width,height] of [[568,320],[640,360]]) for (const colorScheme of ['light','dark']) {
  test(`Đua thuyền first-fold Cách chơi shows the full real guide at ${width}×${height} ${colorScheme}`, async ({ browser }) => {
    const page = await browser.newPage({ viewport:{width,height},isMobile:true,hasTouch:true,colorScheme,
      reducedMotion:colorScheme === 'light' ? 'reduce' : 'no-preference' });
    try {
      await open(page);
      expectFold(await snapshot(page, ['#start', help, category]), ['#start', help, category]);
      await expect(page.locator(help)).toHaveAttribute('href','#game-guide');
      await expect(page.locator(category)).toHaveAttribute('href', /^\/games\/\?cat=.+#game-library-title$/);
      await raw(page, help, true);
      await expect(page).toHaveURL(/#game-guide$/);
      await expect(page.locator('#game-guide')).toBeFocused();
      const fullGuide = () => page.locator('#game-guide').evaluate(guide => {
        const bounds = guide.getBoundingClientRect();
        const header = document.querySelector('.site-header').getBoundingClientRect();
        const scrollPadding = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart);
        return { top:bounds.top, bottom:bounds.bottom, sticky:header.bottom, viewport:innerHeight,
          full: bounds.top >= header.bottom && bounds.bottom <= innerHeight,
          settled: Math.abs(bounds.top - scrollPadding) <= 1 };
      });
      await expect.poll(fullGuide).toMatchObject({ full:true, settled:true });
      await expect(page.locator('#game-hint')).toHaveCount(1);
      await expect(page.locator('#game-hint')).toContainText('mỗi phao +20');
      await evidence(page, `help-${width}-${height}-${colorScheme}`, await fullGuide());
    } finally {
      await page.close();
    }
  });
}

for (const [name,random,x,color] of [
  ['rock',0,68,[201,212,194]], ['log',.5,200,[188,128,91]], ['whirlpool',.8,332,[198,244,223]],
]) {
  test(`Đua thuyền: painted ${name} arrives in its own lane and causes exactly one real collision`, async ({ page }) => {
    await page.setViewportSize({ width:640,height:360 });
    await open(page,random);
    await raw(page,'#start',false);
    await raw(page,stage,false,x / 400,.7);
    await page.clock.runFor(700);
    const painted = await page.locator(stage).evaluate((board, {x,color}) => {
      const {data} = board.getContext('2d').getImageData(x-33,15,66,100);
      let count = 0;
      for(let i=0;i<data.length;i+=4) {
        if (data[i]===color[0] && data[i+1]===color[1] && data[i+2]===color[2]) count++;
      }
      return count;
    }, {x,color});
    expect(painted).toBeGreaterThan(4);
    await evidence(page,`hazard-${name}-approach`,{...await snapshot(page),painted});
    await page.clock.runFor(2800);
    const contact = await snapshot(page);
    expect(contact.lives).toBe('2');
    expect(contact.score).toBe(String(Math.floor(Number.parseInt(contact.distance)/10)));
    expect(contact.verdict).toBe('Va chạm. Còn 2 mạng.');
    await evidence(page,`hazard-${name}-contact`,contact);
  });
}
