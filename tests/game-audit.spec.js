const { test, expect } = require('@playwright/test');

test('2048 ends in victory without offering a dead continuation on a full board', async ({ page }) => {
  await page.route(/\/src\/features\/game-2048\/game-2048\.js$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export * from './game-2048.js?audit=real';
      import { createTile } from './game-2048.js?audit=real';
      export function newGame() {
        return [[1024,1024,8,16],[16,32,8,32],[8,16,32,8],[16,32,8,16]].map(row => row.map(createTile));
      }
    `,
  }));
  await page.goto('/games/2048.html');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.locator('#board-2048')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#overlay-title')).toHaveText('Bạn thắng!');
  await expect(page.locator('#overlay-secondary')).toBeHidden();
  await expect(page.locator('#game-status')).toContainText('hết nước đi');
  await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-end', '');
  await page.locator('#overlay-action').click();
  await expect(page.locator('#board-2048')).toBeFocused();
});

test('2048 keeps arrow handling inside the focused board', async ({ page }) => {
  await page.goto('/games/2048.html');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  const control = page.getByRole('button', { name: 'Toàn màn hình', exact: true });
  await control.focus();
  const consumed = await control.evaluate(el => !el.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'ArrowLeft', bubbles: true, cancelable: true,
  })));
  expect(consumed).toBe(false);
});

test('returning from a game keeps the library query', async ({ page }) => {
  await page.goto('/games/');
  await page.getByRole('searchbox', { name: 'Tìm trò chơi' }).fill('Sudoku');
  await page.locator('.game-list a[href="/games/sudoku.html"]').click();
  await page.locator('.game-toolbar-library').click();
  await expect(page.getByRole('searchbox', { name: 'Tìm trò chơi' })).toHaveValue('Sudoku');
  await expect(page.locator('.game-list .game-card')).toHaveCount(1);
});

test('point ranking excludes records with unlike units and cards name those units', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('tobirift:doan-so:best', JSON.stringify({ bestScore: 20 }));
    localStorage.setItem('tobirift:xep-bong:best', '17');
    localStorage.setItem('tobirift:xoay-hinh:best', '33');
    localStorage.setItem('tobirift:keo-co:best', '27');
    localStorage.setItem('tobirift-nhay-vuot-best', '213');
  });
  await page.goto('/games/?sort=score');
  await expect(page.locator('.game-list .game-card').first()).toHaveAttribute('href', '/games/doan-so.html');
  for (const [slug, label] of [
    ['xep-bong', '17 nước'], ['xoay-hinh', '33 lần xoay'], ['keo-co', '27 trận thắng'], ['nhay-vuot', '213 m'],
  ]) {
    await page.getByRole('searchbox', { name: 'Tìm trò chơi' }).fill(slug.replaceAll('-', ' '));
    await expect(page.locator(`.game-list a[href="/games/${slug}.html"] .game-card-status`)).toContainText(label);
  }
});
