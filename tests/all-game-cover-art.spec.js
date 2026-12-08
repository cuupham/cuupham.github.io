const { test, expect } = require('@playwright/test');

async function inspect(page) {
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  return page.locator('.game-list .game-thumb[data-cover-id]').evaluateAll(async frames => Promise.all(frames.map(async frame => {
    const id = frame.dataset.coverId;
    const overlay = getComputedStyle(frame, '::after');
    const source = overlay.backgroundImage !== 'none' ? overlay : getComputedStyle(frame.firstElementChild);
    const url = source.backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
    if (!url) throw new Error('No mapped illustration for ' + id);
    const image = new Image();
    image.src = url;
    await image.decode();
    const box = frame.getBoundingClientRect();
    return { id, url: new URL(url).pathname, width: image.naturalWidth, height: image.naturalHeight,
      artFit: source.backgroundSize, frameRatio: box.width / box.height };
  })));
}

for (const [width, height, colorScheme] of [[1560, 920, 'light'], [390, 844, 'dark']]) {
  test('every game has a full-frame cover at ' + width + 'px ' + colorScheme, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme });
    const { GAMES } = await import('../data/games.js');
    const ids = new Set();
    for (let index = 1; index <= Math.ceil(GAMES.length / 12); index++) {
      await page.goto('/games/?page=' + index);
      for (const cover of await inspect(page)) {
        expect(ids.has(cover.id), cover.id).toBe(false);
        ids.add(cover.id);
        expect(cover.url).toBe('/assets/images/games/covers/' + cover.id + '.svg');
        expect([cover.width, cover.height]).toEqual([640, 360]);
        expect(cover.artFit).toBe('cover');
        expect(cover.frameRatio).toBeCloseTo(16 / 9, 2);
      }
    }
    expect([...ids].sort()).toEqual(GAMES.map(game => game.id).sort());
  });
}

test('a static related card receives its new illustration', async ({ page }) => {
  await page.goto('/games/truot-so.html');
  const frame = page.locator('.game-related .game-card[href="/games/2048.html"] > .game-thumb');
  const image = await frame.evaluate(node => getComputedStyle(node, '::after').backgroundImage);
  expect(image).toMatch(/\/games\/covers\/2048\.svg\?v=/);
});
