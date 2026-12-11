const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const route = '/games/ban-gach.html';
const game = '.game.ban-gach';
const board = '#board';
const primary = '#start';
const pause = '#pause';
const tools = {
  library: '.game-toolbar-library',
  sound: '#sound-toggle',
  fullscreen: '.game-fullscreen',
  restart: '.game-toolbar > [data-game-restart]',
};
const visible = [board, '#game-title', '#score', '#lives', '#best-score', '#level', '.ban-gach-quick-guide'];
const dimensions = [[320,700,296], [390,844,366], [560,320,284], [568,320,292], [607,336,312], [608,336,312], [640,360,346], [844,390,386], [1560,918,688]];

async function open(page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(route);
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
  await page.evaluate(() => document.fonts.ready);
}

async function snapshot(page, extra = [], ignore = []) {
  return page.evaluate(({ extra, ignore, visible, tools, pause }) => {
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const selectors = [...visible, ...Object.values(tools), pause, ...extra].filter(id => !ignore.includes(id));
    const metrics = Object.fromEntries(selectors.map(id => {
      const el = document.querySelector(id);
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const hits = [[x,y],[r.left+2,y],[r.right-2,y],[x,r.top+2],[x,r.bottom-2]]
        .map(([px,py]) => el.contains(document.elementFromPoint(px,py)));
      return [id, { ...r.toJSON(), hits }];
    }));
    const stat = id => document.querySelector(id).value;
    return { metrics, score: stat('#score'), best: stat('#best-score'), lives: stat('#lives'), level: stat('#level'),
      status: document.querySelector('#game-status').textContent,
      current: document.activeElement.id || document.activeElement.className,
      y: scrollY, width: document.documentElement.clientWidth, height: innerHeight,
      scrollWidth: document.documentElement.scrollWidth, header: document.fullscreenElement ? 0 : header.bottom,
    };
  }, { extra, ignore, visible, tools, pause });
}

function expectFold(s, extras = []) {
  expect(s.y).toBe(0);
  expect(s.scrollWidth).toBe(s.width);
  for (const [id, b] of Object.entries(s.metrics)) {
    expect(b.top, id).toBeGreaterThanOrEqual(s.header);
    expect(b.bottom, id).toBeLessThanOrEqual(s.height + .05);
    expect(b.left, id).toBeGreaterThanOrEqual(0);
    expect(b.right, id).toBeLessThanOrEqual(s.width);
    if ([pause, ...Object.values(tools), ...extras].includes(id)) {
      expect(b.width, id).toBeGreaterThanOrEqual(44);
      expect(b.height, id).toBeGreaterThanOrEqual(44);
      expect(b.hits, id).toEqual([true,true,true,true,true]);
    }
  }
}

function box(s) {
  const { x, y, width, height } = s.metrics[board];
  return { x, y, width, height };
}

async function evidence(page, file, data) {
  const out = process.env.TOBI_BRICK_EVIDENCE;
  if (!out) return;
  await fs.mkdir(out, { recursive: true });
  await fs.writeFile(path.join(out, `${file}.json`), JSON.stringify(data, null, 2));
  await page.screenshot({ path: path.join(out, `${file}.png`) });
}

async function raw(page, target, touch, xRatio = .5, yRatio = .5) {
  const { x, y, hit } = await page.locator(target).evaluate((el, { xRatio, yRatio }) => {
    const bounds = el.getBoundingClientRect();
    const x = xRatio === 1 ? bounds.right - 2 : bounds.left + bounds.width * xRatio;
    const y = bounds.top + bounds.height * yRatio;
    return { x, y, hit: el.contains(document.elementFromPoint(x,y)) };
  }, { xRatio, yRatio });
  expect(hit, target).toBe(true);
  if (touch) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
}

async function paddle(page) {
  return page.locator(board).evaluate(el => {
    const row = el.getContext('2d').getImageData(0, 339, el.width, 1).data;
    for (let x = 0; x < el.width; x++) {
      const i = 4 * x;
      if (row[i] === 155 && row[i+1] === 227 && row[i+2] === 206) return x;
    }
    return -1;
  });
}

