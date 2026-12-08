const { test, expect } = require('@playwright/test');

const pagePath = '/games/nho-hinh.html';
const bestKey = 'tobirift:nho-hinh:best';
const assetUrl = /\/assets\/images\/games\/game-objects\/([a-z-]+)\.svg(?:\?.*)?$/;
const ids = ['apple', 'butterfly', 'car', 'flower', 'heart', 'moon', 'star', 'sun'];
const labels = ['Bông hoa', 'Chiếc xe', 'Con bướm', 'Mặt trời', 'Mặt trăng', 'Ngôi sao', 'Quả táo', 'Trái tim'];

const board = page => page.locator('#board');
const tiles = page => board(page).locator('button');

async function open(page, waitUntil = 'load') {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.addInitScript(() => { Math.random = () => .15; });
  await page.goto(pagePath, { waitUntil });
}

async function expectFaceDown(page, count = 16) {
  const cards = tiles(page);
  await expect(board(page).locator('button[data-state="down"]')).toHaveCount(count);
  const labelsHidden = await cards.evaluateAll(items => items.every((item, index) =>
    item.dataset.state !== 'down' ||
      (item.getAttribute('aria-label') === `Ô ${index + 1}: đang úp` && !item.hasChildNodes())));
  expect(labelsHidden).toBe(true);
}

async function expectFallbackPreview(page) {
  await expect(board(page)).toHaveAttribute('data-phase', 'preview');
  await expect(tiles(page).locator('img')).toHaveCount(0);
  const faces = tiles(page).locator('svg.nho-hinh-fallback');
  await expect(faces).toHaveCount(16);
  const art = await faces.evaluateAll(items => items.map(svg => ({
    label: svg.parentElement.getAttribute('aria-label').replace(/^Ô \d+: /, ''),
    path: svg.querySelector('path').getAttribute('d'),
    hidden: svg.getAttribute('aria-hidden'),
    drawn: (() => {
      const shape = svg.querySelector('path');
      const rect = shape.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 &&
        getComputedStyle(shape).visibility === 'visible' && getComputedStyle(shape).fill !== 'none';
    })(),
  })));
  expect(art.every(face => face.drawn && face.hidden === 'true')).toBe(true);
  const byName = new Map(labels.map(label => [label, []]));
  art.forEach(({ label, path }) => byName.get(label).push(path));
  expect([...byName.values()].every(paths => paths.length === 2 && paths[0] === paths[1])).toBe(true);
  expect(new Set(art.map(face => face.path)).size).toBe(8);
  return art;
}

async function playPreviewToEnd(page) {
  await page.clock.runFor(4_999);
  await expect(board(page)).toHaveAttribute('data-phase', 'preview');
  await expect(tiles(page).locator('svg.nho-hinh-fallback')).toHaveCount(16);
  await page.clock.runFor(1);
  await expect(board(page)).toHaveAttribute('data-phase', 'playing');
  await expect(page.locator('#time')).toHaveText('90 giây');
  await expectFaceDown(page);
  await expect(board(page).locator('button[tabindex="0"]')).toHaveCount(1);
}

function partnerOf(art, index) {
  return art.findIndex(({ path }, other) => index !== other && art[index].path === path);
}

async function expectPair(page, first, second, art) {
  for (const index of [first, second]) {
    const card = tiles(page).nth(index);
    await expect(card).toHaveAccessibleName(`Ô ${index + 1}: ${art[index].label}, đã ghép`);
    await expect(card.locator('svg path')).toHaveAttribute('d', art[index].path);
  }
  await expect(page.locator('#score')).toHaveText('10');
  await expect(page.locator('#pairs')).toHaveText('1/8');
  await expect(page.locator('#best')).toHaveText('10');
  await expectFaceDown(page, 14);
}

