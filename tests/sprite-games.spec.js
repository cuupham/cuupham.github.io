const { test, expect } = require('@playwright/test');
const { observeArt, expectWarm } = require('./count-fast-art-fixture');

const objectBase = '/assets/images/games/game-objects/';

async function openGame(page, slug) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(() => { Math.random = () => .15; });
  await page.goto(`/games/${slug}.html`);
}

async function expectDecoded(images) {
  const info = await images.evaluateAll(async elements => Promise.all(
    elements.map(async img => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }),
  ));
  expect(info.length).toBeGreaterThan(0);
  expect(info.every(([w, h]) => w > 0 && h > 0)).toBe(true);
}

test('Chụp ảnh centers and scores the original SVG rabbit, not an OS emoji', async ({ page }) => {
  await openGame(page, 'chup-anh');
  await page.locator('#start').click();
  await page.clock.runFor(810);
  const rabbit = page.locator('#animal');
  const reticle = page.locator('.chup-anh-reticle');
  await expect(rabbit).toHaveAttribute('src', `${objectBase}rabbit.svg`);
  await expect(rabbit).toHaveAttribute('data-direction', 'right');
  await expectDecoded(rabbit);
  const target = await rabbit.boundingBox();
  const center = await reticle.boundingBox();
  expect(Math.abs(target.x + target.width / 2 - center.x - center.width / 2)).toBeLessThan(8);
  expect(Math.abs(target.y + target.height / 2 - center.y - center.height / 2)).toBeLessThan(2);
  await page.locator('#capture').press('Enter');
  await expect(page.locator('#game-status')).toContainText('Chụp trúng');
  await expect(page.locator('#hits')).toHaveText('1');
});

test.describe('local SVG object games on a narrow touch screen', () => {
  test.use({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true });

  test('Nhớ hình loads eight recognizable art files and keeps hidden and matched states distinct', async ({ page }) => {
    await openGame(page, 'nho-hinh');
    await page.locator('#start').tap();
    const tiles = page.locator('.nho-hinh-tile');
    const images = tiles.locator('img:not([hidden])');
    await expect(images).toHaveCount(16);
    await expectDecoded(images);
    const sources = await images.evaluateAll(elements => elements.map(img => img.getAttribute('src')));
    expect(new Set(sources)).toEqual(new Set(
      ['sun', 'moon', 'star', 'heart', 'flower', 'butterfly', 'apple', 'car'].map(id => `${objectBase}${id}.svg`),
    ));
    const other = sources.indexOf(sources[0], 1);
    expect(other).toBeGreaterThan(0);
    await expect(tiles.first()).not.toHaveAccessibleName(/đang úp/);
    await page.clock.runFor(5001);
    await expect(images).toHaveCount(0);
    await expect(tiles.first()).toHaveAccessibleName('Ô 1: đang úp');

    await tiles.first().tap();
    await tiles.nth(other).tap();
    await expect(page.locator('#score')).toHaveText('10');
    await expect(page.locator('#pairs')).toHaveText('1/8');
    await expect(tiles.first()).toHaveAccessibleName(/đã ghép/);
    await expect(tiles.locator('[src]')).toHaveCount(2);
  });

  test('Đếm nhanh serves the shared illustrations with countable cells and accessible names', async ({ page }) => {
    await observeArt(page);
    await openGame(page, 'dem-nhanh');
    await expectWarm(page, 'apple');
    await page.locator('#start').tap();
    const objects = page.locator('#objects');
    const images = objects.locator('img');
    const answers = page.locator('#answers button');
    const labels = ['quả táo', 'ngôi sao', 'bông hoa', 'con bướm', 'quả dâu'];
    const artIds = ['apple', 'star', 'flower', 'butterfly', 'strawberry'];

    for (const [index, name] of labels.entries()) {
      await expect(page.locator('#question')).toHaveText(`Có bao nhiêu ${name}?`);
      // The originals were ready before this question and render immediately.
      await expect(images.first()).toBeVisible();
      await expectDecoded(images);
      const count = await objects.getByRole('img', { name, exact: true }).count();
      expect(count).toBeGreaterThanOrEqual(3);
      expect(count).toBeLessThanOrEqual(16);
      await expect(objects.locator(`img[src="${objectBase}${artIds[index]}.svg"]`)).toHaveCount(count);
      const cells = await images.evaluateAll(elements => elements.map(img => img.style.gridArea));
      expect(new Set(cells).size).toBe(count);
      const numbers = await answers.evaluateAll(buttons => buttons.map(button => button.lastElementChild.textContent));
      await answers.nth(numbers.indexOf(String(count))).tap();
      await expect(page.locator('#correct')).toHaveText(String(index + 1));
      if (artIds[index + 1]) await expectWarm(page, artIds[index + 1]);
      await page.clock.runFor(851);
    }
  });
});
