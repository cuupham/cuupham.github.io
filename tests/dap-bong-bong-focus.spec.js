const { test, expect } = require('@playwright/test');

const path = '/games/dap-bong-bong.html';
const board = '#bubble-board';
const bubble = '.dap-bong-bong-bubble[data-kind="normal"]';
const related = '.game-related .game-card';
const library = '.game-toolbar-library';
const theme = '.theme-toggle';
const fullscreen = '.game-fullscreen';
const bestKey = 'tobirift:dap-bong-bong:best';

async function ready(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(() => {
    const samples = [.6, .1, .5];
    let next = 0;
    Math.random = () => samples[next++ % samples.length];
  });
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
}

async function measure(page, selector) {
  return page.locator(selector).first().evaluate(element => {
    const r = element.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    const header = document.querySelector('.site-header');
    const topEdge = document.fullscreenElement || header.contains(element) ? 0 : header.getBoundingClientRect().bottom;
    return {
      x, y, top: r.top, bottom: r.bottom, width: r.width, height: r.height, topEdge,
      center: element.contains(document.elementFromPoint(x, y)),
      edges: [[r.left+4,r.top+4],[r.right-4,r.top+4],[r.left+4,r.bottom-4],[r.right-4,r.bottom-4]]
        .every(([px, py]) => element.contains(document.elementFromPoint(px, py))),
      radialEdges: [[x,r.top+4],[x,r.bottom-4],[r.left+4,y],[r.right-4,y]]
        .every(([px, py]) => element.contains(document.elementFromPoint(px, py))),
      complete: r.top >= topEdge - .04 && r.bottom <= innerHeight + .04 && r.left >= 0 && r.right <= innerWidth + .04,
    };
  });
}

async function raw(page, selector, full = false) {
  const hit = await measure(page, selector);
  expect(hit.center, `${selector} at ${JSON.stringify(hit)}`).toBe(true);
  if (full) {
    expect(hit.complete).toBe(true);
    expect(hit.edges).toBe(true);
    expect(hit.width).toBeGreaterThanOrEqual(44);
    expect(hit.height).toBeGreaterThanOrEqual(44);
  }
  await page.mouse.click(hit.x, hit.y);
}

const pageY = page => page.evaluate(() => scrollY);

