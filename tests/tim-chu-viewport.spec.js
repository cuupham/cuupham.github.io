const { test, expect } = require('@playwright/test');

const PAGE = '/games/tim-chu.html';
const SIZE = 8;
const CELL_COUNT = SIZE * SIZE;

async function enterPuzzle(page) {
  // Stable random input; still use the actual puzzle generator and UI paths.
  await page.addInitScript(() => {
    let state = 0x31415926;
    Math.random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 0x100000000;
    };
  });
  await page.goto(PAGE);
  const grid = page.locator('#letter-grid');
  const goals = page.locator('#word-list li');
  const cells = grid.getByRole('button', { includeHidden: true });
  return { grid, cells, goals, start: page.getByRole('button', { name: 'Bắt đầu', exact: true }) };
}

async function seeWholePuzzle(page, { grid, goals, cells }, goalCount = 3) {
  await expect(cells).toHaveCount(CELL_COUNT);
  await expect(goals).toHaveCount(goalCount);
  await expect(grid).toBeInViewport({ ratio: 1 });
  // Assert the last row independently of the containing grid's geometry.
  for (let index = CELL_COUNT - SIZE; index < CELL_COUNT; index += 1) {
    await expect(cells.nth(index)).toBeInViewport({ ratio: 1 });
  }
  for (const goal of await goals.all()) {
    await expect(goal).toBeVisible();
    await expect(goal).toBeInViewport({ ratio: 1 });
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
}

async function tapInPlace(page, locator) {
  await expect(locator).toBeInViewport({ ratio: 1 });
  const { x, y, width, height } = await locator.boundingBox();
  await page.touchscreen.tap(x + width / 2, y + height / 2);
}

async function matchingWord(cells, goals, horizontalOnly = false, specificGoal) {
  const letters = await cells.allTextContents();
  const directions = horizontalOnly ? [[0, 1], [0, -1]] :
    [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  for (const [goalIndex, label] of (await goals.allTextContents()).entries()) {
    if (specificGoal !== undefined && specificGoal !== goalIndex) continue;
    const word = Array.from(label.trim().toLocaleUpperCase('vi').replace(/\s/g, '').normalize('NFC'));
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        for (const [dr, dc] of directions) {
          const path = word.map((_, i) => [row + dr * i, col + dc * i]);
          if (path.every(([r, c], i) =>
            r >= 0 && r < SIZE && c >= 0 && c < SIZE && letters[r * SIZE + c] === word[i])) {
            return { goalIndex, indexes: path.map(([r, c]) => r * SIZE + c) };
          }
        }
      }
    }
  }
  throw new Error('No straight word in seeded grid');
}

async function expectFound(page, { cells, goals }, result) {
  await expect(page.locator('#score')).toHaveText('100');
  await expect(page.locator('#words-found')).toHaveText('1/3');
  await expect(goals.nth(result.goalIndex)).toHaveClass(/\bis-found\b/);
  await expect(goals.nth(result.goalIndex)).toHaveAttribute('aria-label', /đã tìm$/);
  for (const index of result.indexes) {
    await expect(cells.nth(index)).toHaveClass(/\bis-found\b/);
  }
}

async function moveTo(page, cells, from, to) {
  let dr = Math.floor(to / SIZE) - Math.floor(from / SIZE);
  let dc = to % SIZE - from % SIZE;
  while (dr !== 0) {
    await page.keyboard.press(dr > 0 ? 'ArrowDown' : 'ArrowUp');
    dr -= Math.sign(dr);
  }
  while (dc !== 0) {
    await page.keyboard.press(dc > 0 ? 'ArrowRight' : 'ArrowLeft');
    dc -= Math.sign(dc);
  }
  await expect(cells.nth(to)).toBeFocused();
}

