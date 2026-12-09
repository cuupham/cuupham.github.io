const { test, expect } = require('@playwright/test');

const PATH = '/games/phi-ngua.html';

async function ready(page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(() => { Math.random = () => .5; });
  await page.goto(PATH);
}

async function start(page) {
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
}

test.describe('Phi ngựa on touch', () => {
  test.use({ viewport: { width: 320, height: 680 }, hasTouch: true, isMobile: true });

  test('keeps both actions equal, visible and reachable on a narrow phone', async ({ page }) => {
    await ready(page);
    const boost = page.getByRole('button', { name: 'Tăng tốc', exact: true });
    const jump = page.getByRole('button', { name: 'Nhảy', exact: true });
    await expect(boost).toBeDisabled();
    await expect(jump).toBeDisabled();
    await start(page);
    await expect(boost).toBeEnabled();
    await expect(jump).toBeEnabled();

    const left = await boost.boundingBox();
    const right = await jump.boundingBox();
    expect(Math.abs(left.width - right.width)).toBeLessThan(1);
    expect(left.height).toBe(right.height);
    expect(left.width).toBeGreaterThanOrEqual(48);
    expect(left.height).toBeGreaterThanOrEqual(48);
    expect(left.y).toBe(right.y);
    const track = await page.locator('#track').boundingBox();
    const meter = await page.locator('#rhythm').boundingBox();
    expect(track.y).toBeGreaterThanOrEqual(0);
    expect(track.y + track.height).toBeLessThanOrEqual(left.y);
    expect(left.y + left.height).toBeLessThanOrEqual(680);
    expect(meter.y + meter.height).toBeLessThanOrEqual(680);
    expect(right.x - left.x - left.width).toBeGreaterThanOrEqual(8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

    await page.clock.runFor(425);
    await boost.tap();
    await page.clock.runFor(50);
    await expect(page.locator('#round-status')).toContainText('Đúng nhịp');
    await expect(page.locator('#rhythm')).toHaveAttribute('data-hit', '');
  });

  test('the jump button clears the first fence without losing a life', async ({ page }) => {
    await ready(page);
    await start(page);
    await page.clock.runFor(2000);
    await expect(page.locator('#distance')).toHaveText(/^(?:30|31) m$/);
    await page.getByRole('button', { name: 'Nhảy', exact: true }).tap();
    await page.clock.runFor(500);
    await expect(page.locator('#round-status')).toContainText('Qua rào');
    await expect(page.locator('#lives')).toHaveText('3');
    expect(Number(await page.locator('#score').textContent())).toBeGreaterThanOrEqual(13);
  });

  test('an upward swipe still clears the first fence', async ({ page }) => {
    await ready(page);
    await start(page);
    await page.clock.runFor(2000);
    const board = await page.locator('#track').boundingBox();
    const x = Math.round(board.x + board.width / 2);
    const y = Math.round(board.y + board.height / 2);
    const input = await page.context().newCDPSession(page);
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 60 }] });
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.clock.runFor(500);
    await expect(page.locator('#round-status')).toContainText('Qua rào');
    await expect(page.locator('#lives')).toHaveText('3');
  });
});

test('Phi ngựa still accepts Space and the original canvas tap', async ({ page }) => {
  await ready(page);
  await start(page);
  await page.clock.runFor(425);
  await page.keyboard.press('Space');
  await expect(page.locator('#round-status')).toContainText('Đúng nhịp');

  await page.clock.runFor(500);
  await page.locator('#track').click({ position: { x: 120, y: 90 } });
  await expect(page.locator('#round-status')).toContainText('Lệch nhịp');
});

test('Phi ngựa disables race actions at the finish and retains the existing record key', async ({ page }) => {
  await ready(page);
  await start(page);
  await page.clock.runFor(10000);
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
  for (const control of ['#speed-up', '#jump']) {
    await expect(page.locator(control)).toBeDisabled();
    await expect(page.locator(control)).toBeHidden();
  }
  expect(Number(await page.evaluate(() => localStorage.getItem('tobirift:phi-ngua:best'))))
    .toBe(Number.parseInt(await page.locator('#distance').textContent(), 10));
});

