const { test, expect } = require('@playwright/test');
const { objectArt, sources, observeArt, artState, expectWarm } = require('./count-fast-art-fixture');

const pagePath = '/games/dem-nhanh.html';
const apple = { name: 'quả táo', spots: ['1 / 2', '1 / 3', '1 / 4', '2 / 1'] };
const star = { name: 'ngôi sao', spots: [...apple.spots, '2 / 2'] };

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

async function start(page, { dense = false, beforeStart } = {}) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  // First pick zero with later end-picks gives 16 apples, then four stars.
  // All-zero picks retain the existing 4-apples/5-stars fixture.
  await page.addInitScript(dense => {
    let calls = 0;
    Math.random = () => dense && calls++ > 0 ? .999 : 0;
  }, dense);
  await page.goto(pagePath, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.fonts.ready);
  if (beforeStart) await beforeStart();
  const button = page.getByRole('button', { name: 'Bắt đầu', exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  const { x, y, width, height } = await button.boundingBox();
  // Raw touch, not locator.tap(): don't scroll the board into place as a side effect.
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await page.touchscreen.tap(x + width / 2, y + height / 2);
  else await page.mouse.click(x + width / 2, y + height / 2);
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

async function rememberStimuli(page) {
  await page.locator('#objects').evaluate(el => {
    window.countStableWatch?.disconnect();
    window.countStableNodes = [...el.children];
    window.countStableChanges = 0;
    window.countStableWatch = new MutationObserver(records => { window.countStableChanges += records.length; });
    window.countStableWatch.observe(el, { childList: true, subtree: true, attributes: true });
  });
}

async function expectSameStimuli(page) {
  expect(await page.locator('#objects').evaluate(el => ({
    changes: window.countStableChanges,
    same: window.countStableNodes.length === el.children.length &&
      window.countStableNodes.every((node, i) => node === el.children[i]),
  }))).toEqual({ changes: 0, same: true });
}

const allCells = Array.from({ length: 16 }, (_, index) => `${Math.floor(index / 4) + 1} / ${index % 4 + 1}`);
const fromTop = (name, count) => ({ name, spots: allCells.slice(0, count) });

async function expectSource(page, file, count) {
  const result = await page.locator('#objects > img').evaluateAll(images => images.map(img => [
    new URL(img.currentSrc).pathname.split('/').at(-1), img.complete && img.naturalWidth > 0,
  ]));
  expect(result).toEqual(Array.from({ length: count }, () => [`${file}.svg`, true]));
}

async function advance(page, number) {
  const count = await page.locator('#objects > *').count();
  await answerCount(page, count);
  await page.clock.runFor(850);
  await expect(page.locator('#question-number')).toHaveText(`${number}/10`);
}

for (const [width, height] of [[320, 700], [640, 360], [1560, 918]]) {
  test.describe(`Đếm nhanh art snapshot at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000 });

    test('successful art at 8 seconds cannot repaint the board or its verdict; actual images return on Q6 and Replay', async ({ page }) => {
      const held = deferred();
      const requests = await observeArt(page);
      await page.route(/\/game-objects\/apple\.svg$/, async route => {
        await held.wait;
        await route.continue();
      });

      try {
        await start(page, { dense: true, beforeStart: async () => {
          await expect.poll(() => requests.slice()).toEqual(['apple']);
          expect((await artState(page)).calls).toEqual(['apple']);
        } });
        await expect.poll(() => requests.slice()).toEqual(['apple', 'star']);
        const opening = fromTop(apple.name, 16);
        const centers = await expectOccupied(page, opening, 'fallback');
        await rememberStimuli(page);
        await page.clock.runFor(2_500);
        await expect(page.locator('#timer')).toHaveText('8 giây');
        const pixels = await page.locator('#objects').screenshot();

        const successful = page.waitForResponse(response => objectArt.exec(response.url())?.[1] === 'apple' && response.ok());
        held.release();
        await expectWarm(page, 'apple');
        await (await successful).finished();
        expect(await expectOccupied(page, opening, 'fallback')).toEqual(centers);
        await expectSameStimuli(page);
        expect((await page.locator('#objects').screenshot()).equals(pixels)).toBe(true);
        await expect(page.locator('#timer')).toHaveText('8 giây');

        await answerCount(page, 16);
        await expect(page.locator('#round-status')).toHaveText('Chính xác! +18 điểm.');
        await expect(page.locator('#score')).toHaveText('18');
        await expectWarm(page, 'star');
        await page.clock.runFor(849);
        await expect(page.locator('#question-number')).toHaveText('1/10');
        await expectSameStimuli(page);
        await page.clock.runFor(1);
        await expect(page.locator('#question-number')).toHaveText('2/10');
        await expectOccupied(page, fromTop(star.name, 4), 'loaded');
        await expectSource(page, 'star', 4);
        await expect(page.locator('#timer')).toHaveText('10 giây');

        for (let next = 3; next <= 6; next++) {
          await expectWarm(page, sources[(next - 1) % sources.length]);
          await advance(page, next);
        }
        await expectOccupied(page, fromTop(apple.name, 8), 'loaded');
        await expectSource(page, 'apple', 8);
        await page.locator('#objects').evaluate(el => { window.countWarmApples = [...el.children]; });
        for (let next = 7; next <= 10; next++) await advance(page, next);
        await expectWarm(page, 'strawberry');
        await rememberStimuli(page);
        await answerCount(page, 12);
        await page.clock.runFor(850);
        await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
        await expect(page.locator('#best')).toHaveText('198');
        await expectSameStimuli(page);

        const replay = page.locator('#restart');
        const { x, y, width: w, height: h } = await replay.boundingBox();
        if (width < 1000) await page.touchscreen.tap(x + w / 2, y + h / 2);
        else await page.mouse.click(x + w / 2, y + h / 2);
        await expectOccupied(page, fromTop(apple.name, 3), 'loaded');
        await expectSource(page, 'apple', 3);
        expect(await page.locator('#objects').evaluate(el => [...el.children].every((node, i) =>
          node === window.countWarmApples[i]))).toBe(true);
        const ready = await artState(page);
        expect(ready.rejected).toEqual([]);
        for (const art of sources) {
          expect(ready.calls.filter(source => source === art)).toHaveLength(16);
          expect(ready.decoded.filter(source => source === art)).toHaveLength(16);
        }
        expect(requests.slice().sort()).toEqual(sources.slice().sort());
      } finally {
        held.release();
      }
    });
  });
}

test('Đếm nhanh skips art decoded after a different question started and never swaps that question’s fallback', async ({ page }) => {
  const pending = { apple: deferred(), star: deferred() };
  await observeArt(page);
  await page.route(objectArt, async route => {
    const [, type] = route.request().url().match(objectArt);
    if (pending[type]) await pending[type].wait;
    await route.continue();
  });

  try {
    await start(page);
    await expectOccupied(page, apple, 'fallback');
    await advance(page, 2);
    await expectOccupied(page, star, 'fallback');
    await rememberStimuli(page);
    await page.clock.runFor(1_000);
    await expect(page.locator('#timer')).toHaveText('9 giây');

    pending.apple.release();
    await expectWarm(page, 'apple');
    await expectSameStimuli(page);
    await expectOccupied(page, star, 'fallback');
    pending.star.release();
    await expectWarm(page, 'star');
    await expectSameStimuli(page);
    await expectOccupied(page, star, 'fallback');
    await expect(page.locator('#timer')).toHaveText('9 giây');
    await answerCount(page, star.spots.length);
    await expect(page.locator('#round-status')).toHaveText('Chính xác! +19 điểm.');
    await expect(page.locator('#score')).toHaveText('39');
    await expect(page.locator('#correct')).toHaveText('2');
    await expectSameStimuli(page);
  } finally {
    pending.apple.release();
    pending.star.release();
  }
});

test('Đếm nhanh keeps the complete fallback when one detached copy rejects decoding', async ({ page }) => {
  const requests = await observeArt(page, true);
  await start(page, { beforeStart: async () => {
    await expect.poll(async () => (await artState(page)).rejected).toEqual(['apple']);
    await expect.poll(async () => (await artState(page)).decoded.filter(source => source === 'apple').length).toBe(15);
  } });
  await expectOccupied(page, apple, 'fallback');
  for (let next = 2; next <= 6; next++) await advance(page, next);
  const cells = Array.from({ length: 9 }, (_, index) => allCells[index + 1]);
  await expectOccupied(page, { name: apple.name, spots: cells }, 'fallback');
  expect((await artState(page)).calls.filter(art => art === 'apple')).toHaveLength(16);
  expect(requests.filter(source => source === 'apple')).toEqual(['apple']);
});

test('Đếm nhanh does not rewrite locked feedback or the result when a pending source finally decodes', async ({ page }) => {
  const pending = { apple: deferred(), strawberry: deferred() };
  await observeArt(page);
  await page.route(objectArt, async route => {
    const [, type] = route.request().url().match(objectArt);
    if (pending[type]) await pending[type].wait;
    await route.continue();
  });

  try {
    await start(page);
    await expectOccupied(page, apple, 'fallback');
    await rememberStimuli(page);
    await answerCount(page, 4);
    await page.clock.runFor(400);
    pending.apple.release();
    await expectWarm(page, 'apple');
    await expectSameStimuli(page);
    await expect(page.locator('#round-status')).toHaveText('Chính xác! +20 điểm.');
    await expect(page.locator('#question-number')).toHaveText('1/10');
    await page.clock.runFor(450);
    for (let next = 3; next <= 10; next++) await advance(page, next);
    await expect(page.locator('#objects > img')).toHaveCount(0);
    await expect(page.locator('#objects > svg').first()).toBeVisible();
    await rememberStimuli(page);
    await answerCount(page, await page.locator('#objects > *').count());
    await page.clock.runFor(850);
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'finished');
    await expect(page.locator('#restart')).toBeFocused();
    pending.strawberry.release();
    await expectWarm(page, 'strawberry');
    await expect(page.locator('#restart')).toBeFocused();
    await expect(page.locator('#best')).toHaveText('200');
    await expectSameStimuli(page);
  } finally {
    Object.values(pending).forEach(gate => gate.release());
  }
});
