const { test, expect } = require('@playwright/test');

test('Tetris keyboard and button pause/resume share one gravity timer', async ({ page }) => {
  // Observe gravity without replacing any engine rules or board state.
  await page.route(/\/src\/features\/tetris\/tetris-game\.js$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export * from './tetris-game.js?fixture=real';
      import { tick as realTick } from './tetris-game.js?fixture=real';
      export function tick(state) {
        document.dispatchEvent(new Event('test-tetris-tick'));
        return realTick(state);
      }
    `,
  }));
  await page.addInitScript(() => {
    window.testTetrisTicks = 0;
    document.addEventListener('test-tetris-tick', () => { window.testTetrisTicks++; });
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto('/games/tetris.html');

  const overlay = page.locator('#game-overlay');
  const canvas = page.locator('#board-tetris');
  const pauseButton = page.locator('#pause-toggle');
  const ticks = () => page.evaluate(() => window.testTetrisTicks);
  await expect(pauseButton).toBeDisabled();
  await overlay.getByRole('button', { name: 'Bắt đầu' }).press('Enter');
  await expect(canvas).toBeFocused();
  await page.clock.runFor(800);
  expect(await ticks()).toBe(1);

  await pauseButton.press('Space');
  await expect(overlay.getByText('Tạm dừng', { exact: true })).toBeVisible();
  await expect(overlay.getByRole('button', { name: 'Tiếp tục' })).toBeFocused();
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#hard-drop')).toBeDisabled();
  await page.clock.runFor(2_400);
  expect(await ticks()).toBe(1);

  await page.keyboard.down('p');
  await page.keyboard.down('p'); // Auto-repeat must not immediately pause again.
  await page.keyboard.up('p');
  await expect(overlay).toBeHidden();
  await expect(canvas).toBeFocused();
  await page.clock.runFor(800);
  expect(await ticks()).toBe(2);

  await page.keyboard.press('p');
  await overlay.getByRole('button', { name: 'Tiếp tục' }).press('Space');
  await expect(overlay).toBeHidden();
  await page.clock.runFor(800);
  expect(await ticks()).toBe(3);
});

test.describe('Tetris mobile touch controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('pause and resume are available without a keyboard', async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1_000);
    await page.goto('/games/tetris.html');
    const overlay = page.locator('#game-overlay');
    const pauseButton = page.locator('#pause-toggle');
    const canvas = page.locator('#board-tetris');
    const snapshot = () => canvas.evaluate(board => board.toDataURL());

    await overlay.getByRole('button', { name: 'Bắt đầu' }).tap();
    await expect(pauseButton).toBeVisible();
    expect((await pauseButton.boundingBox()).height).toBeGreaterThanOrEqual(44);
    const before = await snapshot();
    await pauseButton.tap();
    await expect(overlay.getByText('Tạm dừng', { exact: true })).toBeVisible();
    await page.clock.runFor(2_000);
    expect(await snapshot()).toBe(before);

    await overlay.getByRole('button', { name: 'Tiếp tục' }).tap();
    await expect(overlay).toBeHidden();
    await page.clock.runFor(800);
    expect(await snapshot()).not.toBe(before);
  });
});
