const { test, expect } = require('@playwright/test');

test('Snake shows 3, 2 and 1 for one full second each on Start and Replay', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { Math.random = () => 0; }); // Food is out of the starting path.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto('/games/snake.html');
  const status = page.locator('#game-status');
  const overlay = page.locator('#game-overlay');
  const start = page.locator('#start');

  const checkCountdown = async () => {
    await start.press('Enter');
    await expect(status).toHaveText('3');
    // Check just before and just after each real-second boundary. Allow one
    // animation frame after the boundary for the numeral to be painted.
    for (const [delay, numeral] of [[990, '3'], [35, '2'], [965, '2'], [35, '1'], [965, '1']]) {
      await page.clock.runFor(delay);
      await expect(status).toHaveText(numeral);
      await expect(overlay).toBeVisible();
      await expect(page.locator('#score')).toHaveText('0');
    }
    await page.clock.runFor(35);
    await expect(overlay).toBeHidden();
  };

  await checkCountdown();
  await page.clock.runFor(2_400);
  await expect(start).toHaveText('Chơi lại');
  await checkCountdown();
});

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
  await page.clock.runFor(1_350);
  await expect(status).toHaveText('2');
  await hide(true);
  await page.clock.runFor(5_000);
  await hide(false);
  await expect(status).toHaveText('Đã tạm dừng');
  await expect(start).toHaveText('Tiếp tục');
  await expect(overlay.locator('[data-game-next]')).toBeHidden();
  await start.press('Enter');
  await expect(status).toHaveText('2');
  // Pause after 350ms of “2”; resuming must keep the original remaining
  // 650ms, not restart that numeral or spend the time the tab was hidden.
  await page.clock.runFor(620);
  await expect(status).toHaveText('2');
  await page.clock.runFor(70);
  await expect(status).toHaveText('1');
  await page.clock.runFor(940);
  await expect(status).toHaveText('1');
  await page.clock.runFor(270);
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