test('Tìm chữ desktop keeps a centered, fully visible grid and first stage goals from opening through keyboard play', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const puzzle = await enterPuzzle(page);
  await expect(puzzle.grid).toHaveAttribute('inert', '');
  await expect(puzzle.start).toBeInViewport({ ratio: 1 });
  await expect(puzzle.grid).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const opening = await puzzle.grid.boundingBox();
  expect(Math.abs(opening.x + opening.width / 2 - 780)).toBeLessThanOrEqual(2);

  await puzzle.start.press('Enter');
  await expect(puzzle.grid).not.toHaveAttribute('inert');
  await expect(puzzle.cells.first()).toBeFocused();
  await seeWholePuzzle(page, puzzle);
  const playing = await puzzle.grid.boundingBox();
  expect(Math.abs(playing.x + playing.width / 2 - 780)).toBeLessThanOrEqual(2);
  const letters = await puzzle.cells.allTextContents();
  const goals = await puzzle.goals.allTextContents();

  const result = await matchingWord(puzzle.cells, puzzle.goals, true);
  const first = result.indexes[0];
  const last = result.indexes.at(-1);
  await moveTo(page, puzzle.cells, 0, first);
  await page.keyboard.press('Enter');
  await moveTo(page, puzzle.cells, first, last);
  await page.keyboard.press('Enter');
  await expectFound(page, puzzle, result);
  await seeWholePuzzle(page, puzzle);
  expect(await puzzle.cells.allTextContents()).toEqual(letters);
  expect(await puzzle.goals.allTextContents()).toEqual(goals);
});

