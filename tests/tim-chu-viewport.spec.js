const { test, expect } = require('@playwright/test');
const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');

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

  for (const [width, height] of [[390, 844], [568, 320]]) {
    test(`completes three stages, charges one hint, pauses between boards and keeps separate records at ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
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
        if (width === 568) assertCompact(await snapshotCompact(page), { count: stage.words });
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
          if (width === 568) {
            assertCompact(await snapshotCompact(page), { deckActive: false, count: stage.words });
            await recordCompact(page, `568x320-stage-${index + 1}-between`);
          }
          await tapInPlace(page, next);
        }
      }
      expect(themes.size).toBe(3);
      await expect(overlay).toHaveAttribute('data-game-state', 'result');
      await expect(overlay.getByText('Hoàn thành cả ba màn!', { exact: true })).toBeVisible();
      await expect(page.locator('#best-score')).toHaveText('1465');
      if (width === 568) {
        assertCompact(await snapshotCompact(page), { deckActive: false, finished: true, count: 5 });
        await recordCompact(page, '568x320-win');
      }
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
  }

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

async function snapshotCompact(page) {
  return page.evaluate(() => {
    const sticky = document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom;
    const box = element => {
      const { x, y, width, height, right, bottom } = element.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      const text = range.getBoundingClientRect();
      return {
        x, y, width, height, right, bottom,
        full: x >= -.25 && right <= innerWidth + .25 && y >= sticky - .25 && bottom <= innerHeight + .25 &&
          width > 0 && height > 0,
        hit: element.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
        textFits: (!text.width && !text.height) || (text.left >= x - .25 && text.right <= right + .25 &&
          text.top >= y - .25 && text.bottom <= bottom + .25),
      };
    };
    const one = selector => box(document.querySelector(selector));
    const many = selector => Array.from(document.querySelectorAll(selector), box);
    return {
      scroll: [scrollX, scrollY], overflow: document.documentElement.scrollWidth > innerWidth, width: innerWidth,
      field: one('#letter-grid'), start: one('#start'), clock: one('#time-left'), hint: one('#show-hint'),
      guide: one('.game-guide-link'), category: one('.game-meta .game-category-link'), status: one('#round-result'),
      cells: many('#letter-grid button'), goals: many('#word-list li'),
      tools: many('.game-toolbar > *'), resultLinks: many('.game-end-links a[data-game-next]'),
    };
  });
}

function assertCompact(data, { count, deckActive = true, finished = false } = {}) {
  expect(data.scroll).toEqual([0, 0]);
  expect(data.overflow).toBe(false);
  expect(data.field.full).toBe(true);
  expect(Math.abs(data.field.x + data.field.width / 2 - data.width / 2)).toBeLessThan(1);
  expect(data.field.width).toBeCloseTo(data.field.height, 0);
  expect(data.field.width).toBeGreaterThanOrEqual(210);
  for (const target of [data.clock, data.guide, data.category, data.hint]) {
    expect(target.full && target.textFits).toBe(true);
  }
  expect(data.guide.hit && data.category.hit).toBe(true);
  for (const target of data.tools) {
    expect(target.full && target.textFits).toBe(true);
    expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(44);
    expect(target.height).toBe(data.tools[0].height);
  }
  if (deckActive) {
    expect(data.cells).toHaveLength(CELL_COUNT);
    for (const target of data.cells) {
      expect(target.full && target.hit && target.textFits).toBe(true);
      expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(24);
    }
    expect(data.status.full && data.status.textFits).toBe(true);
  } else {
    expect(data.start.full && data.start.hit && data.start.textFits).toBe(true);
    expect(data.start.height).toBeGreaterThanOrEqual(44);
  }
  if (count) expect(data.goals).toHaveLength(count);
  for (const goal of data.goals) expect(goal.full && goal.textFits).toBe(true);
  if (finished) {
    for (const target of data.resultLinks) {
      expect(target.full && target.hit && target.textFits).toBe(true);
      expect(target.height).toBeGreaterThanOrEqual(44);
    }
  }
}

async function pointAndTap(page, control) {
  const target = await control.evaluate(element => {
    const r = element.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    return { x, y, hit: element.contains(document.elementFromPoint(x, y)) };
  });
  expect(target.hit).toBe(true);
  await page.touchscreen.tap(target.x, target.y);
}

async function recordCompact(page, name) {
  const directory = process.env.TOBI_TIM_CHU_SHORT_EVIDENCE;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: join(directory, `${name}.png`) });
}

for (const [width, height, colorScheme] of [
  [568, 320, 'light'], [568, 320, 'dark'], [591, 320, 'dark'], [592, 320, 'light'],
  [568, 344, 'light'],
]) {
  test.describe(`Tìm chữ short landscape ${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion: 'reduce' });
    test('raw Start, all 64 cells, controls and result stay in the initial viewport', async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('tobirift:tim-chu:best', '777'));
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      const puzzle = await enterPuzzle(page);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('main')).toHaveClass(/is-visible/);
      await expect(page.locator('main')).toHaveCSS('transform', 'none');
      const prefix = `${width}x${height}-${colorScheme}`;
      const opening = await snapshotCompact(page);
      assertCompact(opening, { deckActive: false });
      await recordCompact(page, `${prefix}-ready`);
      await pointAndTap(page, puzzle.start);
      await expect(page.locator('#time-left')).toHaveText('1:15');
      await expect(puzzle.cells.first()).toBeFocused();
      const live = await snapshotCompact(page);
      assertCompact(live, { count: 3 });
      for (const side of ['x', 'y', 'width', 'height']) expect(live.field[side]).toBe(opening.field[side]);
      await recordCompact(page, `${prefix}-active`);

      // A physical corner tap and arrow selection prove hit and focus on the true board.
      await pointAndTap(page, puzzle.cells.last());
      await expect(puzzle.cells.last()).toBeFocused();
      await expect(puzzle.cells.last()).toHaveClass(/is-preview/);
      await page.keyboard.press('ArrowLeft');
      await expect(puzzle.cells.nth(62)).toBeFocused();
      await page.keyboard.press('Escape');
      await pointAndTap(page, page.locator('#show-hint'));
      await expect(page.locator('#time-left')).toHaveText('1:00');
      await expect(page.locator('#round-result')).toContainText('Trừ 15 giây');
      await recordCompact(page, `${prefix}-hint`);
      expect((await snapshotCompact(page)).cells).toEqual(live.cells);
      assertCompact(await snapshotCompact(page), { count: 3 });
      const first = await matchingWord(puzzle.cells, puzzle.goals);
      await pointAndTap(page, puzzle.cells.nth(first.indexes.at(-1)));
      await pointAndTap(page, puzzle.cells.nth(first.indexes[0])); // Reverse selection still finds this word.
      await expectFound(page, puzzle, first);
      await recordCompact(page, `${prefix}-score`);

      await page.clock.runFor(59_999);
      await expect(page.locator('#time-left')).toHaveText('0:01');
      await page.clock.runFor(1);
      await expect(page.locator('#time-left')).toHaveText('0:00');
      await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
      const replay = page.getByRole('button', { name: 'Chơi lại', exact: true });
      await expect(replay).toHaveCount(1);
      await expect(page.getByRole('link', { name: 'Về thư viện', exact: true })).toHaveCount(1);
      await expect(replay).toBeFocused();
      assertCompact(await snapshotCompact(page), { deckActive: false, finished: true, count: 3 });
      await recordCompact(page, `${prefix}-result`);
      await pointAndTap(page, replay);
      await expect(page.locator('#round')).toHaveText('1/3');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best-score')).toHaveText('100');
      await expect(page.locator('#legacy-record')).toContainText('777');
      await expect(page.locator('#time-left')).toHaveText('1:15');
      assertCompact(await snapshotCompact(page), { count: 3 });
    });
  });
}

