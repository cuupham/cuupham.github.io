const { test, expect } = require('@playwright/test');
const { readFileSync, readdirSync } = require('node:fs');
const { resolve } = require('node:path');

const foodPage = '/games/doan-mon-an.html';
const artDir = '/assets/images/games/doan-mon-an/';
const dishes = [...readFileSync(resolve(__dirname, '../src/pages/doan-mon-an.js'), 'utf8')
  .matchAll(/name: '([^']+)', art: '([\w-]+)'/g)];

function assertEqualSizes(rects) {
  expect(rects).toHaveLength(4);
  for (const rect of rects) {
    expect(Math.abs(rect.width - rects[0].width)).toBeLessThanOrEqual(1);
    expect(Math.abs(rect.height - rects[0].height)).toBeLessThanOrEqual(1);
  }
}

async function startQuiz(page, route) {
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem('tobirift-theme', 'dark');
    Math.random = () => 0;
  });
  await page.goto(route);
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
}

async function assertArtMatchesChoices(page) {
  const images = page.locator('#answers .quiz-answer-image');
  await expect(images).toHaveCount(4);
  await expect.poll(() => images.evaluateAll(nodes => nodes.every(node => node.complete && node.naturalWidth > 0))).toBe(true);

  const names = [];
  const urls = [];
  for (const image of await images.all()) {
    const src = await image.getAttribute('src');
    const dish = dishes.find(record => src === `${artDir}${record[2]}.svg`);
    expect(dish).toBeTruthy();
    await expect(page.getByRole('button', { name: dish[1], exact: true }).locator('img')).toHaveAttribute('src', src);
    await expect(image).toHaveAttribute('alt', '');
    names.push(dish[1]);
    urls.push(src);
  }
  expect(new Set(names).size).toBe(4);
  return urls;
}

test('Đoán món ăn: dark desktop uses the width and shows four matching, equal illustrations', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await startQuiz(page, foodPage);
  const playArea = await page.locator('#play-area').boundingBox();
  expect(playArea.width).toBeGreaterThanOrEqual(1000);
  const boxes = await page.locator('#answers button').evaluateAll(nodes =>
    nodes.map(element => ({ width: element.offsetWidth, height: element.offsetHeight, top: element.offsetTop, left: element.offsetLeft })));
  assertEqualSizes(boxes);
  expect(boxes.map(box => box.top)).toEqual([boxes[0].top, boxes[0].top, boxes[2].top, boxes[2].top]);
  expect(boxes.map(box => box.left)).toEqual([boxes[0].left, boxes[1].left, boxes[0].left, boxes[1].left]);
  expect(boxes[2].top).toBeGreaterThan(boxes[0].top);
  expect(boxes[1].left).toBeGreaterThan(boxes[0].left);
  expect(boxes[0].width).toBeGreaterThanOrEqual(200);
  await expect(page.locator('#answers button').last()).toBeInViewport({ ratio: 0.95 });
  const firstRound = await assertArtMatchesChoices(page);

  await page.keyboard.press('4');
  await expect(page.locator('#game-status')).toContainText('Chính xác');
  await page.clock.fastForward(1_350);
  await expect(page.locator('#round')).toHaveText('2/10');
  expect(await assertArtMatchesChoices(page)).not.toEqual(firstRound);
});

test.describe('Touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 700 } });
  test('Đoán món ăn: 320px touch layout shows equal full-card targets and loads every local asset', async ({ page, request }) => {
    await startQuiz(page, foodPage);
    const answers = page.locator('#answers button');
    const boxes = await answers.evaluateAll(nodes =>
      nodes.map(element => ({ width: element.offsetWidth, height: element.offsetHeight, top: element.offsetTop })));
    assertEqualSizes(boxes);
    expect(new Set(boxes.map(box => box.top)).size).toBe(2);
    expect(boxes[0].width).toBeGreaterThanOrEqual(44);
    expect(boxes[0].height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await assertArtMatchesChoices(page);
    await answers.first().tap();
    await expect(page.locator('#game-status')).toContainText('Chưa đúng');
    await expect(answers.first()).toHaveAttribute('data-wrong', '');
    await page.clock.fastForward(1_350);
    await expect(page.locator('#round')).toHaveText('2/10');

    const art = readdirSync(resolve(__dirname, '..', `.${artDir}`)).sort();
    expect(art).toEqual(dishes.map(([, , slug]) => `${slug}.svg`).sort());
    const assets = await Promise.all(art.map(filename => request.get(artDir + filename)));
    for (const asset of assets) {
      expect(asset.ok()).toBe(true);
      expect(asset.headers()['content-type']).toContain('image/svg+xml');
    }
  });
});

test('Đoán quốc gia: opening HUD shares label/value baselines at desktop size', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/games/doan-quoc-gia.html');
  await expect(page.getByRole('button', { name: 'Bắt đầu', exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const hud = await page.locator('.hud .stat-chip').evaluateAll(nodes => nodes.map(node => ({
    width: node.offsetWidth,
    height: node.offsetHeight,
    outputTop: node.querySelector('output').getBoundingClientRect().top,
  })));
  assertEqualSizes(hud);
  expect(new Set(hud.map(item => Math.round(item.outputTop))).size).toBe(1);
  expect((await page.locator('#play-area').boundingBox()).width).toBeGreaterThanOrEqual(1000);
  const start = await page.locator('#start').boundingBox();
  const panel = await page.locator('.overlay-panel').boundingBox();
  expect(Math.abs(start.x + start.width / 2 - (panel.x + panel.width / 2))).toBeLessThan(2);
  expect(start.height).toBeGreaterThanOrEqual(44);
  await expect(page.locator('[data-game-overlay]').getByRole('button')).toHaveCount(1);
});

test('slow next-round illustration does not display the previous dish under a new name', async ({ page }) => {
  await startQuiz(page, foodPage);
  await assertArtMatchesChoices(page);
  await page.locator('#answers button').evaluateAll(buttons => {
    for (const button of buttons) button.oldOptionImage = button.querySelector('img');
    Math.random = () => .9; // Force at least one previously unseen option.
  });

  let releaseImages;
  const blocked = new Promise(resolve => { releaseImages = resolve; });
  await page.route(`**${artDir}*.svg`, async route => {
    await blocked;
    await route.continue();
  });
  try {
    await page.keyboard.press('4');
    await page.clock.fastForward(1_350);
    await expect(page.locator('#round')).toHaveText('2/10');
    const replacements = await page.locator('#answers button').evaluateAll(buttons => buttons
      .filter(button => button.oldOptionImage.getAttribute('src') !== button.querySelector('img').getAttribute('src'))
      .map(button => ({
        oldImageRemoved: !button.oldOptionImage.isConnected,
        imageStillLoading: button.querySelector('img').naturalWidth === 0,
      })));
    expect(replacements.length).toBeGreaterThan(0);
    expect(replacements.every(item => item.oldImageRemoved)).toBe(true);
    expect(replacements.some(item => item.imageStillLoading)).toBe(true);
  } finally {
    releaseImages();
  }
  await assertArtMatchesChoices(page);
});
