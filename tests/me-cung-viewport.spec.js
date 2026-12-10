const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const viewports = [
  [320, 700, 300],
  [390, 844, 365],
  [568, 320, 240],
  [608, 336, 252],
  [640, 360, 270],
  [844, 390, 290],
  [1067, 815, 665],
  [1560, 918, 620],
];
const location = '/games/me-cung.html';
const directionKeys = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const letterKeys = { up: 'w', down: 's', left: 'a', right: 'd' };
const output = (page, id) => page.locator(`#${id}`).evaluate(el => el.value);
const rawSelector = name => `[data-direction="${name}"]`;

async function open(page) {
  // The seeded maze comes from the shipping generator; nothing swaps the game module.
  await page.addInitScript(() => { Math.random = () => 0.5; });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(location);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
}

async function rectangles(page, selectors, targetSelectors = []) {
  return page.evaluate(({ selectors, targetSelectors }) => {
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const result = {
      width: document.documentElement.clientWidth,
      height: window.innerHeight,
      scroll: window.scrollY,
      scrollWidth: document.documentElement.scrollWidth,
      headerBottom: document.fullscreenElement ? 0 : header.bottom,
      elements: {},
    };
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      const box = el.getBoundingClientRect();
      const points = [
        [box.left + box.width / 2, box.top + box.height / 2],
        [box.left + 2, box.top + box.height / 2], [box.right - 2, box.top + box.height / 2],
        [box.left + box.width / 2, box.top + 2], [box.left + box.width / 2, box.bottom - 2],
      ];
      result.elements[selector] = {
        ...box.toJSON(),
        hits: targetSelectors.includes(selector)
          ? points.map(([x, y]) => el.contains(document.elementFromPoint(x, y)))
          : [],
      };
    }
    return result;
  }, { selectors, targetSelectors });
}

