const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const url = '/games/chat-trai-cay.html';
const board = '#game-canvas';
const start = '#start';
const replay = '#restart';
const tools = { library: '.game-toolbar-library', fullscreen: '.game-fullscreen', restart: '.game-toolbar [data-game-restart]' };
const clock = '#time-left';
const theme = '.site-header .theme-toggle';
const record = 'tobirift:chat-trai-cay:best';
const hud = ['.hud', '#game-title', '#score', clock, '#lives', '#best-score', '.fruit-slice-guide', '#round-status'];
const dimensions = [[320,700,296],[390,844,366],[640,360,344],[844,390,383],[1560,918,650]];

async function instrument(page) {
  await page.addInitScript(() => {
    Math.random = () => .5;
    const proto = CanvasRenderingContext2D.prototype;
    const fillRect = proto.fillRect;
    const ellipse = proto.ellipse;
    window.renderedFruit = [];
    // Observe centers from the actual canvas draw calls without altering targets, paths or time.
    proto.fillRect = function (x, y, w, h) {
      if (this.canvas.id === 'game-canvas' && !x && !y && w === this.canvas.width && h === this.canvas.height) {
        renderedFruit.length = 0;
      }
      return fillRect.apply(this, arguments);
    };
    proto.ellipse = function (x, y, radius, ...rest) {
      if (this.canvas.id === 'game-canvas' && !x && !y && radius >= 24) {
        const { e, f } = this.getTransform();
        renderedFruit.push({ x: e, y: f, bomb: radius === 24 });
      }
      return ellipse.call(this, x, y, radius, ...rest);
    };
  });
}

async function open(page, { virtual = true, referrer } = {}) {
  await instrument(page);
  if (virtual) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
  await page.goto(url, { referrer });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
}

async function snapshot(page, controls = []) {
  return page.evaluate(({ board, controls, hud }) => {
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const fullscreen = document.fullscreenElement;
    const metrics = Object.fromEntries([board, ...hud, ...controls].map(id => {
      const el = document.querySelector(id);
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const hits = [[x,y],[r.left+2,y],[r.right-2,y],[x,r.top+2],[x,r.bottom-2]]
        .map(([px,py]) => el.contains(document.elementFromPoint(px,py)));
      return [id, { ...r.toJSON(), hits, text: el.textContent }];
    }));
    return {
      metrics, y: scrollY, fullscreenY: fullscreen?.scrollTop ?? 0,
      width: document.documentElement.clientWidth, height: innerHeight,
      scrollWidth: document.documentElement.scrollWidth, header: fullscreen ? 0 : header.bottom,
      focus: document.activeElement.id || document.activeElement.className,
    };
  }, { board, controls, hud });
}

function fold(s, controls, playing = false) {
  expect(s.y).toBe(0);
  expect(s.fullscreenY).toBe(0);
  expect(s.scrollWidth).toBe(s.width);
  for (const [id, b] of Object.entries(s.metrics)) {
    expect(b.top, id).toBeGreaterThanOrEqual(s.header);
    expect(b.bottom, id).toBeLessThanOrEqual(s.height + .05);
    expect(b.left, id).toBeGreaterThanOrEqual(0);
    expect(b.right, id).toBeLessThanOrEqual(s.width);
    if (controls.includes(id)) {
      expect(b.width, id).toBeGreaterThanOrEqual(44);
      expect(b.height, id).toBeGreaterThanOrEqual(44);
      expect(b.hits, id).toEqual([true,true,true,true,true]);
    }
    if (playing && id === board) expect(b.hits, id).toEqual([true,true,true,true,true]);
  }
}

async function evidence(page, file, data) {
  const out = process.env.TOBI_FRUIT_EVIDENCE;
  if (!out) return;
  await fs.mkdir(out, { recursive: true });
  await fs.writeFile(path.join(out, `${file}.json`), JSON.stringify(data, null, 2));
  await page.screenshot({ path: path.join(out, `${file}.png`) });
}

async function raw(page, target, touch, edge = false) {
  const { x, y, hit } = await page.locator(target).evaluate((el, edge) => {
    const bounds = el.getBoundingClientRect();
    const x = edge ? bounds.right - 2 : bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x,y)) };
  }, edge);
  expect(hit, target).toBe(true);
  if (touch) {
    // Virtual round time does not advance Chromium's native touch gesture window.
    // Separate physical taps from the preceding swipe or tap in wall time (including loaded CI).
    await new Promise(resolve => setTimeout(resolve, 750));
    await page.touchscreen.tap(x,y);
  } else await page.mouse.click(x,y);
}

