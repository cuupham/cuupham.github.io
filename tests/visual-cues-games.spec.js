const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

async function start(page, slug, roll) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(`/games/${slug}.html`);
  await page.evaluate(value => { Math.random = () => value; }, roll);
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).tap();
}

for (const [kind, name, points, roll, biteDelay] of [
  ['common', 'Cá thường', 10, 0.1, 3450],
  ['gold', 'Cá vàng', 30, 0.75, 5750],
  ['rare', 'Cá hiếm', 50, 0.95, 5750],
]) {
  test(`Câu cá shows a ${kind} silhouette and retains its ${points}-point catch`, async ({ page }) => {
    await start(page, 'cau-ca', roll);
    const sprite = page.locator('.cau-ca-swimmer .cau-ca-fish');
    await expect(sprite).toHaveAttribute('data-kind', kind);
    await expect(page.locator('#round-status')).toContainText(name);
    const artwork = await sprite.evaluate(async element => {
      const url = getComputedStyle(element).backgroundImage.match(/^url\("(.*)"\)$/)?.[1];
      const image = new Image();
      image.src = url;
      await image.decode();
      return { path: new URL(url).pathname, width: image.naturalWidth, height: image.naturalHeight };
    });
    expect(artwork.path).toBe(`/assets/images/games/cau-ca/${kind}.svg`);
    expect(artwork.width / artwork.height).toBeCloseTo(144 / 76, 1);
    await page.clock.runFor(biteDelay + 20);
    await expect(page.locator('#pond')).toHaveAttribute('data-phase', 'bite');
    await page.locator('#cast').tap();
    await expect(page.locator('#score')).toHaveText(String(points));
    await expect(page.locator('#fish-caught')).toHaveText('1');
    await expect(page.locator('#turns-left')).toHaveText('9');
    await expect(page.locator('#round-status')).toContainText(`${name}! +${points} điểm`);
  });
}
