const { test, expect } = require('@playwright/test');

const controls = [
  ['/games/', 'game-sort'],
  ['/games/keo-co.html', 'keo-co-mode'],
  ['/games/dua-xe.html', 'race-mode'],
  ['/games/go-trong.html', 'drum-tempo'],
  ['/games/nem-bong-ro.html', 'basket-mode'],
  ['/games/tetris.html', 'tetris-mode'],
  ['/games/dua-thuyen.html', 'boat-mode'],
];

for (const [path, id] of controls) {
  test(`game dropdown ${id} shares the native component at phone width`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem('tobirift-theme', 'dark'));
    await page.goto(path);
    const control = page.locator(`select.site-select#${id}`);
    await expect(control).toBeVisible();
    // Measure the native target after any page reveal translation has ended.
    await expect(page.locator('main')).toHaveCSS('transform', 'none');
    const { x, width, height } = await control.boundingBox();
    expect(x).toBeGreaterThanOrEqual(-1);
    expect(x + width).toBeLessThanOrEqual(391);
    expect(height).toBeGreaterThanOrEqual(44);

    if (await page.evaluate(() => CSS.supports('appearance: base-select')
        && CSS.supports('selector(select::picker(select))') && CSS.supports('selector(select:open)'))) {
      await expect(control).toHaveCSS('appearance', 'base-select');
      const selected = await control.inputValue();
      await control.press('Space');
      await expect.poll(() => control.evaluate(el => el.matches(':open'))).toBe(true);
      expect(await control.evaluate(el => {
        const popup = getComputedStyle(el, '::picker(select)');
        return popup.backgroundColor === getComputedStyle(el).backgroundColor
          && parseFloat(popup.borderTopLeftRadius) >= 12;
      })).toBe(true);
      await page.keyboard.press('Escape');
      await expect(control).toBeFocused();
      await expect(control).toHaveValue(selected);
    }
  });
}
