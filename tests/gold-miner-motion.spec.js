const { test, expect } = require('@playwright/test');

function minerPixels(canvas) {
  // Sample only the miner, left of the winch and above the rope.
  return canvas.evaluate(node => {
    const scale = node.width / 800;
    const image = node.getContext('2d').getImageData(
      Math.round(290 * scale), Math.round(26 * scale),
      Math.round(92 * scale), Math.round(82 * scale),
    );
    return image.data.reduce((hash, byte) => Math.imul(hash ^ byte, 16777619), 2166136261);
  });
}

for (const motion of ['no-preference', 'reduce']) {
  test('miner responds and holds the pose while paused (' + motion + ')', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.goto('/games/dao-vang.html');
    await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    const canvas = page.locator('#gold-canvas');
    const initial = await minerPixels(canvas);
    await page.clock.runFor(270);
    const idle = await minerPixels(canvas);
    if (motion === 'reduce') expect(idle).toBe(initial);
    else expect(idle).not.toBe(initial);

    await page.locator('#drop-hook').press('Enter');
    await expect(page.locator('#drop-hook')).toHaveAttribute('data-reeling', '');
    expect(await minerPixels(canvas)).not.toBe(idle);
    await page.locator('#gold-pause').press('Enter');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'paused');
    const paused = await minerPixels(canvas);
    const timer = await page.locator('#time').textContent();
    await page.clock.runFor(1100);
    expect(await minerPixels(canvas)).toBe(paused);
    await expect(page.locator('#time')).toHaveText(timer);
  });
}
