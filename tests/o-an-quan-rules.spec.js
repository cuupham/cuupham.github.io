const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const engineSource = readFileSync(join(__dirname, '../src/features/o-an-quan/rules.js'));
const engine = import(`data:text/javascript;base64,${engineSource.toString('base64')}`);

function boardWith(state, pits) {
  state.board.civilians = Array.from({ length: state.board.civilians.length }, (_, index) => pits[index] ?? 0);
  return state;
}

function inventory(state) {
  return {
    civilians: state.board.civilians.reduce((total, count) => total + count, 0) +
      state.holdings.reduce((total, holding) => total + holding.civilians, 0),
    royals: state.board.royals.filter(Boolean).length +
      state.holdings.reduce((total, holding) => total + holding.royals, 0),
  };
}

test('opening from the first pit to the right captures one pit, not a 24–0 automatic win', async () => {
  const { initialGame, planMove, resolveMove, scores } = await engine;
  const initial = initialGame();
  expect(planMove(initial, 5, 1)).toBeNull();
  expect(planMove(initial, 6, 1)).toBeNull();
  const move = planMove(initial, 0, 1);
  expect(move.steps.filter(step => step.kind === 'capture').map(step => step.index)).toEqual([1]);
  expect(move.captured).toEqual({ civilians: 6, royals: 0 });
  const next = resolveMove(initial, move).state;
  expect(scores(next)).toEqual([6, 0]);
  expect(next.ended).toBeNull();
  expect(inventory(next)).toEqual({ civilians: 50, royals: 2 });
  expect(initial).toEqual(initialGame());
});

test('an occupied royal pit stops a relay; single empty gaps may chain and two empty pits stop it', async () => {
  const { initialGame, planMove, capturePoints } = await engine;
  const state = boardWith(initialGame(), { 0: 1, 3: 7, 5: 2, 6: 3 });
  let move = planMove(state, 0, 1);
  expect(move.steps.map(step => [step.kind, step.index])).toEqual([
    ['lift', 0], ['sow', 1], ['capture', 3], ['capture', 5],
  ]);
  expect(capturePoints(move.captured)).toBe(19);
  expect(move.board.civilians[6]).toBe(3);

  const doubleGap = boardWith(initialGame(), { 0: 1, 4: 7 });
  expect(planMove(doubleGap, 0, 1).steps.map(step => [step.kind, step.index])).toEqual([
    ['lift', 0], ['sow', 1],
  ]);

  const occupiedRoyal = boardWith(initialGame(), { 3: 1, 5: 3, 6: 4 });
  expect(planMove(occupiedRoyal, 3, 1).steps.map(step => [step.kind, step.index])).toEqual([
    ['lift', 3], ['sow', 4],
  ]);
  occupiedRoyal.board.royals[5] = false; // Surviving dân also occupies an ô quan.
  expect(planMove(occupiedRoyal, 3, 1).steps.map(step => [step.kind, step.index])).toEqual([
    ['lift', 3], ['sow', 4],
  ]);
});

test('refills only the next empty row from captured dân, borrowing its shortfall without creating stones', async () => {
  const { initialGame, planMove, resolveMove, scores } = await engine;
  const state = boardWith(initialGame(), { 3: 1, 5: 18, 11: 19 });
  state.holdings = [{ civilians: 10, royals: 0 }, { civilians: 2, royals: 0 }];
  const result = resolveMove(state, planMove(state, 3, 1));
  expect(result.refill).toEqual({ side: 1, used: 2, borrowed: 3 });
  expect(result.state.board.civilians.slice(6, 11)).toEqual([1, 1, 1, 1, 1]);
  expect(scores(result.state)).toEqual([7, 0]);
  expect(result.state.debt).toBe(-3);
  expect(inventory(result.state)).toEqual({ civilians: 50, royals: 2 });

  const ownFunds = boardWith(initialGame(), { 3: 1, 5: 18, 11: 19 });
  ownFunds.holdings = [{ civilians: 4, royals: 0 }, { civilians: 8, royals: 0 }];
  expect(resolveMove(ownFunds, planMove(ownFunds, 3, 1)).refill).toEqual({ side: 1, used: 5, borrowed: 0 });

  const emptyMover = boardWith(initialGame(), { 0: 1, 5: 12, 6: 12, 11: 25 });
  const move = planMove(emptyMover, 0, -1);
  const skippedRefill = resolveMove(emptyMover, move);
  expect(skippedRefill.refill).toBeNull();
  expect(skippedRefill.state.board.civilians.slice(0, 5)).toEqual([0, 0, 0, 0, 0]);
});