test('Tìm chữ enlarged type at 568×320 reflows without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const puzzle = await enterPuzzle(page);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await expect(puzzle.start).toBeVisible();
  await puzzle.start.press('Enter');
  await expect(puzzle.cells.first()).toBeFocused();
  await expect(puzzle.goals).toHaveCount(3);
  await expect(puzzle.cells).toHaveCount(64);
  const sizes = await puzzle.grid.evaluate(element => ({
    viewport: innerWidth, document: document.documentElement.scrollWidth,
    grid: element.getBoundingClientRect().width,
    cell: element.firstChild.getBoundingClientRect().width, scrollX,
  }));
  expect(sizes.document).toBe(sizes.viewport);
  expect(sizes.scrollX).toBe(0);
  expect(sizes.grid).toBeLessThanOrEqual(568);
  expect(sizes.cell).toBeGreaterThanOrEqual(44);
  const found = await matchingWord(puzzle.cells, puzzle.goals, true);
  await moveTo(page, puzzle.cells, 0, found.indexes[0]);
  await page.keyboard.press('Enter');
  await moveTo(page, puzzle.cells, found.indexes[0], found.indexes.at(-1));
  await page.keyboard.press('Enter');
  await expectFound(page, puzzle, found);
});

for (const [width, height] of [[640, 360], [1067, 815]]) {
  test(`existing ${width}×${height} layout keeps its native playable board`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    const puzzle = await enterPuzzle(page);
    const ready = await puzzle.grid.boundingBox();
    await expect(puzzle.start).toBeInViewport({ ratio: 1 });
    const hit = await puzzle.start.evaluate(element => {
      const r = element.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      return { x, y, hit: element.contains(document.elementFromPoint(x, y)) };
    });
    expect(hit.hit).toBe(true);
    await page.mouse.click(hit.x, hit.y);
    await expect(puzzle.cells.first()).toBeFocused();
    await seeWholePuzzle(page, puzzle);
    const current = await puzzle.grid.boundingBox();
    expect(current).toEqual(ready);
    expect(Math.abs(current.x + current.width / 2 - width / 2)).toBeLessThan(1);
    await expect(page.locator('#time-left')).toBeInViewport({ ratio: 1 });
    await recordCompact(page, `${width}x${height}-baseline-layout`);
  });
}
