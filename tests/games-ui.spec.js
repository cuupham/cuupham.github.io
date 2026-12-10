const importSource = require('./import-source.js');
const { test, expect } = require('@playwright/test');

test('library search finds Snake by its Vietnamese title or URL name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/');

  const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
  const cards = page.locator('.game-card:visible');
  const { COLLECTIONS } = await importSource('../src/features/catalog/collections.js');
  await expect(cards).toHaveCount(Math.min(COLLECTIONS.games.source.length, COLLECTIONS.games.pageSize));
  for (const query of ['Rắn', 'snake']) {
    await search.fill(query);
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('Rắn săn mồi');
  }
});

test('library category filter narrows the visible cards', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/');

  const cards = page.locator('.game-card:visible');
  const { COLLECTIONS } = await importSource('../src/features/catalog/collections.js');
  await expect(cards).toHaveCount(Math.min(COLLECTIONS.games.source.length, COLLECTIONS.games.pageSize));
  const filter = page.getByRole('button', { name: /^Trí tuệ \(\d+\)$/ });
  const count = Number((await filter.innerText()).match(/\d+/)[0]);
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(COLLECTIONS.games.source.length);
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(Math.min(count, COLLECTIONS.games.pageSize));
});

test('library loads at most four stylesheets', async ({ page }) => {
  const requests = [];
  page.on('request', request => {
    if (request.resourceType() === 'stylesheet') requests.push(request.url());
  });
  await page.goto('/games/');

  const links = await page.locator('link[rel="stylesheet"]').count();
  expect(links).toBeLessThanOrEqual(4);
  expect(requests).toHaveLength(links);
});

test('Batch 3 opening controls meet the mobile CTA size', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [game, selector] of [
    ['snake', '#start'],
    ['tetris', '#overlay-action'],
    ['2048', '#overlay-action'],
    ['do-min', '#start'],
    ['co-caro', '#new-game'],
  ]) {
    await page.goto(`/games/${game}.html`);
    const start = page.locator(selector);
    await expect(start).toBeVisible();
    const { width, height } = await start.boundingBox();
    // Chromium's geometry API can report 51.99997 for a CSS 52px target.
    expect(width + .001, game).toBeGreaterThanOrEqual(160);
    expect(height + .001, game).toBeGreaterThanOrEqual(52);
  }
});

test('Batch 3 Snake end overlay shows replay, another game and the library', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/snake.html');
  const overlay = page.locator('#game-overlay');
  await overlay.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(overlay.getByRole('button', { name: 'Chơi lại', exact: true })).toBeVisible({ timeout: 12_000 });
  const next = overlay.getByRole('link', { name: 'Trò chơi khác' });
  await expect(next).toBeVisible();
  await expect(next).not.toHaveAttribute('href', '/games/snake.html');
  await expect(overlay.getByRole('link', { name: 'Về thư viện' })).toHaveAttribute('href', '/games/');
});

test('Batch 3 related rows show six to eight other games across categories', async ({ page }) => {
  for (const game of ['snake', '2048', 'dua-thuyen', 'lac-xi-ngau', 'memory', 'truot-so', 'co-caro']) {
    await page.goto(`/games/${game}.html`);
    const cards = page.locator('.game-related .game-card');
    const count = await cards.count();
    expect(count, game).toBeGreaterThanOrEqual(6);
    expect(count, game).toBeLessThanOrEqual(8);
    await expect(page.locator(`.game-related a[href="/games/${game}.html"]`)).toHaveCount(0);
  }
});

test('Batch 7 opening controls meet the desktop CTA size', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [game, selector] of [
    ['snake', '#start'],
    ['tetris', '#overlay-action'],
    ['2048', '#overlay-action'],
    ['do-min', '#start'],
    ['co-caro', '#new-game'],
  ]) {
    await page.goto(`/games/${game}.html`);
    const start = page.locator(selector);
    await expect(start).toBeVisible();
    const { width, height } = await start.boundingBox();
    expect(width, game).toBeGreaterThanOrEqual(180);
    expect(height, game).toBeGreaterThanOrEqual(60);
  }
});