async function activate(page, selector, touch, point = 'center') {
  const { x, y, hit } = await page.locator(selector).evaluate((el, point) => {
    const r = el.getBoundingClientRect();
    const x = point === 'edge' ? r.right - 2 : r.x + r.width / 2;
    const y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
  }, point);
  expect(hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

function expectContained(snapshot) {
  expect(snapshot.scroll).toBe(0);
  expect(snapshot.scrollWidth).toBe(snapshot.width);
  for (const [selector, item] of Object.entries(snapshot.elements)) {
    expect(item.top, selector).toBeGreaterThanOrEqual(snapshot.headerBottom);
    expect(item.bottom, selector).toBeLessThanOrEqual(snapshot.height + 0.05);
    expect(item.left, selector).toBeGreaterThanOrEqual(0);
    expect(item.right, selector).toBeLessThanOrEqual(snapshot.width);
    if (item.hits.length) {
      expect(item.width, selector).toBeGreaterThanOrEqual(44);
      expect(item.height, selector).toBeGreaterThanOrEqual(44);
      expect(item.hits, selector).toEqual([true, true, true, true, true]);
    }
  }
}

function expectEqualTools(snapshot) {
  const library = snapshot.elements['.game-toolbar-library'];
  const fullscreen = snapshot.elements['.game-fullscreen'];
  for (const dimension of ['top', 'bottom', 'width', 'height']) {
    expect(library[dimension],dimension).toBeCloseTo(fullscreen[dimension],1);
  }
}

const stats = ['#elapsed', '#steps', '#best-time'];
const utilities = ['#new-maze', '.game-toolbar-library', '.game-fullscreen'];
const difficulties = [11, 17, 25].map(size => `[data-size="${size}"]`);
const pad = Object.keys(directionKeys).map(rawSelector);
const visible = ['#board', '#game-title', '.me-cung-hud', '.me-cung-difficulty', '.game-guide', ...stats];

async function evidence(page, label, data) {
  const directory = process.env.TOBI_MAZE_EVIDENCE;
  if (!directory) return;
  await fs.mkdir(directory, { recursive: true });
  if (data) await fs.writeFile(path.join(directory, `${label}.json`), JSON.stringify(data, null, 2));
  await page.screenshot({ path: path.join(directory, `${label}.png`) });
}

for (const colorScheme of ['light', 'dark']) {
  for (const [width, height, minBoard] of viewports) {
    test(`Mê cung fits Start, HUD, full board and real controls at ${width}×${height} ${colorScheme}`, async ({ browser }) => {
      const touch = width < 1000;
      const page = await browser.newPage({
        viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme, reducedMotion: 'reduce',
      });
      try {
        await open(page);
        expect(await page.locator('html').getAttribute('data-theme')).toBe(colorScheme);
        const category = width >= 568 ? ['.game-meta .game-category-link'] : [];
        const readyTargets = ['#start', ...utilities, ...difficulties, ...category];
        const ready = await rectangles(page, [...visible, ...readyTargets], readyTargets);
        expectContained(ready);
        expectEqualTools(ready);
        if (width >= 568 && height <= 352) {
          const lines = await page.locator('#new-maze').evaluate(button => {
            const range = document.createRange();
            range.selectNodeContents(button);
            return range.getClientRects().length;
          });
          expect(lines).toBeLessThanOrEqual(2);
        }
        const board = ready.elements['#board'];
        expect(board.width).toBeGreaterThanOrEqual(minBoard);
        expect(board.height).toBeCloseTo(board.width, 1);
        expect(board.left + board.width / 2).toBeCloseTo(width / 2, 1);
        await expect(page.locator(rawSelector('down'))).toBeDisabled();
        await expect(page.getByRole('heading',{name:'Cách chơi',exact:true})).toHaveCount(1);
        await expect(page.locator('.game-guide-link')).toBeHidden();
        await expect(page.locator('.game-breadcrumb .game-category-link')).toHaveAttribute('href', /\?cat=.+#game-library-title$/);
        await evidence(page, `ready-${width}-${colorScheme}`, ready);

        await activate(page, '#start', touch);
        await expect(page.locator('section.game')).toBeFocused();
        await expect(page.locator(rawSelector('down'))).toBeEnabled();
        const liveTargets = [...utilities, ...difficulties, ...pad, ...category];
        const active = await rectangles(page, [...visible, ...liveTargets], liveTargets);
        expectContained(active);
        expectEqualTools(active);
        expect(active.elements['#board']).toEqual(board);
        // The spatial pad follows its visible and DOM order, not a legend offset.
        const { x: upX, y: upY } = active.elements[rawSelector('up')];
        const { x: downX, y: downY } = active.elements[rawSelector('down')];
        expect(upX).toBe(downX);
        expect(downY).toBeGreaterThan(upY);
        expect(active.elements[rawSelector('left')].x).toBeLessThan(downX);
        expect(active.elements[rawSelector('right')].x).toBeGreaterThan(downX);

        const before = await page.locator('#board').evaluate(canvas => canvas.toDataURL());
        await activate(page, rawSelector('up'), touch, 'edge');
        await page.clock.runFor(500);
        expect(await output(page, 'steps')).toBe('0');
        expect(await output(page, 'elapsed')).toBe('0:00,0');
        expect(await page.locator('#board').evaluate(canvas => canvas.toDataURL())).toBe(before);
        await activate(page, rawSelector('down'), touch, 'edge');
        expect(await output(page, 'steps')).toBe('1');
        expect(await page.locator('#board').evaluate(canvas => canvas.toDataURL())).not.toBe(before);
        await page.clock.runFor(500);
        expect(await output(page, 'elapsed')).toBe('0:00,5');
        const moved = await rectangles(page, [...visible, ...liveTargets], liveTargets);
        expectContained(moved);
        expect(moved.elements['#board']).toEqual(board);
        await evidence(page, `moved-${width}-${colorScheme}`, moved);
      } finally {
        await page.close();
      }
    });
  }
}

// Discover a route from the actually rendered walls rather than replacing the
// generator or invoking controller functions. Sample the interior of each shared edge.
async function routeThroughCanvas(page, size) {
  return page.locator('#board').evaluate((canvas, size) => {
    const width = canvas.width;
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, width).data;
    const margin = 12 * width / 512;
    const cell = (width - 2 * margin) / size;
    const hasWall = (x, y) => pixels[(Math.floor(y) * width + Math.floor(x)) * 4] > 100;
    const ways = [
      ['up', 0, -1], ['right', 1, 0], ['down', 0, 1], ['left', -1, 0],
    ];
    const queue = [[0, 0, []]];
    const seen = new Set([0]);
    while (queue.length) {
      const [x, y, path] = queue.shift();
      if (x === size - 1 && y === size - 1) return path;
      for (const [key, dx, dy] of ways) {
        const nx = x + dx;
        const ny = y + dy;
        const index = ny * size + nx;
        if (nx < 0 || nx >= size || ny < 0 || ny >= size || seen.has(index)) continue;
        if (hasWall(margin + (x + 0.5 + dx / 2) * cell, margin + (y + 0.5 + dy / 2) * cell)) continue;
        seen.add(index);
        queue.push([nx, ny, [...path, key]]);
      }
    }
    return null;
  }, size);
}

async function swipeDown(page) {
  const frame = await page.locator('#board').boundingBox();
  const x = frame.x + frame.width / 2;
  const y = frame.y + frame.height / 3;
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + 60 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

for (const [size, width, height, colorScheme] of [
  [11,640,360,'light'], [17,640,360,'dark'], [25,640,360,'light'], [25,568,320,'dark'],
]) {
  test(`Mê cung completes a real ${size}×${size} route, reveals replay and isolates records at ${width}×${height}`, async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', colorScheme,
    });
    try {
      await page.addInitScript(() => {
        localStorage.setItem('tobirift-me-cung-11-best', '80300');
        localStorage.setItem('tobirift-me-cung-17-best', '80400');
        localStorage.setItem('tobirift-me-cung-25-best', '80500');
      });
      await open(page);
      await activate(page, size === 11 ? '#start' : `[data-size="${size}"]`, true);
      await expect(page.locator(`[data-size="${size}"]`)).toHaveAttribute('aria-pressed', 'true');
      expect(await output(page, 'best-time')).toBe({ 11: '1:20,3', 17: '1:20,4', 25: '1:20,5' }[size]);
      const playable = await rectangles(page, ['#board', '.game-fullscreen'], ['.game-fullscreen']);
      const route = await routeThroughCanvas(page, size);
      expect(route).not.toBeNull();
      expect(route.length).toBeGreaterThanOrEqual(2 * (size - 1));
      expect(route[0]).toBe('down');
      await swipeDown(page);
      expect(await output(page, 'steps')).toBe('1');
      expect(await page.locator('section.game').evaluate(root => root === document.activeElement)).toBe(true);
      for (const [index, dir] of route.slice(1).entries()) {
        await page.clock.runFor(100);
        await page.keyboard.press(index % 2 === 0 ? letterKeys[dir] : directionKeys[dir]);
      }

      await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-end', '');
      await expect(page.locator('#start')).toBeFocused();
      await expect(page.locator('#game-result')).toContainText(`${route.length} bước`);
      expect(await output(page, 'steps')).toBe(String(route.length));
      const elapsed = await output(page, 'elapsed');
      expect(await output(page, 'best-time')).toBe(elapsed);
      const storage = await page.evaluate(() => [11, 17, 25].map(size => Number(localStorage.getItem(`tobirift-me-cung-${size}-best`))));
      const expected = [80300, 80400, 80500];
      expected[[11, 17, 25].indexOf(size)] = (route.length - 1) * 100;
      expect(storage).toEqual(expected);
      await page.clock.runFor(1000);
      expect(await output(page, 'elapsed')).toBe(elapsed);

      const deck = page.locator('.me-cung-deck');
      await expect(deck.getByRole('button', { name: /Mê cung mới/ })).toHaveCount(1);
      await expect(deck.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
      await expect(page.locator('#new-maze')).toBeHidden();
      await expect(page.locator('.game-toolbar-library')).toHaveAttribute('href', '/games/');
      const resultTargets = ['#start', '.game-end-links [data-game-next]', '.game-toolbar-library', '.game-fullscreen'];
      const won = await rectangles(page, [...visible, '#game-status', '#game-result', ...resultTargets], resultTargets);
      expectContained(won);
      expectEqualTools(won);
      await expect(page.locator('.game-end-record')).toBeHidden();
      expect(won.elements['#board']).toEqual(playable.elements['#board']);
      expect(won.elements['.game-fullscreen']).toEqual(playable.elements['.game-fullscreen']);
      await expect(page.locator(rawSelector('down'))).toBeDisabled();
      await expect(page.locator('[data-game-next]')).toHaveAttribute('href', /^\/games\/[^/]+\.html$/);
      await evidence(page, `won-${size}-${width}`, { ...won, steps: route.length, storage });

      await activate(page, '#start', true, 'edge');
      await expect(page.locator('#new-maze')).toBeVisible();
      await expect(page.locator('.game-toolbar-library')).toBeVisible();
      expect(await output(page, 'steps')).toBe('0');
      expect(await output(page, 'elapsed')).toBe('0:00,0');
      expect(await output(page, 'best-time')).toBe(elapsed);
      await expect(page.locator(`[data-size="${size}"]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator(rawSelector('down'))).toBeEnabled();
      await expect(page.locator('section.game')).toBeFocused();
      await activate(page, rawSelector('down'), true);
      expect(await output(page, 'steps')).toBe('1');
      await evidence(page, `replay-${size}-${width}`, await rectangles(page, ['#board','.game-guide']));
      await activate(page, '#new-maze', true);
      expect(await output(page, 'steps')).toBe('0');
      expect(await output(page, 'best-time')).toBe(elapsed);
      expect((await rectangles(page, ['#board'])).elements['#board']).toEqual(playable.elements['#board']);
    } finally {
      await page.close();
    }
  });
}

test('Mê cung result keeps the exact catalog filters when returning through its only library link', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
  });
  const catalog = '/games/?sort=score&cat=Tr%C3%AD+tu%E1%BB%87&q=me';
  try {
    await page.addInitScript(() => { Math.random = () => 0.5; });
    await page.goto(catalog);
    await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
    await expect(page).toHaveURL(url => url.searchParams.get('page') === '1');
    // The catalog has canonicalized its URL (including the page) before navigation.
    const canonicalCatalog = page.url();
    await page.locator('.game-list a[href="/games/me-cung.html"]').tap();
    await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-opening', '');
    await page.evaluate(() => document.fonts.ready);
    const referrer = await page.evaluate(() => document.referrer);
    expect(referrer).toBe(canonicalCatalog);

    await activate(page, '#start', true);
    const route = await routeThroughCanvas(page, 11);
    expect(route).not.toBeNull();
    for (const dir of route) await page.keyboard.press(directionKeys[dir]);
    await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-end', '');
    await expect(page.locator('#start')).toBeFocused();
    const back = page.locator('.me-cung-deck').getByRole('link', { name: 'Về thư viện', exact: true });
    await expect(back).toHaveCount(1);
    await expect(back).toHaveAttribute('href', referrer);
    await evidence(page, 'catalog-return-result-640', { referrer, href: await back.getAttribute('href') });
    await activate(page, '.game-toolbar-library', true, 'edge');

    await expect(page).toHaveURL(referrer);
    await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
    await expect(page.locator('#game-search')).toHaveValue('me');
    await expect(page.locator('#game-sort')).toHaveValue('score');
    await expect(page.getByRole('button', { name: /^Trí tuệ \(/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.game-list a[href="/games/me-cung.html"]')).toBeVisible();
  } finally {
    await page.close();
  }
});

test('Mê cung native fullscreen keeps state, ignores external keys and preserves the real tab route', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' });
  try {
    await open(page);
    await activate(page, '#start', false);
    await page.keyboard.press('s');
    await page.clock.runFor(400);
    const canvas = page.locator('#board');
    const position = await canvas.evaluate(el => el.toDataURL());
    // Header remains outside the keyboard scope, including ordinary native ArrowDown.
    await activate(page, '.theme-toggle', false);
    await expect(page.locator('.theme-toggle')).toBeFocused();
    await page.keyboard.press('s');
    expect(await output(page, 'steps')).toBe('1');
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-size="11"]')).toBeFocused();

    await activate(page, '.game-fullscreen', false);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.fullscreenElement?.matches('.me-cung-game'))).toBe(true);
    expect(await canvas.evaluate(el => el.toDataURL())).toBe(position);
    expect(await output(page, 'elapsed')).toBe('0:00,4');
    expect(await output(page, 'steps')).toBe('1');
    const native = await rectangles(page, [...visible, ...utilities, ...pad], [...utilities, ...pad]);
    expectContained(native);
    await evidence(page, 'native-fullscreen-640', native);
    await page.clock.runFor(400);
    expect(await output(page, 'elapsed')).toBe('0:00,8');
    await activate(page, '.game-fullscreen', false);
    await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
    expect(await canvas.evaluate(el => el.toDataURL())).toBe(position);
    await activate(page, rawSelector('up'), false);
    expect(await output(page, 'steps')).toBe('2');
    expectContained(await rectangles(page, [...visible, ...pad], pad));
  } finally {
    await page.close();
  }
});

test('Mê cung keeps full first-fold guidance with wider browser font metrics', async ({ page }) => {
  for (const [width, height] of [[320, 700], [568, 320], [640, 360]]) {
    await page.setViewportSize({ width, height });
    await page.goto(location);
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: '.me-cung-game .game-guide { font-family: system-ui, sans-serif; letter-spacing: .04em; }' });
    const guide = page.locator('.me-cung-game .game-guide');
    await expect(guide).toContainText('Đến cổng vàng.');
    await expect(guide).toContainText('Mũi tên · WASD');
    expectContained(await rectangles(page, ['#board', '.game-guide', '.game-guide .game-hint', '#start'], ['#start']));
  }
});

test('Mê cung reflows at a 200% default font and remains naturally reachable on an ultra-short screen', async ({ browser }) => {
  for (const [width, height, largeFont] of [[320, 700, true], [640, 300, false]]) {
    const page = await browser.newPage({
      viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    try {
      if (largeFont) {
        const session = await page.context().newCDPSession(page);
        await session.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
      }
      await open(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (largeFont) expect(await page.locator('html').evaluate(el => getComputedStyle(el).fontSize)).toBe('32px');
      expect(await page.locator('#game-overlay').evaluate(el => getComputedStyle(el).position)).toBe('static');
      const starts = page.locator('#start');
      await starts.evaluate(el => el.scrollIntoView({ block: 'center' }));
      await activate(page, '#start', true);
      const down = page.locator(rawSelector('down'));
      await down.evaluate(el => el.scrollIntoView({ block: 'center' }));
      const box = await down.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await activate(page, rawSelector('down'), true);
      expect(await output(page, 'steps')).toBe('1');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await evidence(page, `fallback-${width}-${height}`, await rectangles(page, ['#board', '.direction-pad']));
    } finally {
      await page.close();
    }
  }
});

for (const [size, width, height, colorScheme, motion] of [
  [11, 640, 360, 'dark', 'no-preference'],
  [25, 568, 320, 'light', 'no-preference'],
  [25, 568, 320, 'dark', 'reduce'],
  [25, 640, 360, 'dark', 'no-preference'],
  [25, 640, 360, 'light', 'reduce'],
]) {
  test(`Mê cung ${size}: the lantern stays inside the real cell on blocked and legal input (${width} ${colorScheme} ${motion})`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: motion, deviceScaleFactor: 2 });
    try {
      await open(page);
      await expect(page.locator('main')).toHaveCSS('transform','none');
      await activate(page,size === 11 ? '#start' : `[data-size="${size}"]`,false);
      const readPaint = (wanted) => page.locator('#board').evaluate((canvas,{size,wanted}) => {
        const physicalScale = canvas.width / 512;
        const margin = 12 * physicalScale;
        const cell = (canvas.width - 2 * margin) / size;
        const span = Math.ceil(margin + 3 * cell);
        const {data} = canvas.getContext('2d').getImageData(0,0,span,span);
        const rows = new Set(), columns = new Set();
        let pixels = 0;
        for(let i=0;i<data.length;i+=4) {
          if(data[i]!==wanted[0] || data[i+1]!==wanted[1] || data[i+2]!==wanted[2]) continue;
          const x = (i/4) % span;
          const y = Math.floor(i/4/span);
          columns.add(Math.floor((x-margin)/cell));
          rows.add(Math.floor((y-margin)/cell));
          pixels++;
        }
        return {rows:[...rows],columns:[...columns],pixels};
      }, {size,wanted});
      const normal = size === 25 ? [255,162,206] : [238,142,128];
      const hit = size === 25 ? [255,193,220] : [251,181,151];
      const label = `${size}-${width}-${colorScheme}-${motion}`;
      const readCompact = () => page.locator('#board').evaluate(board => {
        // Downsample the actual game surface to one pixel per CSS pixel to
        // catch glints that are obvious at the 1024px backing resolution only.
        const surface = document.createElement('canvas');
        surface.width = surface.height = Math.round(board.getBoundingClientRect().width);
        const ctx = surface.getContext('2d');
        ctx.drawImage(board, 0, 0, surface.width, surface.height);
        const { data } = ctx.getImageData(0, 0, surface.width, surface.height);
        const margin = 12 / 512 * surface.width;
        const cell = (surface.width - 2 * margin) / 25;
        const occurrences = { marker: [], gate: [] };
        const luminance = channels => channels.reduce((sum, n, i) => {
          const v = n / 255;
          return sum + [.2126, .7152, .0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
        }, 0);
        const neighborCenter = Math.floor(margin + 1.5 * cell);
        const corridor = (neighborCenter * surface.width + neighborCenter) * 4;
        const corridorLight = luminance(Array.from(data.slice(corridor, corridor + 3)));
        let strongest = 0;
        for (let i = 0; i < data.length; i += 4) {
          const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
          const x = (i / 4) % surface.width;
          const y = Math.floor(i / 4 / surface.width);
          if (r > 170 && b > g + 23 && r > b + 22) {
            occurrences.marker.push([x, y]);
            strongest = Math.max(strongest, (luminance([r,g,b]) + .05) / (corridorLight + .05));
          }
          if (r > 165 && g > 110 && g > b + 35) occurrences.gate.push([x, y]);
        }
        const bounds = points => {
          if (!points.length) return null;
          const xs = points.map(([x]) => x);
          const ys = points.map(([,y]) => y);
          return {
            pixels: points.length,
            width: Math.max(...xs) - Math.min(...xs) + 1,
            height: Math.max(...ys) - Math.min(...ys) + 1,
            cells: Array.from(new Set(points.map(([x,y]) => `${Math.floor((x - margin) / cell)},${Math.floor((y - margin) / cell)}`))),
          };
        };
        return { marker: bounds(occurrences.marker), gate: bounds(occurrences.gate), strongest };
      });
      expect(await readPaint(normal)).toMatchObject({rows:[0],columns:[0]});
      await page.keyboard.down('ArrowUp');
      await page.keyboard.down('ArrowUp');
      await page.keyboard.up('ArrowUp');
      await page.clock.runFor(56);
      const blocked = await readPaint(hit);
      expect(blocked.pixels).toBeGreaterThan(6);
      expect(blocked).toMatchObject({rows:[0],columns:[0]});
      expect(await output(page,'steps')).toBe('0');
      expect(await output(page,'elapsed')).toBe('0:00,0');
      await evidence(page,`bump-${label}`,blocked);
      await page.clock.runFor(150);
      expect(await readPaint(hit)).toMatchObject({rows:[],columns:[]});
      expect(await readPaint(normal)).toMatchObject({rows:[0],columns:[0]});

      await page.keyboard.press('ArrowDown');
      await page.clock.runFor(50);
      const moved = await readPaint(normal);
      expect(moved.pixels).toBeGreaterThan(6);
      expect(moved).toMatchObject({rows:[1],columns:[0]});
      expect(await output(page,'steps')).toBe('1');
      if (size === 25) {
        const rendered = await readCompact();
        expect(rendered.marker).toMatchObject({ cells: ['0,1'] });
        expect(rendered.marker.width).toBeGreaterThanOrEqual(5);
        expect(rendered.marker.height).toBeGreaterThanOrEqual(5);
        expect(rendered.marker.pixels).toBeGreaterThanOrEqual(14);
        expect(rendered.gate).toMatchObject({ cells: ['24,24'] });
        expect(rendered.gate.pixels).toBeGreaterThanOrEqual(8);
        expect(rendered.strongest).toBeGreaterThanOrEqual(4.5);
        await evidence(page, `walker-${label}`, rendered);
      } else await evidence(page,`walker-${label}`,moved);
      await page.clock.runFor(50);
      expect(await output(page,'elapsed')).toBe('0:00,1');
    } finally {
      await page.close();
    }
  });
}
