const { test, expect } = require('@playwright/test');

test('2048 has an actual four-way touch pad and exposes the board by rows', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.route(/\/src\/features\/game-2048\/game-2048\.js$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export * from './game-2048.js?fixture=real';
      import { emptyBoard, createTile } from './game-2048.js?fixture=real';
      export function newGame() {
        const board = emptyBoard();
        board[0][2] = createTile(2);
        board[0][3] = createTile(2);
        return board;
      }`,
  }));
  try {
    await page.goto('/games/2048.html');
    const left = page.getByRole('button', { name: 'Trượt sang trái' });
    await expect(left).toBeDisabled();
    await page.locator('#overlay-action').tap();
    await expect(left).toBeEnabled();
    const { width, height } = await left.boundingBox();
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    await left.tap();
    await expect(page.locator('#score')).toHaveText('4');
    await expect(page.locator('#board-description')).toContainText('Hàng 1: 4,');
  } finally {
    await context.close();
  }
});

test('Tetris practice has no gravity and does not overwrite the classic record', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('tobirift-tetris-best', '5'); });
  await page.clock.install();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/games/tetris.html');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('#tetris-mode')).toBeInViewport();
  await page.locator('#tetris-mode').selectOption('practice');
  await page.locator('#overlay-action').click();
  const pixels = () => page.locator('#board-tetris').evaluate(canvas => canvas.toDataURL());
  const before = await pixels();
  await page.clock.runFor(2_000);
  expect(await pixels()).toBe(before);
  await page.locator('#board-tetris').press('p');
  const resume = page.locator('#overlay-action');
  await expect(resume).toHaveText('Tiếp tục');
  await expect(resume).toBeFocused();
  await expect(page.locator('#hard-drop')).toBeDisabled();
  await resume.press('p');
  await expect(resume).toBeHidden();
  await expect(page.locator('#board-tetris')).toBeFocused();
  await page.locator('#direction-pad [data-action="down"]').press('Enter');
  await expect(page.locator('#score')).toHaveText('1');
  await page.locator('#hard-drop').click();
  expect(Number(await page.locator('#score').textContent())).toBeGreaterThan(5);
  await expect(page.locator('#best')).toHaveText('5');
  expect(await page.evaluate(() => localStorage.getItem('tobirift-tetris-best'))).toBe('5');
});

test('basketball sliders keep native keys and practice can exceed ten shots', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Math.random = () => 0.5;
    localStorage.setItem('tobirift:nem-bong-ro:best', '12');
  });
  await page.clock.install();
  await page.goto('/games/nem-bong-ro.html');
  await expect(page.locator('#best')).toHaveText('12');
  await page.locator('#basket-mode').selectOption('practice');
  await page.locator('#start').click();
  await expect(page.locator('#court')).toBeFocused();
  await page.locator('#angle').press('ArrowUp');
  await expect(page.locator('#angle')).toHaveValue('56');
  await expect(page.locator('#power')).toHaveValue('70');
  await page.locator('#court').press('ArrowUp');
  await expect(page.locator('#power')).toHaveValue('71');
  const shot = page.locator('#shoot');
  for (let i = 0; i < 11; i++) {
    // The fixed RNG alternates between two 2-point positions.
    const aim = i % 2 === 0 ? [50, 70] : [62, 71];
    await page.evaluate(([angle, power]) => {
      for (const [id, value] of Object.entries({ angle, power })) {
        const slider = document.getElementById(id);
        slider.value = String(value);
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }, aim);
    await shot.click();
    await page.clock.runFor(2_500);
  }
  await expect(page.locator('#round')).toHaveText('12');
  await expect(page.locator('#score')).toHaveText('22');
  await page.locator('#finish-practice').click();
  await expect(page.locator('#game-summary')).toContainText('Không ghi kỷ lục');
  await expect(page.locator('#game-summary')).toContainText('/11');
  expect(await page.evaluate(() => localStorage.getItem('tobirift:nem-bong-ro:best'))).toBe('12');
});