async function tabTo(page, selector, key = 'Tab') {
  const target = page.locator(selector).first();
  for (let i = 0; i < 18 && !await target.evaluate(el => el === document.activeElement); ++i) {
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

async function lastSecond(page, elapsed) {
  await page.clock.fastForward(59_000 - elapsed);
  await expect(page.locator('#time')).toHaveText('1 giây');
  await expect(page.locator('#game-overlay')).toBeHidden();
  await page.clock.runFor(990);
  await expect(page.locator('#time')).toHaveText('1 giây');
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  await page.clock.runFor(42);
  await expect(page.locator('#time')).toHaveText('0 giây');
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
}

async function checkResult(page, score, popped) {
  await expect(page.locator('#start')).toHaveText('Chơi lại');
  await expect(page.locator('#game-status')).toHaveText('Hết giờ!');
  await expect(page.locator('#game-summary')).toHaveText(`${score} điểm · Đã đập ${popped} bong bóng`);
  await expect(page.locator('#game-overlay .game-end-record')).toHaveText(`Kỷ lục: ${score}`);
  expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe(String(score));
  await expect(page.locator(bubble)).toHaveCount(0);
}

for (const [width, height] of [[320, 700], [640, 360], [1560, 918]]) {
  test.describe(`Đập bong bóng focus ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme: width < 1000 ? 'dark' : 'light' });

    test('native Enter then later Space each pop once; immediate Tab can leave and reenter', async ({ page }) => {
      await ready(page);
      await raw(page, '#start', true);
      await expect(page.locator(board)).toBeFocused();
      await page.clock.runFor(650);
      await page.keyboard.press('Tab');
      await expect(page.locator(bubble).first()).toBeFocused();
      const was = await pageY(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('#score')).toHaveText('10');
      await expect(page.locator('#popped')).toHaveText('1');
      await expect(page.locator(board)).toBeFocused();
      await expect(page.locator(bubble)).toHaveCount(0);
      expect(await pageY(page)).toBe(was);

      // There is no target to receive immediate Tab. Let the user leave
      // without trapping focus or pulling them back when a new bubble spawns.
      await page.keyboard.press('Tab');
      await expect(page.locator(library)).toBeFocused();
      const outsideY = await pageY(page);
      await page.clock.runFor(850);
      await expect(page.locator(bubble)).toHaveCount(1);
      await expect(page.locator(library)).toBeFocused();
      expect(await pageY(page)).toBe(outsideY);
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator(bubble).first()).toBeFocused();
      await page.keyboard.press('Space');
      await expect(page.locator('#score')).toHaveText('20');
      await expect(page.locator('#popped')).toHaveText('2');
      await expect(page.locator(board)).toBeFocused();
      await expect(page.locator(bubble)).toHaveCount(0);

      // Wait on the board this time. Tab naturally enters the next target.
      await page.clock.runFor(840);
      await expect(page.locator(board)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator(bubble).first()).toBeFocused();
      await expect(page.locator('#score')).toHaveText('20');
      expect(await page.locator(board).getAttribute('tabindex')).toBe('-1');
    });

    test('an actually expiring focused bubble returns to its own board without points or scroll', async ({ page }) => {
      await ready(page);
      await raw(page, '#start', true);
      await page.clock.runFor(650);
      await page.keyboard.press('Tab');
      const target = await page.locator(bubble).first().elementHandle();
      expect(await target.evaluate(node => document.activeElement === node)).toBe(true);
      const was = await pageY(page);
      let spent = 650;
      while (spent < 8000 && await target.evaluate(node => node.isConnected)) {
        await page.clock.runFor(160);
        spent += 160;
      }
      expect(spent).toBeGreaterThan(2800);
      expect(spent).toBeLessThan(8000);
      expect(await target.evaluate(node => node.isConnected)).toBe(false);
      expect(await page.locator(bubble).count()).toBeGreaterThan(0);
      await expect(page.locator(board)).toBeFocused();
      await expect(page.locator('#popped')).toHaveText('0');
      await expect(page.locator('#score')).toHaveText('0');
      expect(await pageY(page)).toBe(was);
      await page.keyboard.press('Tab');
      await expect(page.locator(bubble).first()).toBeFocused();
    });

    test('an owned timer result restores a deeply wheel-scrolled Replay without resetting records', async ({ page }) => {
      await ready(page);
      await raw(page, '#start', true);
      await page.clock.runFor(650);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(page.locator(board)).toBeFocused();
      await page.mouse.move(3, Math.round(height * .55));
      await page.mouse.wheel(0, 610);
      await expect.poll(() => pageY(page)).toBeGreaterThan(300);
      await expect(page.locator(board)).toBeFocused();
      const previous = await pageY(page);
      await lastSecond(page, 650);
      await checkResult(page, 10, 1);
      await expect(page.locator('#start')).toBeFocused();
      expect(await pageY(page)).toBeLessThan(previous);
      await raw(page, '#start', true);
      await expect(page.locator(board)).toBeFocused();
      await expect(page.locator('#time')).toHaveText('60 giây');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#popped')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('10');
    });

    test('clock expiry preserves the actual focused and visible related card and its scroll', async ({ page }) => {
      await ready(page);
      await raw(page, '#start', true);
      await page.clock.runFor(650);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await tabTo(page, related);
      const before = await measure(page, related);
      expect(before.center).toBe(true);
      const y = await pageY(page);
      if (width < 1000) expect(y).toBeGreaterThan(0);

      await lastSecond(page, 650);
      await checkResult(page, 10, 1);
      await expect(page.locator(related).first()).toBeFocused();
      const later = await measure(page, related);
      expect(later.center).toBe(true);
      expect(later.top).toBeCloseTo(before.top, 1);
      expect(await pageY(page)).toBe(y);
    });
  });
}

test('Đập bong bóng deadlines leave the physically clicked theme control alone', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await ready(page);
  await raw(page, '#start', true);
  const themeHit = await measure(page, theme);
  expect(themeHit.complete).toBe(true);
  expect(themeHit.radialEdges).toBe(true);
  await raw(page, theme);
  await expect(page.locator(theme)).toBeFocused();
  const init = await pageY(page);
  await lastSecond(page, 0);
  await checkResult(page, 0, 0);
  await expect(page.locator(theme)).toBeFocused();
  expect(await pageY(page)).toBe(init);
  expect((await measure(page, theme)).center).toBe(true);
});

test('Đập bong bóng a native fullscreen result retains owned focus and raw replay', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await ready(page);
  await raw(page, '#start', true);
  await page.clock.runFor(650);
  await raw(page, fullscreen, true);
  await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed', 'true');
  await page.clock.runFor(32);
  await tabTo(page, bubble, 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator(board)).toBeFocused();
  await lastSecond(page, 682);
  await checkResult(page, 10, 1);
  await expect(page.locator('#start')).toBeFocused();
  await raw(page, '#start', true);
  await expect(page.locator(board)).toBeFocused();
  await expect(page.locator('#time')).toHaveText('60 giây');
  await raw(page, fullscreen, true);
  await expect(page.locator(fullscreen)).toHaveAttribute('aria-pressed', 'false');
  expect((await measure(page, fullscreen)).center).toBe(true);
});

test('Đập bong bóng a new outside focus cancels the queued result refit', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await ready(page);
  await raw(page, '#start', true);
  await page.mouse.move(3, 160);
  await page.mouse.wheel(0, 610);
  await expect.poll(() => pageY(page)).toBeGreaterThan(300);
  const scrolled = await pageY(page);
  await expect(page.locator(board)).toBeFocused();
  // fastForward emits one late frame for the clock, not the subsequent refit.
  await page.clock.fastForward(60_001);
  await expect(page.locator('#start')).toBeFocused();
  expect((await measure(page, '#start')).center).toBe(false);
  await raw(page, theme);
  await expect(page.locator(theme)).toBeFocused();
  await page.clock.runFor(32);
  await checkResult(page, 0, 0);
  expect(await pageY(page)).toBe(scrolled);
  await expect(page.locator(theme)).toBeFocused();
});