async function rendered(page, bomb = false) {
  return page.locator(board).evaluate((el, bomb) => {
    const r = el.getBoundingClientRect();
    return renderedFruit.filter(f => f.bomb === bomb && f.y < el.height).map(f => {
      const x = r.left + f.x * r.width / el.width, y = r.top + f.y * r.height / el.height;
      return { ...f, clientX: x, clientY: y, hit: document.elementFromPoint(x,y) === el };
    });
  }, bomb);
}

async function slash(page, touch, targets, { throughEdge = false } = {}) {
  expect(targets.length).toBeGreaterThan(0);
  for (const point of targets) expect(point.hit).toBe(true);
  const points = [
    { x: targets[0].clientX - 20, y: targets[0].clientY },
    ...targets.map(p => ({ x: p.clientX, y: p.clientY })),
    { x: targets.at(-1).clientX + 4, y: targets.at(-1).clientY },
  ];
  if (throughEdge) {
    const rect = await page.locator(board).boundingBox();
    points.splice(1, 0, { x: points[0].x, y: rect.y + rect.height + 10 });
  }
  if (touch) {
    const client = await page.context().newCDPSession(page);
    try {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]] });
      for (const p of points.slice(1)) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await client.detach(); }
  } else {
    await page.mouse.move(points[0].x,points[0].y);
    await page.mouse.down();
    for (const p of points.slice(1)) await page.mouse.move(p.x,p.y);
    await page.mouse.up();
  }
}

for (const colorScheme of ['light','dark']) {
  for (const [width, height, minimum] of dimensions) {
    test(`Chặt trái cây opens, slices the first real wave and replays in view at ${width}×${height} ${colorScheme}`, async ({ browser }) => {
      const touch = width < 1000;
      const page = await browser.newPage({
        viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce', colorScheme,
      });
      try {
        await open(page);
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        const opening = [start, tools.library, tools.fullscreen];
        const ready = await snapshot(page, opening);
        fold(ready, opening);
        const b = ready.metrics[board];
        expect(b.width).toBeGreaterThanOrEqual(minimum - .5);
        expect(b.width * 460 / 600).toBeCloseTo(b.height, 1);
        expect(b.left + b.width / 2).toBeCloseTo(width / 2, 1);
        await expect(page.locator(tools.restart)).toBeHidden();
        await evidence(page, `ready-${width}-${colorScheme}`, ready);

        await raw(page, start, touch, true);
        await expect(page.locator(board)).toBeFocused();
        const inGame = Object.values(tools);
        await page.clock.runFor(470);
        const wave = await rendered(page);
        expect(wave).toHaveLength(3);
        const active = await snapshot(page, inGame);
        fold(active, inGame, true);
        expect(active.metrics[board]).toEqual({ ...b, hits: [true,true,true,true,true] });
        await evidence(page, `wave-${width}-${colorScheme}`, { ...active, wave });
        await slash(page, touch, wave, { throughEdge: width === 640 });
        await expect(page.locator('#score')).toHaveText('60');
        await expect(page.locator('#best-score')).toHaveText('60');
        await expect(page.locator('#lives')).toHaveText('3');
        await expect(page.locator('#round-status')).toHaveText('Combo 3 trái! +30 điểm thưởng');
        const scored = await snapshot(page, inGame);
        fold(scored, inGame, true);
        expect(scored.metrics['#round-status'].height).toBe(active.metrics['#round-status'].height);
        expect(scored.metrics[tools.restart].top).toBe(active.metrics[tools.restart].top);
        await page.clock.runFor(16);
        await evidence(page, `combo-${width}-${colorScheme}`, scored);

        await page.clock.fastForward(59474);
        await expect(page.locator(clock)).toHaveText('1 giây');
        await expect(page.locator(replay)).toBeHidden();
        await page.clock.runFor(64); // Native rAF emits the first frame at or after the 60-second deadline.
        await expect(page.locator(clock)).toHaveText('0 giây');
        await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
        await expect(page.locator('#game-summary')).toHaveText('Điểm: 60 · Trái đã chém: 3');
        await expect(page.locator('.game-end-record')).toHaveText('Kỷ lục: 60');
        await expect(page.locator(replay)).toBeFocused();
        await expect(page.locator(tools.restart)).toBeHidden();
        const end = [replay, tools.library, tools.fullscreen, '[data-game-next]'];
        const finished = await snapshot(page, end);
        fold(finished, end);
        await evidence(page, `finished-${width}-${colorScheme}`, finished);
        await raw(page, replay, touch, true);
        await expect(page.locator(board)).toBeFocused();
        await expect(page.locator(clock)).toHaveText('60 giây');
        await expect(page.locator('#score')).toHaveText('0');
        await expect(page.locator('#best-score')).toHaveText('60');
        expect(await page.evaluate(key => localStorage.getItem(key), record)).toBe('60');
        fold(await snapshot(page, inGame), inGame, true);
      } finally { await page.close(); }
    });
  }
}

