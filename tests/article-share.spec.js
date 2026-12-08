const { test, expect } = require('@playwright/test');

for (const nativeShare of ['cancel', 'unavailable']) {
  test(`article sharing handles native share ${nativeShare} without touching real clipboard`, async ({ page }) => {
    await page.addInitScript(mode => {
      window.shareFixture = { shareCalls: 0, copies: [] };
      Object.defineProperty(navigator, 'share', { configurable: true, value: mode === 'cancel' ? async () => {
        window.shareFixture.shareCalls += 1;
        throw new DOMException('Share cancelled', 'AbortError');
      } : undefined });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async url => { window.shareFixture.copies.push(url); },
      } });
    }, nativeShare);
    await page.goto('/bai-viet/bai-viet.html?bai=huong-dan-doc-truyen');
    const button = page.locator('.article-share-btn').first();
    await expect(button).toHaveText('Chia sẻ bài viết');
    await button.click();
    if (nativeShare === 'cancel') {
      await expect.poll(() => page.evaluate(() => window.shareFixture.shareCalls)).toBe(1);
      expect(await page.evaluate(() => window.shareFixture.copies)).toEqual([]);
      await expect(button).toHaveText('Chia sẻ bài viết');
    } else {
      await expect(button).toHaveText('Đã sao chép liên kết');
      expect(await page.evaluate(() => window.shareFixture)).toEqual({ shareCalls: 0, copies: [page.url()] });
    }
  });
}