for (const colorScheme of ['light', 'dark']) {
  for (const [width, height, minimum] of dimensions) {
    test(`Bắn gạch shows full board, HUD, Start and Pause/Resume at ${width}×${height} ${colorScheme}`, async ({ browser }) => {
      const touch = width < 1000;
      const page = await browser.newPage({
        viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', colorScheme,
      });
      try {
        await open(page);
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        const ready = await snapshot(page, [primary], [tools.restart]);
        expectFold(ready, [primary]);
        expect(ready.metrics[board].width).toBeGreaterThanOrEqual(minimum - .5);
        expect(ready.metrics[board].width * .75).toBeCloseTo(ready.metrics[board].height, 1);
        expect(ready.metrics[board].left + ready.metrics[board].width/2).toBeCloseTo(width/2, 1);
        if (width >= 608) expect(ready.metrics[pause].width).toBe(ready.metrics[tools.library].width);
        await expect(page.locator(pause)).toBeDisabled();
        await expect(page.locator(tools.restart)).toBeHidden();
        await evidence(page, `ready-${width}-${colorScheme}`, ready);

        await raw(page, primary, touch, 1);
        await expect(page.locator(game)).toBeFocused();
        await expect(page.locator(pause)).toBeEnabled();
        await expect(page.locator('#game-overlay')).toBeHidden();
        const active = await snapshot(page);
        expectFold(active);
        expect(box(active)).toEqual(box(ready));
        expect(active.metrics[board].hits.every(Boolean)).toBe(true);
        expect(active.lives).toBe('3');
        await page.clock.runFor(220);
        await evidence(page, `active-${width}-${colorScheme}`, await snapshot(page));

        await raw(page, pause, touch, 1);
        await expect(page.locator(primary)).toHaveText('Chơi tiếp');
        await expect(page.locator(primary)).toBeFocused();
        await expect(page.getByRole('button', { name: 'Chơi tiếp', exact: true })).toHaveCount(1);
        const paused = await snapshot(page, [primary]);
        expectFold(paused, [primary]);
        expect(box(paused)).toEqual(box(ready));
        const still = await page.locator(board).evaluate(el => el.toDataURL());
        await page.clock.runFor(900);
        expect(await page.locator(board).evaluate(el => el.toDataURL())).toBe(still);
        await evidence(page, `paused-${width}-${colorScheme}`, paused);
        await raw(page, primary, touch, 1);
        await expect(page.locator(game)).toBeFocused();
        await page.clock.runFor(180);
        expect(await page.locator(board).evaluate(el => el.toDataURL())).not.toBe(still);
        expect(box(await snapshot(page))).toEqual(box(active));
      } finally {
        await page.close();
      }
    });
  }
}

test('Bắn gạch retains real keyboard, mouse, touch drag, sound and blur pause', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
  });
  try {
    await open(page);
    await raw(page, primary, true);
    const middle = await paddle(page);
    // The first fully opaque pixel can be one pixel inside the rounded paddle edge.
    expect(middle).toBeGreaterThanOrEqual(186);
    expect(middle).toBeLessThanOrEqual(188);
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(140);
    await page.keyboard.up('ArrowRight');
    expect(await paddle(page)).toBeGreaterThan(middle + 45);
    const rect = await page.locator(board).boundingBox();
    await page.mouse.move(rect.x + rect.width * .2, rect.y + rect.height * .7);
    await page.clock.runFor(32);
    expect(await paddle(page)).toBeLessThan(50);

    const cdp = await page.context().newCDPSession(page);
    const y = rect.y + rect.height * .8;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rect.x + rect.width * .2, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: rect.x + rect.width * .8, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.clock.runFor(32);
    expect(await paddle(page)).toBeGreaterThan(310);
    expect((await snapshot(page)).y).toBe(0);
    await page.keyboard.press('Space');
    await expect(page.locator(primary)).toHaveText('Chơi tiếp');
    await page.keyboard.press('Space');
    await expect(page.locator('#game-overlay')).toBeHidden();
    await raw(page, tools.sound, true);
    await expect(page.locator(tools.sound)).toHaveAttribute('aria-pressed', 'false');

    // Dispatch the browser lifecycle event without switching the test desktop window.
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(page.locator('#game-status')).toHaveText('Đã tạm dừng.');
    await expect(page.locator(tools.sound)).toBeFocused();
    const frame = await page.locator(board).evaluate(el => el.toDataURL());
    await page.clock.runFor(300);
    expect(await page.locator(board).evaluate(el => el.toDataURL())).toBe(frame);
  } finally {
    await page.close();
  }
});

async function sacrifice(page, lives, touch, afterPointer) {
  // The served ball's opening angle alternates with lives. Move the paddle away.
  await raw(page, board, touch, lives % 2 ? .035 : .965, .75);
  if (afterPointer) await afterPointer();
  await page.clock.runFor(2400);
  await expect(page.locator('#lives')).toHaveText(String(lives - 1));
}