async function expectEndActions(overlay, game) {
  await expect(overlay.getByRole('button', { name: 'Chơi lại', exact: true })).toBeVisible({ timeout: 2_000 });
  const next = overlay.getByRole('link', { name: 'Trò chơi khác', exact: true });
  await expect(next).toBeVisible();
  await expect(next).toHaveAttribute('href', /^\/games\/[\w-]+\.html$/);
  await expect(next).not.toHaveAttribute('href', `/games/${game}.html`);
  const library = overlay.getByRole('link', { name: 'Về thư viện', exact: true });
  await expect(library).toBeVisible();
  await expect(library).toHaveAttribute('href', '/games/');
}

test('Batch 7 Tetris end overlay shows all three result actions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => { Math.random = () => 0.5; });
  // Freeze gravity so the fixed bag tops out using only the spacebar.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto('/games/tetris.html');
  const overlay = page.locator('#game-overlay');
  await overlay.getByRole('button', { name: 'Bắt đầu', exact: true }).press('Enter');
  for (let drop = 0; drop < 10; drop += 1) {
    await page.keyboard.press('Space');
  }
  await expectEndActions(overlay, 'tetris');
});

test('Batch 7 2048 end overlay shows all three result actions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    let seed = 131;
    Math.random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  });
  await page.goto('/games/2048.html');
  const overlay = page.locator('#game-overlay');
  await overlay.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  // This seed fills the board with no legal moves within 12 four-direction cycles.
  for (let cycle = 0; cycle < 12; cycle += 1) {
    for (const key of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp']) {
      await page.keyboard.press(key);
    }
  }
  await expectEndActions(overlay, '2048');
});

test('Batch 7 Đoán Số end overlay shows all three result actions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => { Math.random = () => 0.5; });
  await page.goto('/games/doan-so.html');
  const overlay = page.locator('#game-overlay');
  await overlay.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await page.getByLabel('Số bạn đoán').fill('51');
  await page.getByRole('button', { name: 'Đoán', exact: true }).click();
  await expectEndActions(overlay, 'doan-so');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tobirift:doan-so:best'))))
    .toEqual({ wins: 1, bestScore: 70, fewestGuesses: 1 });
});

test('Sliding Puzzle reads existing timed records and falls back for invalid ones', async ({ page }) => {
  await page.goto('/games/truot-so.html');
  const bestMoves = page.locator('#best-score');
  const bestTime = page.locator('#best-time');
  await page.evaluate(() => localStorage.setItem('tobirift-truot-so-best', '{"moves":17,"elapsed":12300}'));
  await page.reload();
  await expect(bestMoves).toHaveText('17');
  await expect(bestTime).toHaveText('00:12,3');

  await page.evaluate(() => localStorage.setItem('tobirift-truot-so-best', '{"moves":0,"elapsed":-1}'));
  await page.reload();
  await expect(bestMoves).toHaveText('—');
  await expect(bestTime).toHaveText('—');
});

async function expectTargetSizes(targets, minimum, dimensions = ['width', 'height']) {
  await expect(targets.first()).toBeVisible();
  const sizes = await targets.evaluateAll(elements => elements.map(element => {
    const { width, height } = element.getBoundingClientRect();
    return { width, height };
  }));
  expect(sizes.length).toBeGreaterThan(0);
  // Round away sub-pixel noise at the 390px viewport while keeping the 44px floor.
  for (const dimension of dimensions) {
    const smallest = Math.min(...sizes.map(size => Number(size[dimension].toFixed(2))));
    expect(smallest, `smallest target ${dimension}`).toBeGreaterThanOrEqual(minimum);
  }
}

test('Batch 7 Co Caro cells are at least 44px on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/co-caro.html');
  await expectTargetSizes(page.locator('.co-caro-cell'), 44);
});

test('Batch 7 Dò Mìn keeps full-size dense cells and a compact Easy field on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/do-min.html');
  for (const [level, count] of [['de', 81], ['vua', 256], ['kho', 480]]) {
    const difficulty = page.locator(`button[data-level="${level}"]`);
    await difficulty.click();
    await expect(difficulty).toHaveAttribute('aria-pressed', 'true');
    const cells = page.locator('.mine-cell');
    await expect(cells).toHaveCount(count);
    await expectTargetSizes(cells, level === 'de' ? 24 : 44);
  }
});