test('14 legal turns conserve 50 dân and 2 quan, settle net debt and win 38–32 only when both quan are empty', async () => {
  const { initialGame, planMove, resolveMove, scores } = await engine;
  const moves = [[1,-1], [6,1], [0,1], [7,1], [4,1], [6,1], [4,1], [10,1], [3,-1], [6,1], [0,-1], [9,-1], [2,-1], [7,1]];
  let state = initialGame();
  for (const [i, [origin, direction]] of moves.entries()) {
    expect(state.ended).toBeNull();
    const move = planMove(state, origin, direction);
    const before = state;
    ({ state } = resolveMove(state, move));
    expect(inventory(state)).toEqual({ civilians: 50, royals: 2 });
    if (i === 9) {
      expect(state.board.royals.every(royal => !royal)).toBe(true);
      expect(state.board.civilians[5] + state.board.civilians[11]).toBeGreaterThan(0);
    }
    if (i === moves.length - 1) {
      // Same final position with a standing net debt from the player to computer.
      const debtState = resolveMove({ ...before, debt: 4 }, move).state;
      expect(debtState.settlement).toBe(4);
      expect(scores(debtState)).toEqual([34, 36]);
      expect(inventory(debtState)).toEqual({ civilians: 50, royals: 2 });
    }
  }
  expect(state.ended).toBe('royals-empty');
  expect(state.board.civilians.every(count => count === 0)).toBe(true);
  expect(scores(state)).toEqual([38, 32]);
});

test('deterministic fallbacks award only owned rows without inventing or transferring unclaimed quan', async () => {
  const { initialGame, planMove, resolveMove, scores } = await engine;
  const exhausted = boardWith(initialGame(), { 3: 1, 5: 24, 11: 25 });
  const state = resolveMove(exhausted, planMove(exhausted, 3, 1)).state;
  expect(state.ended).toBe('cannot-refill');
  expect(scores(state)).toEqual([1, 0]);
  expect(inventory(state)).toEqual({ civilians: 50, royals: 2 });

  const initial = initialGame();
  const move = planMove(initial, 0, 1);
  const { state: branch } = resolveMove(initial, move);
  const key = [...branch.seen.keys()].at(-1);
  const repeated = resolveMove({ ...initial, seen: new Map([[key, 2]]) }, move).state;
  expect(repeated.ended).toBe('repeated');
  expect(repeated.board.royals.filter(Boolean)).toHaveLength(2);
  expect(inventory(repeated)).toEqual({ civilians: 50, royals: 2 });
});

test('browser opening shows traditional score, allows the bot turn, and does not overwrite old records', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('tobirift:o-an-quan:best', JSON.stringify({ wins: 9, margin: 24 }));
    localStorage.setItem('tobirift:o-an-quan:dan-gian:best', JSON.stringify({ wins: 3, margin: 11 }));
    Math.random = () => 0;
  });
  await page.goto('/games/o-an-quan.html');
  await page.locator('#start').click();
  await page.getByRole('button', { name: /Ô dân 1 của bạn/ }).click();
  await page.getByRole('button', { name: 'Rải phải' }).click();
  await expect(page.locator('#player-score')).toHaveText('6');
  await expect(page.locator('#turn')).toHaveText('Máy');
  await expect(page.locator('#turn')).toHaveText('Bạn');
  await expect(page.locator('#game-overlay')).toBeHidden();
  await expect(page.locator('#best-score')).toContainText('3 ván thắng · Hiệu điểm +11');
  expect(await page.evaluate(() => localStorage.getItem('tobirift:o-an-quan:best'))).toBe('{"wins":9,"margin":24}');
});

test('browser refills an empty row, resolves a complete match, and reports paid debt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/games/o-an-quan.html');
  await page.locator('#start').click();
  for (const origin of [0, 2, 1, 2]) {
    await page.locator(`button[data-pit="${origin}"]`).click();
    await page.getByRole('button', { name: 'Rải trái' }).click();
    await expect(page.locator('#turn')).toHaveText('Bạn');
  }
  await expect(page.locator('#round-status')).toContainText('thêm 1 dân vào mỗi ô, vay 4 dân');
  await expect(page.locator('button[data-pit] strong')).toHaveText(['1', '1', '1', '1', '1']);

  // Play the last turn with normal visual animation, not just instant updates.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('button[data-pit="4"]').click();
  await page.getByRole('button', { name: 'Rải trái' }).click();
  await expect(page.locator('#game-overlay')).toBeVisible();
  await expect(page.locator('#game-summary')).toHaveText('Cả hai ô quan đã trống. Bạn 11 điểm, máy 59 điểm. Bạn trả 4 điểm nợ.');
  await expect(page.locator('#player-score')).toHaveText('11');
  await expect(page.locator('#computer-score')).toHaveText('59');
  const replay = page.locator('#game-overlay').getByRole('button', { name: 'Chơi lại' });
  await expect(replay).toBeFocused();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tobirift:o-an-quan:dan-gian:best')))).toEqual({
    wins: 0, margin: -48,
  });
  await replay.click();
  await expect(page.locator('button[data-pit] strong')).toHaveText(['5', '5', '5', '5', '5']);
  await expect(page.locator('#player-score')).toHaveText('0');
});