for (const [width, height] of [[320,700], [568,320], [640,360], [844,390], [1560,918]]) {
  test(`Bắn gạch physical Phát bóng, loss and Replay stay visible at ${width}`, async ({ browser }) => {
    const touch = width < 1000;
    const page = await browser.newPage({
      viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', colorScheme: 'dark',
    });
    try {
      await open(page);
      await raw(page, primary, touch);
      const active = await snapshot(page);
      for (const life of [3,2]) {
        await sacrifice(page, life, touch);
        await expect(page.locator(primary)).toHaveText('Phát bóng');
        await expect(page.locator(primary)).toBeFocused();
        await expect(page.locator('#game-status')).toHaveText(`Trượt bóng! Bạn còn ${life - 1} mạng.`);
        const served = await snapshot(page, [primary]);
        expectFold(served, [primary]);
        expect(box(served)).toEqual(box(active));
        await evidence(page, `launch-${width}-life-${life - 1}`, served);
        await raw(page, primary, touch, 1);
        await expect(page.locator(game)).toBeFocused();
      }
      const focus = width === 320 ? '.theme-toggle' : width === 640 ? tools.restart : width === 844 ? tools.fullscreen : tools.library;
      await sacrifice(page, 1, touch, async () => {
        if (focus === tools.restart || focus === tools.fullscreen || focus === tools.library) {
          for (const selector of [pause, tools.library, tools.sound, tools.fullscreen, tools.restart]) {
            await page.keyboard.press('Tab');
            await expect(page.locator(selector)).toBeFocused();
            if (selector === focus) break;
          }
        } else {
          await raw(page, focus, touch);
        }
        await expect(page.locator(focus)).toBeFocused();
      });
      await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-end', '');
      await expect(page.locator(primary)).toHaveText('Chơi lại');
      await expect(page.locator(focus === tools.restart ? primary : focus)).toBeFocused();
      await expect(page.locator(tools.restart)).toBeHidden();
      const result = await snapshot(page, [primary, '[data-game-next]'], [tools.restart]);
      expectFold(result, [primary, '[data-game-next]']);
      expect(box(result)).toEqual(box(active));
      expect(Number(result.score)).toBeGreaterThan(0);
      expect(result.score).toBe(result.best);
      const scope = page.locator('.ban-gach-deck');
      await expect(scope.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
      await expect(scope.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
      await evidence(page, `lost-${width}`, result);
      if (focus === tools.restart) {
        await page.keyboard.press('Tab');
        await expect(page.locator('[data-game-next]')).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(page.locator(primary)).toBeFocused();
      }
      await raw(page, primary, touch, 1);
      const replay = await snapshot(page);
      expectFold(replay);
      expect([replay.lives, replay.score, replay.best, replay.level]).toEqual(['3','0',result.score,'1']);
      await expect(page.locator(game)).toBeFocused();
    } finally {
      await page.close();
    }
  });
}

// Aiming trace discovered offline against the original 18 bricks. No fixture changes game
// state here: these are only real browser mouse moves and a deterministic clock.
const levelOneRoute = [
  [1112,378], [2520,426], [4264,229], [5704,311], [7144,173], [8552,114],
  [9944,56], [11528,54], [13464,378], [15144,425], [17080,226], [18712,107],
  [20472,64], [22376,220], [23992,301], [25752,203], [27512,96],
];

test('Bắn gạch clears all 18 real bricks, then Next Level fits and preserves score/fullscreen', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 460 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const field = await page.locator(board).boundingBox();
  expect(field.width).toBe(480);
  await raw(page, primary, false);
  let time = 0;
  for (const [targetTime, logicalX] of levelOneRoute) {
    await page.clock.runFor(targetTime - time);
    time = targetTime;
    await page.mouse.move(field.x + logicalX, field.y + field.height / 2);
  }
  await page.clock.runFor(2000);
  await expect(page.locator(primary)).toHaveText('Chơi màn 2');
  await expect(page.locator('#game-status')).toHaveText('Qua màn! Bóng sẽ nhanh hơn ở màn 2.');
  const clear = await snapshot(page, [primary]);
  expect([clear.level, clear.score, clear.lives, clear.best]).toEqual(['2','180','3','180']);
  expect(clear.current).toBe('start');
  await evidence(page, 'real-level2-900', clear);

  for (const [width, height] of [[320,700],[568,320],[640,360],[844,390],[1560,918],[568,320]]) {
    await page.setViewportSize({ width, height });
    expectFold(await snapshot(page, [primary]), [primary]);
  }
  const before = await snapshot(page, [primary]);
  await raw(page, tools.fullscreen, false);
  await expect(page.locator(tools.fullscreen)).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.fullscreenElement?.matches('.ban-gach'))).toBe(true);
  const full = await snapshot(page, [primary]);
  expectFold(full, [primary]);
  expect(full.metrics[board].width).toBeGreaterThanOrEqual(before.metrics[board].width);
  expect([full.level, full.score, full.lives]).toEqual(['2','180','3']);
  await evidence(page, 'real-level2-fullscreen-568', full);
  await raw(page, tools.fullscreen, false);
  await expect(page.locator(tools.fullscreen)).toHaveAttribute('aria-pressed', 'false');
  await raw(page, primary, false, 1);
  await expect(page.locator(game)).toBeFocused();
  expect(box(await snapshot(page))).toEqual(box(before));
});