for (const [width, height] of [[667, 375], [640, 360]]) {
  test.describe(`Phi ngựa in short landscape at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    for (const wheel of [false, true]) {
      test(`keeps the whole track and controls visible after starting ${wheel ? "past the sticky header" : "from page top"}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await ready(page);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        const track = page.locator('#track');
        const fresh = await track.boundingBox();
        const headerBottom = await page.locator('.site-header').evaluate(header => header.getBoundingClientRect().bottom);
        if (wheel) {
          await page.mouse.move(3, 120);
          await page.mouse.wheel(0, Math.round(fresh.y - headerBottom + 12));
          await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
          expect((await track.boundingBox()).y).toBeLessThan(headerBottom);
        } else {
          expect(await page.evaluate(() => window.scrollY)).toBe(0);
          expect(fresh.y).toBeGreaterThanOrEqual(headerBottom);
        }
        const startButton = page.getByRole('button', { name: 'Bắt đầu', exact: true });
        await expect(startButton).toBeInViewport({ ratio: 1 });
        const overlayScroll = await page.locator('#game-overlay').evaluate(overlay => overlay.scrollTop);
        expect(overlayScroll).toBe(0);
        const point = await startButton.evaluate(button => {
          const box = button.getBoundingClientRect();
          const x = box.x + box.width / 2;
          const y = box.y + box.height / 2;
          return { x, y, hit: button.contains(document.elementFromPoint(x, y)) };
        });
        expect(point.hit).toBe(true);
        await page.touchscreen.tap(point.x, point.y);
        await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');

        const board = await track.boundingBox();
        const actions = page.getByRole('group', { name: 'Điều khiển phi ngựa' });
        const menu = await actions.boundingBox();
        const rhythm = await page.locator('.phi-ngua-rhythm').boundingBox();
        const meter = await page.locator('#rhythm').boundingBox();
        const header = await page.locator('.site-header').boundingBox();
        for (const box of [board, menu, rhythm, meter]) {
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          expect(box.y).toBeGreaterThanOrEqual(Math.max(0, header.y + header.height));
          expect(box.y + box.height).toBeLessThanOrEqual(height);
        }
        expect(board.y + board.height).toBeLessThanOrEqual(menu.y);
        expect(menu.y + menu.height).toBeLessThanOrEqual(rhythm.y);

        for (const name of ['Tăng tốc', 'Nhảy']) {
          const button = actions.getByRole('button', { name, exact: true });
          await expect(button).toBeEnabled();
          const { width: hitWidth, height: hitHeight } = await button.boundingBox();
          expect(hitWidth).toBeGreaterThanOrEqual(48);
          expect(hitHeight).toBeGreaterThanOrEqual(48);
          await expect(button).toBeInViewport({ ratio: 1 });
        }

        await page.clock.runFor(10000);
        await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
        const overlay = page.locator('#game-overlay');
        const replay = overlay.getByRole('button', { name: 'Chơi lại', exact: true });
        await expect(replay).toBeInViewport({ ratio: 1 });
        const resultOverlayScroll = await overlay.evaluate(element => element.scrollTop);
        expect(resultOverlayScroll).toBe(0);

        // A locator click can scroll the result panel to a clipped CTA.
        // Prove that the untouched center is already tappable before replaying.
        const replayCenter = await replay.evaluate(button => {
          const box = button.getBoundingClientRect();
          const x = box.x + box.width / 2;
          const y = box.y + box.height / 2;
          return { x, y, hit: button.contains(document.elementFromPoint(x, y)) };
        });
        expect(replayCenter.hit).toBe(true);
        await page.touchscreen.tap(replayCenter.x, replayCenter.y);
        await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
        await expect(overlay).toBeHidden();
      });
    }
  });
}

test.describe('Phi ngựa on a roomy desktop', () => {
  test.use({ viewport: { width: 1560, height: 918 } });

  test('widens the track proportionally and keeps the full race controls on screen', async ({ page }) => {
    await ready(page);
    await start(page);
    const board = await page.locator('#track').boundingBox();
    const hud = await page.locator('.phi-ngua-hud').boundingBox();
    const controls = await page.getByRole('group', { name: 'Điều khiển phi ngựa' }).boundingBox();
    const meter = await page.locator('#rhythm').boundingBox();

    expect(board.width).toBeGreaterThanOrEqual(960);
    expect(board.width).toBeLessThanOrEqual(992);
    expect(board.height / board.width).toBeCloseTo(380 / 640, 3);
    const rail = await page.locator('.phi-ngua-side').boundingBox();
    expect(Math.abs(board.x + board.width / 2 - 780)).toBeLessThan(1);
    expect(hud.x + hud.width).toBeLessThan(board.x);
    expect(rail.x).toBeGreaterThan(board.x + board.width);
    expect(Math.abs(hud.width - rail.width)).toBeLessThan(1);
    expect(hud.y + hud.height).toBeLessThanOrEqual(918);
    expect(rail.y + rail.height).toBeLessThanOrEqual(918);
    expect(Math.abs(controls.x - board.x)).toBeLessThan(1);
    expect(Math.abs(controls.width - board.width)).toBeLessThan(1);
    expect(board.y).toBeGreaterThanOrEqual(0);
    expect(controls.y).toBeGreaterThanOrEqual(board.y + board.height);
    expect(meter.y + meter.height).toBeLessThanOrEqual(918);
    await expect(page.locator('#track')).toBeFocused();
  });
});