test('A common wide fallback font still fits 608×336 with the real long combo feedback', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 608, height: 336 }, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce', colorScheme: 'dark' });
  try {
    await open(page);
    await page.addStyleTag({ content: '.fruit-slice-deck { font-family: "DejaVu Sans Mono", monospace; }' });
    await page.evaluate(() => document.fonts.ready);
    await raw(page, start, true);
    await page.clock.runFor(500);
    const before = await snapshot(page, Object.values(tools));
    fold(before, Object.values(tools), true);
    await slash(page, true, await rendered(page));
    await expect(page.locator('#round-status')).toHaveText('Combo 3 trái! +30 điểm thưởng');
    const after = await snapshot(page, Object.values(tools));
    expect(after.metrics['#round-status'].height).toBe(before.metrics['#round-status'].height);
    fold(after, Object.values(tools), true);
    await page.clock.runFor(16);
    await evidence(page, 'combo-608-wide-font', after);
  } finally { await page.close(); }
});

test('Native keyboard moves the cursor harmlessly until Space is held; three real bombs exhaust three lives', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' });
  try {
    await open(page);
    await raw(page, start, false);
    await page.clock.runFor(470);
    const wave = await rendered(page);
    expect(wave).toHaveLength(3);
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
    await expect(page.locator('#score')).toHaveText('0');
    await page.keyboard.down('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.up('Space');
    await expect(page.locator('#score')).toHaveText('10');

    const bombRounds = [];
    for (let remaining = 2; remaining >= 0; remaining--) {
      let bomb = [];
      for (let horizon = 0; horizon < 8000 && !bomb.length; horizon += 100) {
        await page.clock.runFor(100);
        const fruit = await rendered(page);
        bomb = (await rendered(page, true)).filter(b => b.y < 440 &&
          fruit.every(f => Math.hypot(f.x - b.x, f.y - b.y) > 44));
      }
      expect(bomb).toHaveLength(1);
      // Swipe left-to-right across a short segment through the bomb's center only.
      const [target] = bomb;
      await page.mouse.move(target.clientX - 3, target.clientY);
      await page.mouse.down();
      await page.mouse.move(target.clientX + 3, target.clientY);
      await page.mouse.up();
      await expect(page.locator('#lives')).toHaveText(String(remaining));
      expect(await page.locator('#score').textContent()).toBe('10');
      if (remaining) {
        const inGame = Object.values(tools);
        await expect(page.locator('#round-status')).toHaveText('Trúng bom! −1 mạng');
        const state = await snapshot(page, inGame);
        fold(state, inGame, true);
        bombRounds.push({ bomb: bomb[0], timer: state.metrics[clock].text, lives: state.metrics['#lives'].text });
        await evidence(page, `bomb-${remaining}-640`, state);
      }
    }
    await expect(page.locator('#game-status')).toHaveText('Hết mạng!');
    await expect(page.locator(replay)).toBeFocused();
    expect(await page.locator(clock).textContent()).not.toBe('0 giây');
    await evidence(page, 'real-bombs-result-640', { bombRounds, ...await snapshot(page, [replay, tools.library]) });
  } finally { await page.close(); }
});

test('The only result Replay takes owned toolbar focus, while Library preserves the case and filters that opened the game', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' });
  try {
    const view = '/games/?sort=score&cat=Ph%E1%BA%A3n+x%E1%BA%A1&q=ch%E1%BA%B7t';
    await instrument(page);
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.goto(view);
    const actualView = page.url();
    await page.locator(`.game-card[href="${url}"]`).click();
    await expect(page.locator(tools.library)).toHaveAttribute('href', actualView);
    await raw(page, start, false);
    await page.keyboard.press('Tab');
    await expect(page.locator(tools.library)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator(tools.fullscreen)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator(tools.restart)).toBeFocused();
    await page.clock.fastForward(60050);
    await expect(page.locator(replay)).toBeFocused();
    await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-game-next]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator(tools.library)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(actualView);
    await expect(page.locator(`.game-card[href="${url}"]`)).toBeVisible();
  } finally { await page.close(); }
});

