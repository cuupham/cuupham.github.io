const { test, expect } = require('@playwright/test');

test('race board fits desktop and lane actions work without swipe', async ({ page }) => {
  await page.setViewportSize({ width: 1363, height: 936 });
  await page.clock.install();
  await page.goto('/games/dua-xe.html');
  const board = page.locator('#board');
  const left = page.getByRole('button', { name: 'Đổi sang làn trái' });
  const right = page.getByRole('button', { name: 'Đổi sang làn phải' });
  const lane = page.locator('[data-lane-status]');
  const box = await board.boundingBox();
  const controls = await left.boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(936);
  expect(controls.x).toBeGreaterThan(box.x + box.width);
  await page.locator('#start').click();
  await left.click();
  await expect(lane).toHaveText('Làn 1/3');
  await right.press('Enter');
  await expect(lane).toHaveText('Làn 2/3');
  await board.click({ position: { x: box.width * .76, y: 30 } });
  await expect(lane).toHaveText('Làn 3/3');
  await page.keyboard.press('ArrowLeft');
  await expect(lane).toHaveText('Làn 2/3');
});

test('mobile lane and pause controls are large and hidden tab safely pauses driving', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    await page.clock.install();
    await page.goto('/games/dua-xe.html');
    const left = page.getByRole('button', { name: 'Đổi sang làn trái' });
    const pause = page.locator('button[data-lane-pause]');
    const score = page.locator('#score');
    await page.locator('#start').tap();
    expect((await left.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await pause.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await left.tap();
    await page.clock.runFor(300);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    });
    await expect(left).toBeDisabled();
    await expect(page.locator('#resume-race')).toBeVisible();
    const pausedScore = await score.textContent();
    await page.clock.runFor(2_500);
    await expect(score).toHaveText(pausedScore);
    await page.locator('#resume-race').tap();
    await page.clock.runFor(300);
    await expect(score).not.toHaveText(pausedScore);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    await context.close();
  }
});

test('practice is slower and cannot replace a classic record', async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => .5; // Obstacles spawn in the center lane.
    if (!localStorage.getItem('tobirift-dua-xe-best')) localStorage.setItem('tobirift-dua-xe-best', '1');
  });
  await page.clock.install();
  await page.goto('/games/dua-xe.html');
  const start = page.locator('#start');
  await page.locator('#race-mode').selectOption('practice');
  await start.click();
  await page.clock.runFor(1_800);
  await expect(start).not.toBeVisible();
  await page.clock.runFor(1_800);
  await expect(page.locator('#game-status')).toContainText('không ghi kỷ lục');
  expect(Number(await page.locator('#score').textContent())).toBeGreaterThan(1);
  expect(await page.evaluate(() => localStorage.getItem('tobirift-dua-xe-best'))).toBe('1');
  await page.locator('#race-mode').selectOption('classic');
  await start.click();
  await page.clock.runFor(1_800);
  await expect(start).toBeVisible();
  await expect(page.locator('#game-status')).not.toContainText('không ghi kỷ lục');
  expect(Number(await page.evaluate(() => localStorage.getItem('tobirift-dua-xe-best')))).toBeGreaterThan(1);
});
