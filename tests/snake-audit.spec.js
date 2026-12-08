const { test, expect } = require('@playwright/test');

test('Snake pauses without losing the countdown or live round and needs explicit resume', async ({ page }) => {
  await page.addInitScript(() => {
    let hidden = false;
    Object.defineProperty(document, 'hidden', { get: () => hidden });
    window.setSnakeHidden = value => {
      hidden = value;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    Math.random = () => 208.5 / 397; // First food is one cell to the right.
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto('/games/snake.html');
  const overlay = page.locator('#game-overlay');
  const status = page.locator('#game-status');
  const start = page.locator('#start');
  const score = page.locator('#score');
  const hide = hidden => page.evaluate(value => window.setSnakeHidden(value), hidden);

  await start.press('Enter');
  await page.clock.runFor(350);
  await expect(status).toHaveText('2');
  await hide(true);
  await page.clock.runFor(5_000);
  await hide(false);
  await expect(status).toHaveText('Đã tạm dừng');
  await expect(start).toHaveText('Tiếp tục');
  await expect(overlay.locator('[data-game-next]')).toBeHidden();
  await start.press('Enter');
  await expect(status).toHaveText('2');
  await page.clock.runFor(800);
  await expect(overlay).toBeHidden();
  await expect(score).toHaveText('1');

  await hide(true);
  await page.clock.runFor(5_000);
  await hide(false);
  await page.clock.runFor(3_000);
  await expect(start).toHaveText('Tiếp tục');
  await expect(start).toBeFocused();
  await expect(score).toHaveText('1');
  await start.press('Enter');
  await expect(overlay).toBeHidden();
  await expect(score).toHaveText('1');
});

test('Snake leaves arrows alone on toolbar controls and supports manual pause', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto('/games/snake.html');
  await page.locator('#start').press('Enter');
  const game = page.locator('.game');
  const sound = page.locator('#sound-toggle');
  const pause = page.locator('#snake-pause');
  const consumed = locator => locator.evaluate(element => !element.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
  ));

  expect(await consumed(game)).toBe(true);
  await sound.focus();
  expect(await consumed(sound)).toBe(false);
  await pause.press('Enter');
  const resume = page.getByRole('button', { name: 'Tiếp tục' });
  await expect(resume).toBeVisible();
  await expect(resume).toBeFocused();
  await expect(page.locator('[data-direction="up"]')).toBeDisabled();
  await resume.press('Enter');
  await expect(game).toBeFocused();
  await expect(pause).toBeEnabled();
});