test('Bắn gạch keeps the real filtered library link after the last ball', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto('/games/?sort=score&cat=Ph%E1%BA%A3n+x%E1%BA%A1&q=ban+gach');
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await expect(page).toHaveURL(url => url.searchParams.get('page') === '1');
  const url = page.url();
  await page.locator('.game-list a[href="/games/ban-gach.html"]').click();
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
  await page.evaluate(() => document.fonts.ready);
  await raw(page, primary, false);
  for (const lives of [3,2,1]) {
    await sacrifice(page, lives, false);
    if (lives > 1) await raw(page, primary, false);
  }
  await expect(page.locator(tools.library)).toHaveAttribute('href', url);
  await raw(page, tools.library, false, 1);
  await expect(page).toHaveURL(url);
  await expect(page.locator('#game-search')).toHaveValue('ban gach');
  await expect(page.locator('#game-sort')).toHaveValue('score');
  await expect(page.getByRole('button', { name: /^Phản xạ \(/ })).toHaveAttribute('aria-pressed', 'true');
});

for (const [width, height, enlarged] of [[320,700,true], [559,320,false], [568,319,false], [640,300,false]]) {
  test(`Bắn gạch fallback ${width}×${height} reveals real Pause, Resume and launch without shrinking physics`, async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    });
    try {
      if (enlarged) {
        const client = await page.context().newCDPSession(page);
        await client.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
      }
      await open(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await page.locator('#game-overlay').evaluate(el => getComputedStyle(el).position)).toBe('static');
      if (enlarged) expect(await page.locator('html').evaluate(el => getComputedStyle(el).fontSize)).toBe('32px');
      const focusedAction = async () => {
        await expect(page.locator(primary)).toBeFocused();
        const frame = await snapshot(page, [primary]);
        expect(frame.metrics[primary].top).toBeGreaterThanOrEqual(frame.header);
        expect(frame.metrics[primary].bottom).toBeLessThanOrEqual(height);
        expect(frame.metrics[primary].hits.every(Boolean)).toBe(true);
        return frame;
      };
      const visibleBoard = async () => {
        await expect(page.locator(game)).toBeFocused();
        const frame = await snapshot(page);
        expect(frame.metrics[board].hits[0]).toBe(true);
        expect(frame.metrics[board].y + frame.metrics[board].height / 2).toBeGreaterThan(frame.header);
        expect(frame.scrollWidth).toBe(width);
        expect(frame.metrics[board].top).toBeGreaterThanOrEqual(frame.header);
        expect(frame.metrics[board].bottom).toBeLessThanOrEqual(height);
        return frame;
      };
      await page.locator(primary).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await raw(page, primary, true);
      await visibleBoard();

      await page.locator(pause).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await raw(page, pause, true);
      await expect(page.locator(primary)).toHaveText('Chơi tiếp');
      await evidence(page, `fallback-${width}-${height}-paused`, await focusedAction());
      await raw(page, primary, true, 1);
      await evidence(page, `fallback-${width}-${height}-resumed`, await visibleBoard());
      await raw(page, board, true, .035, .5);
      await page.clock.runFor(2400);
      await expect(page.locator(primary)).toHaveText('Phát bóng');
      await evidence(page, `fallback-${width}-${height}-serve`, await focusedAction());
      await raw(page, primary, true);
      await visibleBoard();
    } finally {
      await page.close();
    }
  });
}


test('Bắn gạch centered-paddle loss preserves exterior focus on the short screen', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 640, height: 300 }, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce',
  });
  try {
    await open(page);
    await page.locator(primary).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await raw(page, primary, true);
    for (const lives of [3, 2]) {
      await page.clock.runFor(6500);
      await expect(page.locator('#lives')).toHaveText(String(lives - 1));
      await expect(page.locator(primary)).toHaveText('Phát bóng');
      await raw(page, primary, true);
    }
    await raw(page, '.theme-toggle', true);
    await expect(page.locator('.theme-toggle')).toBeFocused();
    const held = await page.evaluate(() => scrollY);
    expect(held).toBeGreaterThan(0);
    await page.clock.runFor(6500);
    await expect(page.locator('#lives')).toHaveText('0');
    await expect(page.locator('#score')).toHaveText('30');
    await expect(page.locator('.theme-toggle')).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(held);
  } finally {
    await page.close();
  }
});
