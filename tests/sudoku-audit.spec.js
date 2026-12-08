const { test, expect } = require('@playwright/test');

test('Sudoku keeps one board tab stop and resumes where the arrow keys left it', async ({ page }) => {
  await page.goto('/games/sudoku.html');
  const board = page.getByRole('group', { name: 'Bàn Sudoku 9 hàng, 9 cột' });
  const cells = board.getByRole('button');
  const entry = board.locator('button[tabindex="0"]');
  await expect(cells).toHaveCount(81);
  await expect(entry).toHaveCount(1);
  await expect(entry).toHaveAccessibleName(/ô trống/);

  await page.locator('[data-difficulty="hard"]').focus();
  await page.keyboard.press('Tab');
  await expect(entry).toBeFocused();
  const index = await entry.evaluate(cell => Array.from(cell.parentElement.children).indexOf(cell));
  const atRightEdge = index % 9 === 8;
  const adjacent = cells.nth(index + (atRightEdge ? -1 : 1));
  await page.keyboard.press(atRightEdge ? 'ArrowLeft' : 'ArrowRight');
  await expect(adjacent).toBeFocused();
  await expect(adjacent).toHaveAttribute('tabindex', '0');
  await expect(entry).toHaveCount(1);

  await page.keyboard.press('Tab');
  await expect(page.locator('.game-toolbar-library')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(adjacent).toBeFocused();
});

test('Sudoku syncs focus after a pointer selection without native button focus', async ({ page }) => {
  await page.goto('/games/sudoku.html');
  const board = page.getByRole('group', { name: 'Bàn Sudoku 9 hàng, 9 cột' });
  const blanks = board.getByRole('button', { name: /ô trống/ });
  const firstLabel = await blanks.first().getAttribute('aria-label');
  const targetLabel = await blanks.last().getAttribute('aria-label');
  const first = board.locator(`button[aria-label^="${firstLabel.split(':')[0]}:"]`);
  const target = board.locator(`button[aria-label^="${targetLabel.split(':')[0]}:"]`);
  await page.getByRole('button', { name: 'Ghi chú' }).click();
  await first.focus();

  // Model platforms where clicking a button doesn't move focus automatically.
  await target.evaluate(cell => cell.addEventListener('mousedown', event => {
    event.preventDefault();
  }, { once: true }));
  await target.click();
  await expect(target).toBeFocused();
  await expect(first).toHaveAttribute('tabindex', '-1');
  await page.keyboard.press('3');
  await expect(target).toHaveAccessibleName(/ghi chú 3$/);
  await expect(first).toHaveAccessibleName(/ô trống$/);

  await page.getByRole('group', { name: 'Bàn phím số' })
    .getByRole('button', { name: '5', exact: true }).click();
  await expect(target).toHaveAccessibleName(/ghi chú 3, 5$/);
  await expect(target).toBeFocused();
  await page.keyboard.press('Delete');
  await expect(target).toHaveAccessibleName(/ô trống$/);
});
