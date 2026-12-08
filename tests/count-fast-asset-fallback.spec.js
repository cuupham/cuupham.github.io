const { test, expect } = require('@playwright/test');

const pagePath = '/games/dem-nhanh.html';
const objectArt = /\/assets\/images\/games\/game-objects\/([a-z-]+)\.svg(?:\?.*)?$/;
const apple = { name: 'quả táo', spots: ['1 / 2', '1 / 3', '1 / 4', '2 / 1'] };
const star = { name: 'ngôi sao', spots: [...apple.spots, '2 / 2'] };

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

async function start(page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  // Fisher–Yates with a zero pick gives four apples then five stars at fixed distinct spots.
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto(pagePath, { waitUntil: 'domcontentloaded' });
  const button = page.getByRole('button', { name: 'Bắt đầu', exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  const { x, y, width, height } = await button.boundingBox();
  // Raw touch, not locator.tap(): don't scroll the board into place as a side effect.
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await expect(page.locator('#timer')).toHaveText('10 giây');
  await expect(page.locator('#question-number')).toHaveText('1/10');
}

async function expectOccupied(page, { name, spots }, kind) {
  const objects = page.locator('#objects');
  await expect(objects).toHaveAccessibleName('Có bao nhiêu ' + name + '?');
  const occupied = objects.locator(':scope > *');
  const fallback = objects.locator(':scope > svg.dem-nhanh-object-fallback');
  const images = objects.locator(':scope > img');
  await expect(occupied).toHaveCount(spots.length);
  await expect(objects.getByRole('img', { name, exact: true })).toHaveCount(spots.length);
  await expect(fallback).toHaveCount(kind === 'fallback' ? spots.length : 0);
  await expect(images).toHaveCount(kind === 'loaded' ? spots.length : 0);
  await expect(objects).toBeInViewport({ ratio: 1 });
  const geometry = await occupied.evaluateAll(children => children.map(object => {
    const rect = object.getBoundingClientRect();
    return {
      spot: object.style.gridArea,
      center: [rect.x + rect.width / 2, rect.y + rect.height / 2].join(','),
      visible: rect.width > 0 && rect.height > 0 &&
        getComputedStyle(object).visibility === 'visible' && Number(getComputedStyle(object).opacity) > 0,
      drawable: object instanceof SVGElement
        ? Array.from(object.querySelectorAll('path, circle, ellipse, rect, polygon')).some(shape => {
          const box = shape.getBBox();
          return box.width > 0 && box.height > 0 &&
            (getComputedStyle(shape).fill !== 'none' || getComputedStyle(shape).stroke !== 'none');
        })
        : object.complete && object.naturalWidth > 0,
    };
  }));
  expect(geometry.map(object => object.spot)).toEqual(spots);
  expect(new Set(geometry.map(object => object.center)).size).toBe(spots.length);
  expect(geometry.every(object => object.visible && object.drawable)).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  return geometry.map(object => object.center);
}

async function answerCount(page, count) {
  const choice = page.locator('#answers').getByRole('button', { name: String(count), exact: true });
  await expect(choice).toBeEnabled();
  await page.keyboard.press(await choice.getAttribute('aria-keyshortcuts'));
}

function deferred() {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  return { wait, release };
}

test('Đếm nhanh stays countable and keeps scoring and timing when every SVG request fails', async ({ page }) => {
  const aborted = new Set();
  await page.route(objectArt, async route => {
    aborted.add(new URL(route.request().url()).pathname);
    await route.abort();
  });

  await start(page);
  await expectOccupied(page, apple, 'fallback');
  const appleOutline = await page.locator('#objects > svg path').first().getAttribute('d');
  await expect.poll(() => [...aborted].some(path => path.endsWith('/apple.svg'))).toBe(true);

  await page.clock.runFor(2_000);
  await expect(page.locator('#timer')).toHaveText('8 giây');
  await answerCount(page, apple.spots.length);
  await expect(page.locator('#round-status')).toHaveText('Chính xác! +18 điểm.');
  await expect(page.locator('#score')).toHaveText('18');
  await expect(page.locator('#correct')).toHaveText('1');

  await page.clock.runFor(849);
  await expect(page.locator('#question-number')).toHaveText('1/10');
  await page.clock.runFor(1);
  await expect(page.locator('#question-number')).toHaveText('2/10');
  await expect(page.locator('#timer')).toHaveText('10 giây');
  await expectOccupied(page, star, 'fallback');
  const starOutline = await page.locator('#objects > svg path').first().getAttribute('d');
  expect(starOutline).not.toBe(appleOutline);

  await page.clock.runFor(9_999);
  await expect(page.locator('#timer')).toHaveText('1 giây');
  await expect(page.locator('#answers').getByRole('button', { name: '5', exact: true })).toBeEnabled();
  await page.clock.runFor(1);
  await expect(page.locator('#timer')).toHaveText('0 giây');
  await expect(page.locator('#round-status')).toHaveText('Hết giờ! Đáp án đúng là 5.');
  await expect(page.locator('#answers').getByRole('button', { name: '5', exact: true })).toBeDisabled();
  await expect(page.locator('#score')).toHaveText('18');
  await expect(page.locator('#correct')).toHaveText('1');
});

test('Đếm nhanh ignores art from the previous question and replaces current silhouettes in the same slots', async ({ page }) => {
  const pending = { apple: deferred(), star: deferred() };
  const requested = new Set();
  await page.route(objectArt, async route => {
    const [, type] = route.request().url().match(objectArt);
    requested.add(type);
    if (pending[type]) await pending[type].wait;
    await route.continue();
  });

  try {
    await start(page);
    await expectOccupied(page, apple, 'fallback');
    await expect.poll(() => requested.has('apple')).toBe(true);
    await answerCount(page, apple.spots.length);
    await expect(page.locator('#score')).toHaveText('20');
    await page.clock.runFor(850);
    await expect(page.locator('#question-number')).toHaveText('2/10');
    const starCenters = await expectOccupied(page, star, 'fallback');
    await expect.poll(() => requested.has('star')).toBe(true);
    await page.clock.runFor(1_000);
    await expect(page.locator('#timer')).toHaveText('9 giây');

    const staleApple = page.waitForResponse(response => objectArt.exec(response.url())?.[1] === 'apple' && response.ok());
    pending.apple.release();
    await (await staleApple).finished();
    await expectOccupied(page, star, 'fallback');
    await expect(page.locator('#objects').getByRole('img', { name: apple.name, exact: true })).toHaveCount(0);

    const currentStar = page.waitForResponse(response => objectArt.exec(response.url())?.[1] === 'star' && response.ok());
    pending.star.release();
    await (await currentStar).finished();
    expect(await expectOccupied(page, star, 'loaded')).toEqual(starCenters);
    const sources = await page.locator('#objects > img').evaluateAll(images =>
      images.map(image => new URL(image.currentSrc).pathname.split('/').pop()));
    expect(sources).toEqual(Array(star.spots.length).fill('star.svg'));
    await expect(page.locator('#timer')).toHaveText('9 giây');
    await answerCount(page, star.spots.length);
    await expect(page.locator('#round-status')).toHaveText('Chính xác! +19 điểm.');
    await expect(page.locator('#score')).toHaveText('39');
    await expect(page.locator('#correct')).toHaveText('2');
  } finally {
    pending.apple.release();
    pending.star.release();
  }
});