test('Automatic deadline does not steal Theme focus or refit a manually scrolled glimpse', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' });
  try {
    await open(page);
    await raw(page, start, false);
    await raw(page, theme, false);
    await expect(page.locator(theme)).toBeFocused();
    await page.evaluate(() => scrollTo(0, 141));
    expect(await page.evaluate(() => scrollY)).toBe(141);
    await page.clock.fastForward(60050);
    await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
    await expect(page.locator(theme)).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(141);
    await page.evaluate(() => scrollTo(0, 0));
    await raw(page, replay, false);
    await expect(page.locator(board)).toBeFocused();
  } finally { await page.close(); }
});

test('Fullscreen keeps the original canvas coordinate system, score, timer and external toolbar focus', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce',
    hasTouch: true, isMobile: true, colorScheme: 'dark' });
  try {
    await open(page);
    await raw(page, start, true);
    await page.clock.runFor(470);
    const before = await snapshot(page, Object.values(tools));
    const normalWave = await rendered(page);
    await raw(page, tools.fullscreen, true);
    await expect(page.locator(tools.fullscreen)).toHaveAttribute('aria-pressed','true');
    expect(await page.evaluate(() => document.fullscreenElement.dataset.gameId)).toBe('chat-trai-cay');
    const fullscreen = await snapshot(page, Object.values(tools));
    fold(fullscreen, Object.values(tools), true);
    expect(fullscreen.metrics[board].width).toBeGreaterThan(before.metrics[board].width);
    const fullWave = await rendered(page);
    expect(fullWave.map(({x,y}) => [x,y])).toEqual(normalWave.map(({x,y}) => [x,y]));
    await slash(page, true, fullWave);
    await expect(page.locator('#score')).toHaveText('60');
    await evidence(page, 'fullscreen-combo-640', await snapshot(page, Object.values(tools)));
    await raw(page, tools.fullscreen, true);
    await expect(page.locator(tools.fullscreen)).toHaveAttribute('aria-pressed','false');
    expect(await page.evaluate(() => document.fullscreenElement)).toBe(null);
    const normal = await snapshot(page, Object.values(tools));
    fold(normal, Object.values(tools), true);
    expect(normal.metrics[board]).toEqual(before.metrics[board]);
    await expect(page.locator('#score')).toHaveText('60');
    await expect(page.locator(clock)).toHaveText('60 giây');
    await expect(page.locator(tools.fullscreen)).toBeFocused();
    await page.clock.fastForward(60000);
    await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
    await expect(page.locator(tools.fullscreen)).toBeFocused();
  } finally { await page.close(); }
});

for (const [width, height, font] of [[320,700,32], [640,300,16]]) {
  test(`Stacked fallback at ${width}×${height}/${font}px keeps a deliberate Start and owned Replay reachable`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width,height }, isMobile: true,
      hasTouch: true, reducedMotion: 'reduce', colorScheme: 'dark' });
    try {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: font } });
      await open(page);
      await expect(page.locator('#game-overlay')).toHaveCSS('position', 'static');
      await page.locator(start).scrollIntoViewIfNeeded();
      await raw(page, start, true);
      await expect(page.locator(board)).toBeFocused();
      const active = await snapshot(page);
      expect(active.scrollWidth).toBe(active.width);
      expect(active.metrics[board].hits[0]).toBe(true);
      await evidence(page, `fallback-active-${width}-font${font}`, active);
      await page.clock.fastForward(60050);
      await expect(page.locator(replay)).toBeFocused();
      const ended = await snapshot(page, [replay]);
      expect(ended.metrics[replay].bottom).toBeLessThanOrEqual(height);
      expect(ended.metrics[replay].top).toBeGreaterThanOrEqual(ended.header);
      expect(ended.metrics[replay].hits).toEqual([true,true,true,true,true]);
      await evidence(page, `fallback-replay-${width}-font${font}`, ended);
      await raw(page, replay, true);
      expect((await snapshot(page)).metrics[board].hits[0]).toBe(true);
      await expect(page.locator(clock)).toHaveText('60 giây');
    } finally { await page.close(); }
  });
}