test('Batch 7 Sudoku keypad and board meet their mobile size floors', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/sudoku.html');
  await expectTargetSizes(page.locator('#number-pad button'), 44, ['height']);
  // Board cells are 44px at 390px: below 435px the play area goes
  // full-bleed and the 400px board scrolls the remaining width, so cells
  // stay 44px down to 320px (L1-P2-13).
  await expectTargetSizes(page.locator('.sudoku-cell'), 44);
});

test('Batch 7 Đoán Chữ letter keys are at least 44px on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/doan-chu.html');
  const letters = page.locator('#keyboard button:not([data-key="Enter"], [data-key="Backspace"])');
  await expect(letters).toHaveCount(26);
  await expectTargetSizes(letters, 44);
});

test('Batch 7 Tìm Điểm Khác smallest hit spot meets the 44px mobile floor', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Include the smallest spot, the flower at (408, 298), in the opening scene.
  await page.addInitScript(() => { Math.random = () => 0.5; });
  await page.goto('/games/tim-diem-khac.html');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  const picture = page.locator('#changed-picture');
  await picture.scrollIntoViewIfNeeded();
  const hitDiameter = await picture.evaluate(canvas => {
    const bounds = canvas.getBoundingClientRect();
    const scale = bounds.width / canvas.width;
    const context = canvas.getContext('2d');
    const arc = context.arc;
    let diameter = 0;
    // The game draws the hit radius as an outline once the spot is found.
    context.arc = function (x, y, radius, ...angles) {
      if (x === 408 && y === 298) diameter = 2 * radius * scale;
      return arc.call(this, x, y, radius, ...angles);
    };
    try {
      canvas.dispatchEvent(new MouseEvent('click', {
        bubbles: true,
        clientX: bounds.left + 408 * scale,
        clientY: bounds.top + 298 * bounds.height / canvas.height,
      }));
    } finally {
      context.arc = arc;
    }
    return diameter;
  });
  await expect(page.locator('#found-count')).toHaveText('1/5');
  // Exception fix measured 44.22px for the 29-unit radius on the 366px canvas
  // (page-scoped --gutter .75rem in tim-diem-khac.css).
  expect(hitDiameter).toBeGreaterThanOrEqual(44);
});

test('Batch 7 game and library headers hide the nav strip at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/games/', '/games/snake.html']) {
    await page.goto(path);
    const header = page.locator('.site-header');
    await expect(header.locator('.wordmark img')).toBeVisible();
    await expect(header.locator('.theme-toggle')).toBeVisible();
    const nav = header.locator('.site-nav');
    await expect(nav).toHaveCSS('display', 'none');
    await expect(nav.locator('a:visible')).toHaveCount(0);
  }
});

test.describe('coarse pointer', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('Batch 7 game hints stay visible on touch devices', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const game of ['snake', 'tetris', '2048']) {
      await page.goto(`/games/${game}.html`);
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), game).toBe(true);
      await expect(page.locator('.game-hint')).toBeVisible();
    }
  });
});

test('Memory restart clears the pending mismatch and cannot match one card to itself', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto('/games/memory.html');
  await page.locator('#overlay-action').press('Enter');
  const cards = page.locator('.memory-card');
  const symbols = await cards.locator('.memory-card-front').evaluateAll(faces => faces.map(face => face.className));
  const different = symbols.findIndex(symbol => symbol !== symbols[0]);

  await cards.first().press('Enter');
  await cards.nth(different).press('Enter');
  await page.locator('#restart').press('Enter');
  await cards.first().press('Enter');
  await page.clock.runFor(701);
  await cards.first().press('Enter');

  await expect(page.locator('.memory-card.is-matched')).toHaveCount(0);
  await expect(page.locator('.memory-card.is-flipped')).toHaveCount(1);
  await expect(page.locator('#moves')).toHaveText('0');
});

