const { test, expect } = require('@playwright/test');

const path = '/games/bat-buom.html';
const bestKey = 'tobirift:bat-buom:best';
const butterfly = { x: 204, y: 182 };
const bee = { x: 294, y: 200 };

async function openGame(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.addInitScript(({ bee, butterfly }) => {
    // Placement order is two bees, then four butterflies. Keep them away
    // from each other so the ordinary hit resolver determines each result.
    const points = [bee, { x: 416, y: 344 }, butterfly, { x: 90, y: 69 }, { x: 383, y: 86 }, { x: 97, y: 311 }];
    const stream = points.flatMap(({ x, y }) => [(x - 28) / 424, (y - 28) / 344, 0, 0, 0, .5, 0]);
    let index = 0;
    Math.random = () => stream[index++ % stream.length];
  }, { bee, butterfly });
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function tabToStart(page) {
  const start = page.locator('#start');
  for (let i = 0; i < 24; i += 1) {
    if (await start.evaluate(element => element === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  await expect(start).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#board')).toBeFocused();
}

async function assertAimAt(page, expected) {
  const marker = page.locator('#keyboard-aim');
  await expect(marker).toBeVisible();
  const point = await marker.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    const board = document.querySelector('#board');
    const field = board.getBoundingClientRect();
    return {
      x: (bounds.left + bounds.width / 2 - field.left) * board.width / field.width,
      y: (bounds.top + bounds.height / 2 - field.top) * board.height / field.height,
    };
  });
  expect(Math.abs(point.x - expected.x)).toBeLessThan(.1);
  expect(Math.abs(point.y - expected.y)).toBeLessThan(.1);
}

async function pointerPosition(page, point) {
  return page.locator('#board').evaluate((board, point) => {
    const field = board.getBoundingClientRect();
    const x = field.left + point.x * field.width / board.width;
    const y = field.top + point.y * field.height / board.height;
    return { x, y, targetsBoard: document.elementFromPoint(x, y) === board };
  }, point);
}

test.describe('Bắt bướm on desktop', () => {
  test.use({ viewport: { width: 1560, height: 918 } });

  test('starts with Tab and Enter, catches with Space and Enter, and clears aim on blur and replay', async ({ page }) => {
    await openGame(page);
    const board = page.locator('#board');
    const marker = page.locator('#keyboard-aim');
    await expect(board).toHaveAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Enter Space');
    await tabToStart(page);
    await expect(marker).toBeHidden();
    await expect(page.locator('#time')).toHaveText('60 giây');
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('Shift+Space');
    await expect(marker).toBeHidden();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#lives')).toHaveText('3');

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowUp');
    await assertAimAt(page, butterfly);
    await page.setViewportSize({ width: 960, height: 760 });
    await assertAimAt(page, butterfly);
    await page.keyboard.press('Space');
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#lives')).toHaveText('3');
    await expect(page.locator('#round-status')).toContainText('Bắt được bướm');

    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await assertAimAt(page, bee);
    await page.keyboard.press('Enter');
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#lives')).toHaveText('2');
    await expect(page.locator('#round-status')).toContainText('Chạm vào ong');

    await page.keyboard.down('ArrowLeft');
    await page.clock.runFor(100);
    await page.keyboard.down('Shift');
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('Shift');
    const releasedAt = await marker.evaluate(element => element.style.left);
    await page.clock.runFor(100);
    expect(await marker.evaluate(element => element.style.left)).toBe(releasedAt);

    await page.keyboard.down('ArrowLeft');
    await page.clock.runFor(1_250);
    await page.keyboard.up('ArrowLeft');
    await assertAimAt(page, { x: 18, y: 200 });

    await page.keyboard.press('Tab');
    await expect(page.locator('.game-toolbar-library')).toBeFocused();
    await expect(marker).toBeHidden();
    await page.keyboard.press('Shift+Tab');
    await expect(board).toBeFocused();
    await expect(marker).toBeHidden();
    await page.keyboard.press('ArrowRight');
    await assertAimAt(page, { x: 258, y: 200 });

    await page.clock.fastForward(60_000);
    const replay = page.locator('#restart');
    await expect(replay).toBeFocused();
    await expect(marker).toBeHidden();
    await expect(page.locator('#time')).toHaveText('0 giây');
    await page.keyboard.press('Enter');
    await expect(board).toBeFocused();
    await expect(marker).toBeHidden();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#lives')).toHaveText('3');
    await expect(page.locator('#best')).toHaveText('10');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('10');
  });

  test('switches from keyboard to real mouse aiming without changing the pointer hit', async ({ page }) => {
    await openGame(page);
    await page.locator('#start').click();
    const marker = page.locator('#keyboard-aim');
    await expect(marker).toBeHidden();
    await page.keyboard.press('ArrowRight');
    await assertAimAt(page, { x: 258, y: 200 });
    const point = await pointerPosition(page, butterfly);
    expect(point.targetsBoard).toBe(true);
    await page.mouse.move(point.x, point.y);
    await expect(marker).toBeHidden();
    await page.mouse.click(point.x, point.y);
    await expect(marker).toBeHidden();
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#lives')).toHaveText('3');
  });
});

for (const [width, height] of [[390, 844], [640, 360]]) {
  test.describe(`Bắt bướm on touch at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true });

    test('catches by tapping the scaled target and never shows the keyboard reticle', async ({ page }) => {
      await openGame(page);
      await page.locator('#start').tap();
      const canvas = page.locator('#board');
      await canvas.evaluate(board => board.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const marker = page.locator('#keyboard-aim');
      await expect(marker).toBeHidden();
      const point = await pointerPosition(page, butterfly);
      expect(point.targetsBoard).toBe(true);
      await page.touchscreen.tap(point.x, point.y);
      await expect(marker).toBeHidden();
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#lives')).toHaveText('3');
    });
  });
}
