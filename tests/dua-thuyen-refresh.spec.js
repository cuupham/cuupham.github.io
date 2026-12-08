const { test, expect } = require('@playwright/test');

const PATH = '/games/dua-thuyen.html';
const RECORD_KEY = 'tobirift:dua-thuyen:best';

async function openRace(page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto(PATH);
}

async function meters(page) {
  return Number.parseInt(await page.locator('#distance').textContent(), 10);
}

test('boat keeps mobile lanes reachable via buttons, keyboard and direct taps', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await openRace(page);
  const start = page.getByRole('button', { name: 'Bắt đầu', exact: true });
  const startRect = await start.boundingBox();
  expect(startRect.y + startRect.height).toBeLessThanOrEqual(680);
  expect(await page.evaluate(() => scrollY)).toBe(0);

  await page.setViewportSize({ width: 390, height: 844 });
  const status = page.locator('[data-lane-status]');
  const left = page.locator('[data-lane-step="-1"]');
  const right = page.locator('[data-lane-step="1"]');
  const pause = page.locator('[data-lane-pause]');
  const board = page.locator('#board');

  await expect(left).toBeDisabled();
  await expect(right).toBeDisabled();
  await expect(page.locator('#lives')).toHaveText('3');
  await start.click();
  await expect(status).toHaveText('Làn 3/5');
  for (const control of [left, right, pause]) {
    const rect = await control.boundingBox();
    expect(rect.width).toBeGreaterThanOrEqual(44);
    expect(rect.height).toBeGreaterThanOrEqual(44);
  }

  await left.click();
  await expect(status).toHaveText('Làn 2/5');
  await page.keyboard.press('ArrowRight');
  await expect(status).toHaveText('Làn 3/5');
  await board.click({ position: { x: 17, y: 80 } });
  await expect(status).toHaveText('Làn 1/5');
  await left.click();
  await expect(status).toHaveText('Làn 1/5');

  const width = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(width[0]).toBeLessThanOrEqual(width[1]);
});

test('boat pauses without distance jumps, resumes deliberately and keeps the classic key', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, '7'), RECORD_KEY);
  await openRace(page);
  const river = page.locator('#river');
  const pause = page.locator('[data-lane-pause]');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await page.clock.runFor(1_000);
  const position = await meters(page);
  expect(position).toBeGreaterThan(7);

  await page.keyboard.press('p');
  await expect(river).toHaveAttribute('data-phase', 'paused');
  await expect(pause).toHaveText('Tiếp tục');
  await expect(page.locator('[data-lane-step="1"]')).toBeDisabled();
  await page.clock.runFor(2_000);
  expect(await meters(page)).toBe(position);

  await pause.click();
  await expect(river).toHaveAttribute('data-phase', 'playing');
  await page.clock.runFor(500);
  expect(await meters(page)).toBeGreaterThan(position);

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(river).toHaveAttribute('data-phase', 'paused');
  const savedDistance = await meters(page);
  expect(await page.evaluate(key => Number(localStorage.getItem(key)), RECORD_KEY)).toBe(savedDistance);

  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(1_000);
  expect(await meters(page)).toBe(savedDistance);
  await expect(river).toHaveAttribute('data-phase', 'paused');
});

test('boat practice is slower and never overwrites the classic record on pagehide', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, '7'), RECORD_KEY);
  await openRace(page);
  await page.locator('#boat-mode').selectOption('practice');
  await expect(page.locator('#boat-mode-note')).toContainText('Không ghi kỷ lục');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.locator('#lives')).toHaveText('5');
  await expect(page.locator('#boat-mode')).toBeDisabled();
  await page.clock.runFor(1_000);
  const position = await meters(page);
  expect(position).toBeGreaterThan(7);
  expect(position).toBeLessThan(16);
  await expect(page.locator('#best')).toHaveText('7 m');
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  expect(await page.evaluate(key => localStorage.getItem(key), RECORD_KEY)).toBe('7');
});