for (const writeFails of [false, true]) {
  test(`Memory measures wall time and reports the record write result (write fails: ${writeFails})`, async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1_000);
    await page.addInitScript(fail => {
      if (!fail) return;
      localStorage.setItem('tobirift-memory-best', JSON.stringify({ moves: 10, seconds: 30 }));
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'tobirift-memory-best') throw new DOMException('Storage full', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };
    }, writeFails);
    await page.goto('/games/memory.html');
    await page.locator('#overlay-action').press('Enter');
    const cards = page.locator('.memory-card');
    const symbols = await cards.locator('.memory-card-front').evaluateAll(faces => faces.map(face => face.className));
    await cards.first().press('Enter');

    // Fast-forward fires a repeating timer at most once, as when a tab wakes up.
    await page.clock.fastForward(12_000);
    await expect(page.locator('#time')).toHaveText('0:12');
    for (const symbol of new Set(symbols)) {
      for (const [index, face] of symbols.entries()) {
        if (face === symbol && index !== 0) await cards.nth(index).press('Enter');
      }
    }

    await expect(page.locator('#overlay-sub')).toContainText('0:12');
    const best = await page.evaluate(() => JSON.parse(localStorage.getItem('tobirift-memory-best')));
    if (writeFails) {
      await expect(page.locator('#overlay-sub')).not.toContainText('Kỷ lục mới!');
      await expect(page.locator('#best')).toContainText('0:30');
      expect(best).toEqual({ moves: 10, seconds: 30 });
    } else {
      await expect(page.locator('#overlay-sub')).toContainText('Kỷ lục mới!');
      await expect(page.locator('#best')).toContainText('0:12');
      expect(best).toEqual({ moves: 8, seconds: 12 });
    }
  });
}

test('2048 freezes the winning board until the player continues', async ({ page }) => {
  await page.route(/\/src\/features\/game-2048\/game-2048\.js$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export * from './game-2048.js?fixture=real';
      import { emptyBoard, createTile } from './game-2048.js?fixture=real';
      export function newGame() {
        const board = emptyBoard();
        board[0] = [1024, 1024, null, null].map(value => value && createTile(value));
        return board;
      }
    `,
  }));
  await page.goto('/games/2048.html');
  await page.locator('#overlay-action').click();
  await page.keyboard.press('ArrowLeft');
  const continueButton = page.getByRole('button', { name: 'Chơi tiếp', exact: true });
  await expect(continueButton).toBeVisible();
  const board = page.locator('#tiles-2048');
  const snapshot = await board.innerHTML();

  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) await page.keyboard.press(key);
  expect(await board.innerHTML()).toBe(snapshot);
  await expect(page.locator('#score')).toHaveText('2048');
  await expect(continueButton).toBeVisible();

  await continueButton.click();
  await page.keyboard.press('ArrowDown');
  expect(await board.innerHTML()).not.toBe(snapshot);
  await expect(continueButton).toBeHidden();
});

for (const storedBest of ['10', 'Infinity']) {
  test(`Snake checks the current stored best at the end of a round (${storedBest})`, async ({ page, context }) => {
    await page.addInitScript(() => { Math.random = () => 208.5 / 397; });
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1_000);
    await page.goto('/games/snake.html');
    const otherTab = await context.newPage();
    await otherTab.goto('/games/');
    await otherTab.evaluate(best => localStorage.setItem('tobirift-snake-best', best), storedBest);
    await otherTab.close();

    await page.locator('#start').press('Enter');
    await page.clock.runFor(6_100);
    await expect(page.locator('#start')).toHaveText('Chơi lại');
    const score = Number(await page.locator('#score').textContent());
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThan(10);
    const expectedBest = storedBest === 'Infinity' ? String(score) : storedBest;
    await expect(page.locator('#best-score')).toHaveJSProperty('value', expectedBest);
    expect(await page.evaluate(() => localStorage.getItem('tobirift-snake-best'))).toBe(expectedBest);
  });
}

test('game recency tracks gameplay rather than incidental overlay input', async ({ page }) => {
  await page.goto('/games/memory.html');
  await page.locator('#overlay-title').click();
  await page.locator('#overlay-action').focus();
  await page.keyboard.press('ArrowDown');
  const played = page.locator('[data-game-played]');
  await expect(played).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('tobirift-memory-last-played'))).toBeNull();

  await page.locator('#overlay-action').click();
  await expect(played).toBeHidden();
  await page.locator('.memory-card').first().click();
  await expect(played).toBeVisible();
  await page.goto('/games/');
  await page.locator('#game-search').fill('memory');
  await expect(page.locator('.game-card[href="/games/memory.html"] .game-card-status')).toHaveText('Đã chơi');

  await page.goto('/games/co-caro.html');
  const cell = page.locator('.co-caro-cell[tabindex="0"]');
  await cell.press('ArrowRight');
  await expect(played).toBeHidden();
  await cell.press('Enter');
  await expect(played).toBeVisible();
});
