const { test, expect } = require('@playwright/test');

test('library search finds Snake by its Vietnamese title or URL name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/');

  const search = page.getByRole('searchbox', { name: 'Tìm trò chơi' });
  const cards = page.locator('.game-card:visible');
  await expect(cards).toHaveCount(70);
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
  await expect(cards).toHaveCount(70);
  const filter = page.getByRole('button', { name: /^Trí tuệ \(\d+\)$/ });
  const count = Number((await filter.innerText()).match(/\d+/)[0]);
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(70);
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(count);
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
    expect(width, game).toBeGreaterThanOrEqual(160);
    expect(height, game).toBeGreaterThanOrEqual(52);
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
});

async function expectTargetSizes(targets, minimum, dimensions = ['width', 'height']) {
  await expect(targets.first()).toBeVisible();
  const sizes = await targets.evaluateAll(elements => elements.map(element => {
    const { width, height } = element.getBoundingClientRect();
    return { width, height };
  }));
  expect(sizes.length).toBeGreaterThan(0);
  for (const dimension of dimensions) {
    expect(Math.min(...sizes.map(size => size[dimension])), `smallest target ${dimension}`).toBeGreaterThanOrEqual(minimum);
  }
}

test('Batch 7 Co Caro cells are at least 44px on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/co-caro.html');
  await expectTargetSizes(page.locator('.co-caro-cell'), 44);
});

test('Batch 7 Dò Mìn cells are at least 44px at every difficulty on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/do-min.html');
  for (const [level, count] of [['de', 81], ['vua', 256], ['kho', 480]]) {
    const difficulty = page.locator(`button[data-level="${level}"]`);
    await difficulty.click();
    await expect(difficulty).toHaveAttribute('aria-pressed', 'true');
    const cells = page.locator('.mine-cell');
    await expect(cells).toHaveCount(count);
    await expectTargetSizes(cells, 44);
  }
});

test('Batch 7 Sudoku keypad and board meet their mobile size floors', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/sudoku.html');
  await expectTargetSizes(page.locator('#number-pad button'), 44, ['height']);
  // Board cells are 44px at 390px: in the 384-435px band the play area goes
  // full-bleed and the 400px board scrolls the remaining 10px. Below 384px
  // the full grid is preserved instead (31.55px at 320px).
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
