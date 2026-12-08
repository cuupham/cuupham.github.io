const { test, expect } = require('@playwright/test');

const illustrated = Object.freeze([
  'dem-tien', 'doan-mon-an', 'doan-quoc-gia', 'hung-mua', 'keo-co', 'doan-con-vat', 'chup-anh',
]);

async function checkCoverAssets(page) {
  for (const game of illustrated) {
    const asset = `/assets/images/games/covers/${game}.svg`;
    const art = page.locator(`a.game-card[href="/games/${game}.html"] .${game}-cover`);
    await expect(art).toBeAttached();
    await expect(art).toHaveCSS('background-image', new RegExp(asset.replace('.', '\\.')));
    const sizes = await art.evaluate((node, url) => new Promise((resolve, reject) => {
      const source = new Image();
      source.onload = () => {
        const box = node.getBoundingClientRect();
        const frame = node.closest('.game-thumb').getBoundingClientRect();
        resolve([source.naturalWidth, source.naturalHeight, box.width, box.height, frame.width, frame.height]);
      };
      source.onerror = () => reject(new Error(`Missing cover: ${url}`));
      source.src = url;
    }), asset);
    expect(sizes.slice(0, 2), game).toEqual([640, 360]);
    expect(sizes[2], game).toBeGreaterThan(0);
    expect(sizes.slice(2, 4), game).toEqual(sizes.slice(4));
  }
}

test('seven illustrated catalog cards fill their frames without changing the Gold cover', async ({ page }) => {
  for (const viewport of [{ width: 1560, height: 918 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/games/');
    await checkCoverAssets(page);
    await expect(page.locator('a.game-card[href="/games/dao-vang.html"] .game-thumb-img'))
      .toHaveAttribute('src', '/assets/images/games/dao-vang-classic/cover.svg');
  }
});

test.describe('Static related-game cards', () => {
  test.use({ javaScriptEnabled: false });
  test('the related game card uses the same cover without client-side rendering', async ({ page }) => {
    await page.goto('/games/do-vui.html');
    const food = page.locator('a.game-card[href="/games/doan-mon-an.html"] .doan-mon-an-cover');
    await expect(food).toHaveCSS('background-image', /games\/covers\/doan-mon-an\.svg/);
    expect((await food.boundingBox()).width).toBeGreaterThan(0);
  });
});