test.describe('Tìm chữ touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('390px reveals all opening goals after Start; two taps find a word without scrolling', async ({ page }) => {
    const puzzle = await enterPuzzle(page);
    await expect(puzzle.grid).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await tapInPlace(page, puzzle.start);
    await expect(puzzle.grid).not.toHaveAttribute('inert');
    await seeWholePuzzle(page, puzzle);
    const letters = await puzzle.cells.allTextContents();
    const goals = await puzzle.goals.allTextContents();
    const result = await matchingWord(puzzle.cells, puzzle.goals);
    await tapInPlace(page, puzzle.cells.nth(result.indexes[0]));
    await expect(puzzle.cells.nth(result.indexes[0])).toHaveClass(/\bis-preview\b/);
    await tapInPlace(page, puzzle.cells.nth(result.indexes.at(-1)));
    await expectFound(page, puzzle, result);
    await seeWholePuzzle(page, puzzle);
    expect(await puzzle.cells.allTextContents()).toEqual(letters);
    expect(await puzzle.goals.allTextContents()).toEqual(goals);
  });

  test('completes three stages, charges one hint, pauses between boards and keeps separate records', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      localStorage.setItem('tobirift:tim-chu:best', '777');
      localStorage.setItem('tobirift:tim-chu:three-stage:best', '100');
    });
    const initial = new Date('2026-01-01T00:00:00Z');
    await page.clock.install({ time: initial });
    await page.clock.pauseAt(new Date(initial.getTime() + 1000));
    const puzzle = await enterPuzzle(page);
    const hint = page.locator('#show-hint');
    const time = page.locator('#time-left');
    const overlay = page.locator('#game-overlay');
    const score = page.locator('#score');
    const themes = new Set();

    await expect(hint).toBeDisabled();
    await expect(page.locator('#legacy-record')).toContainText('777');
    await tapInPlace(page, puzzle.start);
    await expect(time).toHaveText('1:15');
    await expect(hint).toBeEnabled();
    await tapInPlace(page, hint);
    await expect(time).toHaveText('1:00');
    await expect(hint).toBeDisabled();
    await expect(page.locator('#letter-grid .is-hinted')).toHaveCount(1);
    await expect(page.locator('#word-list .is-hinted')).toHaveCount(1);
    await expect(page.locator('#round-result')).toContainText('Trừ 15 giây');

    const expected = [
      { time: '1:00', words: 3, total: 360 },
      { time: '1:35', words: 4, total: 855 },
      { time: '1:50', words: 5, total: 1465 },
    ];
    for (const [index, stage] of expected.entries()) {
      await expect(page.locator('#round')).toHaveText(`${index + 1}/3`);
      await expect(time).toHaveText(stage.time);
      await expect(hint).toBeDisabled(); // The second and third boards do not grant another hint.
      await expect(page.locator('#words-found')).toHaveText(`0/${stage.words}`);
      await seeWholePuzzle(page, puzzle, stage.words);
      themes.add(await page.locator('#word-topic').textContent());
      for (let goalIndex = 0; goalIndex < stage.words; goalIndex += 1) {
        const { indexes } = await matchingWord(puzzle.cells, puzzle.goals, false, goalIndex);
        await tapInPlace(page, puzzle.cells.nth(indexes[0]));
        await tapInPlace(page, puzzle.cells.nth(indexes.at(-1)));
        await expect(puzzle.goals.nth(goalIndex)).toHaveClass(/\bis-found\b/);
      }
      await expect(score).toHaveText(String(stage.total));
      await expect(puzzle.grid).toHaveAttribute('inert', '');
      if (index < expected.length - 1) {
        await expect(overlay).toHaveAttribute('data-game-state', 'between');
        const next = overlay.getByRole('button', { name: 'Sang màn tiếp', exact: true });
        await expect(next).toBeVisible();
        await page.clock.fastForward(120_000);
        await expect(time).toHaveText(stage.time);
        await expect(score).toHaveText(String(stage.total));
        await expect(next).toBeVisible();
        await tapInPlace(page, next);
      }
    }
    expect(themes.size).toBe(3);
    await expect(overlay).toHaveAttribute('data-game-state', 'result');
    await expect(overlay.getByText('Hoàn thành cả ba màn!', { exact: true })).toBeVisible();
    await expect(page.locator('#best-score')).toHaveText('1465');
    expect(await page.evaluate(() => ({
      current: localStorage.getItem('tobirift:tim-chu:three-stage:best'),
      legacy: localStorage.getItem('tobirift:tim-chu:best'),
    }))).toEqual({ current: '1465', legacy: '777' });
    await tapInPlace(page, overlay.getByRole('button', { name: 'Chơi lại', exact: true }));
    await expect(page.locator('#round')).toHaveText('1/3');
    await expect(score).toHaveText('0');
    await expect(time).toHaveText('1:15');
    await expect(hint).toBeEnabled();
  });

  test('667×375 keeps the board and goals in the same dark play viewport', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    await page.addInitScript(() => localStorage.setItem('tobirift-theme', 'dark'));
    await page.emulateMedia({ colorScheme: 'dark' });
    const puzzle = await enterPuzzle(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await tapInPlace(page, puzzle.start);
    await seeWholePuzzle(page, puzzle);
    await expect(page.locator('#time-left')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('heading', { name: 'Cách chơi', exact: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toHaveCount(1);
  });

  test('320px keeps every stage visible and renders readable cells', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const puzzle = await enterPuzzle(page);
    await expect(puzzle.start).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await tapInPlace(page, puzzle.start);
    await expect(puzzle.grid).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const layout = await puzzle.cells.evaluateAll(cells => cells.map(cell => {
      const box = cell.getBoundingClientRect();
      return { left: box.left, right: box.right, width: box.width, height: box.height,
        fontSize: parseFloat(getComputedStyle(cell).fontSize) };
    }));
    for (const cell of layout) {
      expect(cell.left).toBeGreaterThanOrEqual(0);
      expect(cell.right).toBeLessThanOrEqual(320);
      expect(Math.min(cell.width, cell.height)).toBeGreaterThanOrEqual(36);
      expect(cell.fontSize).toBeGreaterThanOrEqual(16);
    }
    for (const total of [3, 4, 5]) {
      await seeWholePuzzle(page, puzzle, total);
      if (total === 5) break;
      for (let i = 0; i < total; i += 1) {
        const { indexes } = await matchingWord(puzzle.cells, puzzle.goals, false, i);
        await tapInPlace(page, puzzle.cells.nth(indexes[0]));
        await tapInPlace(page, puzzle.cells.nth(indexes.at(-1)));
      }
      await tapInPlace(page, page.getByRole('button', { name: 'Sang màn tiếp', exact: true }));
    }

  });
});