for (const failure of ['one', 'all']) {
  test.describe(`Nhớ hình on a dark touch screen with ${failure} blocked asset(s)`, () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: 'dark' });

    test('shows sixteen distinguishable shapes on Start and keeps the chosen pair playable', async ({ page }) => {
      const failed = new Set();
      await page.route(assetUrl, async route => {
        const [, id] = route.request().url().match(assetUrl);
        if (failure === 'all' || id === 'sun') {
          failed.add(id);
          await route.abort();
        } else {
          await route.continue();
        }
      });

      await open(page);
      await expectFaceDown(page);
      await page.getByRole('button', { name: 'Bắt đầu', exact: true }).tap();
      const art = await expectFallbackPreview(page);
      await expect.poll(() => [...failed].sort()).toEqual(failure === 'all' ? ids : ['sun']);
      await playPreviewToEnd(page);

      const other = partnerOf(art, 0);
      expect(other).toBeGreaterThan(0);
      await tiles(page).first().tap();
      await expect(tiles(page).first()).toHaveAccessibleName(`Ô 1: ${art[0].label}`);
      await expectFaceDown(page, 15);
      await tiles(page).nth(other).tap();
      await expectPair(page, 0, other, art);
    });
  });
}

test.describe('Nhớ hình at desktop size', () => {
  test.use({ viewport: { width: 1560, height: 918 } });

  test('never swaps late art during the round, but uses the decoded originals on replay', async ({ page }) => {
    let release;
    const waitingForRelease = new Promise(resolve => { release = resolve; });
    const requested = new Set();
    await page.route(assetUrl, async route => {
      requested.add(route.request().url().match(assetUrl)[1]);
      await waitingForRelease;
      await route.continue();
    });
    await page.addInitScript(() => {
      // Observe actual native decoding, without forcing success or changing
      // game state, before asserting what a later round chooses.
      const decode = HTMLImageElement.prototype.decode;
      window.memoryDecoded = [];
      HTMLImageElement.prototype.decode = async function () {
        await decode.call(this);
        if (new URL(this.src).pathname.includes('/game-objects/')) window.memoryDecoded.push(this.src);
      };
    });

    try {
      await open(page, 'domcontentloaded');
      await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
      const art = await expectFallbackPreview(page);
      await expect.poll(() => [...requested].sort()).toEqual(ids);
      await playPreviewToEnd(page);

      await expect(tiles(page).first()).toBeFocused();
      await page.keyboard.press('ArrowRight');
      const first = 1;
      await expect(tiles(page).nth(first)).toBeFocused();
      await page.keyboard.press('Space');
      await expect(tiles(page).nth(first).locator('svg path')).toHaveAttribute('d', art[first].path);

      release();
      await expect.poll(() => page.evaluate(() => window.memoryDecoded.length)).toBeGreaterThanOrEqual(16);
      await expect(tiles(page).locator('img')).toHaveCount(0);
      await expect(tiles(page).nth(first).locator('svg path')).toHaveAttribute('d', art[first].path);
      await expectFaceDown(page, 15);

      const second = partnerOf(art, first);
      const rowDelta = Math.floor(second / 4) - Math.floor(first / 4);
      const columnDelta = second % 4 - first % 4;
      for (let step = 0; step < Math.abs(rowDelta); step++) {
        await page.keyboard.press(rowDelta < 0 ? 'ArrowUp' : 'ArrowDown');
      }
      for (let step = 0; step < Math.abs(columnDelta); step++) {
        await page.keyboard.press(columnDelta < 0 ? 'ArrowLeft' : 'ArrowRight');
      }
      await expect(tiles(page).nth(second)).toBeFocused();
      await page.keyboard.press('Enter');
      await expectPair(page, first, second, art);

      await page.clock.runFor(1_000);
      await expect(page.locator('#time')).toHaveText('89 giây');
      await page.clock.fastForward(89_000);
      await expect(board(page)).toHaveAttribute('data-phase', 'finished');
      await expect(page.locator('#time')).toHaveText('0 giây');
      expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('10');

      await page.locator('#restart').click();
      await expect(board(page)).toHaveAttribute('data-phase', 'preview');
      const images = tiles(page).locator('img');
      await expect(images).toHaveCount(16);
      await expect(tiles(page).locator('svg')).toHaveCount(0);
      const artSources = await images.evaluateAll(items => items.map(image => ({
        id: new URL(image.src).pathname.split('/').pop(),
        decoded: image.complete && image.naturalWidth > 0,
      })));
      expect(artSources.every(image => image.decoded)).toBe(true);
      expect(artSources.map(image => image.id).sort()).toEqual(
        ids.flatMap(id => [id + '.svg', id + '.svg']).sort());
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('10');
    } finally {
      release();
    }
  });
});
