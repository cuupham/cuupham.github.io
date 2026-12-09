const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const path = '/games/keo-co.html';
const fallbackLean = Math.tan(7 * Math.PI / 180);

test('each original SVG keeps its exact grip and boot outline in both poses', () => {
  const directory = join(__dirname, '../assets/images/games/keo-co/chibi-v1');
  for (const name of ['teal-lead', 'teal-mate', 'clay-lead', 'clay-mate']) {
    const [ready, brace] = ['ready', 'brace'].map(pose => readFileSync(join(directory, `${name}-${pose}.svg`), 'utf8'));
    expect(ready).not.toEqual(brace);
    for (const anchor of ['grip', 'boots']) {
      const path = new RegExp(`data-anchor="${anchor}"[^>]* d="([^"]+)"`);
      expect(path.exec(ready)?.[1]).toBeTruthy();
      expect(path.exec(ready)?.[1]).toEqual(path.exec(brace)?.[1]);
    }
  }
});

async function openGame(page, { paced = false, reduced = false, rivalRandom = 0, fallback = false } = {}) {
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.addInitScript(value => { Math.random = () => value; }, rivalRandom);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  if (fallback) await page.route('**/clay-mate-brace.svg', route => route.abort());
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  if (!fallback) {
    await expect(page.locator('#rope')).toHaveAttribute('data-tug-art', '');
    await expect(page.locator('#rope img[data-tug-pose]')).toHaveCount(8);
  }
  if (paced) await page.locator('#keo-co-mode').selectOption('paced');
}

async function press(page, touch = false, selector = '#pull') {
  const target = await page.locator(selector).evaluate(el => {
    const { left, top, width, height } = el.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
  });
  expect(target.hit).toBe(true);
  if (touch) await page.touchscreen.tap(target.x, target.y);
  else await page.mouse.click(target.x, target.y);
}

function scene(page) {
  return page.evaluate(() => {
    const rect = node => {
      const { left, top, right, bottom, width, height } = node.getBoundingClientRect();
      return { left, top, right, bottom, width, height };
    };
    const court = rect(document.querySelector('.keo-co-court'));
    const rope = rect(document.querySelector('.keo-co-rope'));
    const team = side => {
      const element = document.querySelector(`[data-pull-side="${side}"]`);
      return { box: rect(element), people: [...element.querySelectorAll('i')].map(person => {
        const style = getComputedStyle(person);
        const personRect = rect(person);
        const handOffset = parseFloat(style.transformOrigin.split(' ')[1]);
        const lean = new DOMMatrix(style.transform).c;
        const [ready, brace] = ['ready', 'brace'].map(pose => {
          const image = person.querySelector(`[data-tug-pose="${pose}"]`);
          const appearance = getComputedStyle(image);
          return { shown: appearance.display !== 'none' && !image.hidden,
            loaded: image.complete && image.naturalWidth > 0,
            opacity: Number(appearance.opacity),
            box: rect(image) };
        });
        return { box: personRect, handY: personRect.top + handOffset, lean, ready, brace,
          moving: person.getAnimations().some(animation => animation.playState === 'running') };
      }) };
    };
    return {
      court, rope, ribbonX: rope.left + rope.width / 2,
      player: team('player'), rival: team('rival'),
      control: rect(document.querySelector('#pull')),
      shift: parseFloat(document.querySelector('#rope').style.getPropertyValue('--rope-shift')),
      scroll: scrollY,
    };
  });
}

function assertGripAndBounds(state) {
  const centerY = (state.rope.top + state.rope.bottom) / 2;
  for (const side of ['player', 'rival']) {
    for (const person of state[side].people) {
      expect(person.handY).toBeCloseTo(centerY, 0);
      if (person.ready.shown) {
        expect(person.brace.shown && person.ready.loaded && person.brace.loaded).toBe(true);
        expect(person.ready.box).toEqual(person.brace.box);
        expect(person.lean).toBe(0);
      }
      expect(person.box.left).toBeGreaterThanOrEqual(state.court.left - .5);
      expect(person.box.right).toBeLessThanOrEqual(state.court.right + .5);
      expect(person.box.top).toBeGreaterThanOrEqual(state.court.top - .5);
      expect(person.box.bottom).toBeLessThanOrEqual(state.court.bottom + .5);
    }
  }
}

function assertTracksRope(before, after) {
  const displacement = after.ribbonX - before.ribbonX;
  expect(after.player.box.left - before.player.box.left).toBeCloseTo(displacement, 0);
  expect(after.rival.box.left - before.rival.box.left).toBeCloseTo(displacement, 0);
  expect(after.control.left).toBeCloseTo(before.control.left, 0);
  expect(after.control.top).toBeCloseTo(before.control.top, 0);
}

async function waitForBrace(page, side, fallback = false) {
  // Game time is pinned; the rendering engine changes pose on the real timeline.
  await expect.poll(async () => (await scene(page))[side].people.some(person =>
    fallback ? person.lean > .22 : person.brace.opacity === 1 && person.ready.opacity === 0),
  { intervals: [10, 16, 20], timeout: 1200 }).toBe(true);
  return scene(page);
}

async function waitForRest(page, side) {
  await expect.poll(async () => (await scene(page))[side].people.every(person => !person.moving),
    { intervals: [20, 35, 50], timeout: 1200 }).toBe(true);
}

async function waitForDestination(page) {
  await expect.poll(async () => {
    const state = await scene(page);
    return Math.abs(state.ribbonX - (state.court.left + state.court.width * (.5 + state.shift / 100)));
  }, { intervals: [16, 30, 42], timeout: 1200 }).toBeLessThan(.4);
  return scene(page);
}

for (const [width, height, colorScheme] of [[1560, 918, 'dark'], [390, 844, 'light'], [844, 390, 'light'], [320, 700, 'dark'], [640, 360, 'dark']]) {
  const touch = width < 1000;
  test.describe(`Kéo co classic motion ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme });

    test('real pull and CPU tick visibly brace the correct athletes while both teams track the rope', async ({ page }) => {
      await openGame(page);
      await press(page, touch);
      const center = await scene(page);
      assertGripAndBounds(center);
      expect(center.player.people[0].brace.opacity).toBe(0);
      expect(center.rival.people[0].brace.opacity).toBe(0);
      await press(page, touch);
      const playerPull = await waitForBrace(page, 'player');
      expect(playerPull.rival.people[0].brace.opacity).toBe(0);
      assertGripAndBounds(playerPull);

      const left = await waitForDestination(page);
      expect(left.ribbonX).toBeLessThan(center.ribbonX - 4);
      assertTracksRope(center, left);
      await waitForRest(page, 'player');

      await page.clock.runFor(249);
      expect((await scene(page)).rival.people[0].moving).toBe(false);
      await page.clock.runFor(1); // The original idle rival pull time.
      const rivalPull = await waitForBrace(page, 'rival');
      expect(rivalPull.player.people[0].brace.opacity).toBe(0);
      assertGripAndBounds(rivalPull);
      const right = await waitForDestination(page);
      expect(right.ribbonX).toBeGreaterThan(left.ribbonX + 1);
      assertTracksRope(left, right);
      expect(right.scroll).toBe(0);
    });
  });
}

test.describe('Kéo co paced motion', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('actual repeats animate, cooldown stops new player poses, and 10s plus replay reset remain exact', async ({ page }) => {
    await openGame(page, { paced: true });
    await press(page, true);
    const center = await scene(page);
    await press(page, true);
    await waitForBrace(page, 'player');
    const first = await waitForDestination(page);
    expect(first.ribbonX).toBeLessThan(center.ribbonX);
    assertTracksRope(center, first);

    await waitForRest(page, 'player');
    await page.clock.runFor(399);
    expect((await scene(page)).player.people[0].moving).toBe(false);
    await page.clock.runFor(1);
    const secondPulse = await waitForBrace(page, 'player');
    expect(secondPulse.shift).toBeLessThan(first.shift);
    assertGripAndBounds(secondPulse);

    for (let repeat = 3; repeat <= 5; repeat++) {
      await waitForRest(page, 'player');
      await page.clock.runFor(400);
      assertGripAndBounds(await waitForBrace(page, 'player'));
    }
    await page.clock.runFor(100);
    await expect(page.locator('#pace-status')).toHaveText('Đang hồi sức…');
    await waitForRest(page, 'player');
    const recovery = await scene(page);
    await press(page, true); // Pressing during recovery does not fake a tug.
    expect((await scene(page)).player.people.every(person => !person.moving)).toBe(true);
    expect((await scene(page)).shift).toBe(recovery.shift);

    await page.clock.runFor(8299);
    await expect(page.locator('#time')).toHaveText('1 giây');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
    await page.clock.runFor(1);
    await expect(page.locator('#time')).toHaveText('0 giây');
    await expect(page.locator('#pull')).toHaveText('Hiệp tiếp theo');
    const final = await scene(page);
    for (const side of ['player', 'rival']) {
      expect(final[side].people.every(person => !person.moving)).toBe(true);
    }

    await press(page, true, '#restart-match');
    const restart = await scene(page);
    expect(restart.ribbonX).toBeCloseTo(center.ribbonX, 0);
    expect(restart.player.box.left).toBeCloseTo(center.player.box.left, 0);
    expect(restart.rival.box.left).toBeCloseTo(center.rival.box.left, 0);
    expect(restart.player.people[0].brace.opacity).toBe(0);
    await expect(page.locator('#pace-status')).toHaveText('Sẵn sàng kéo.');
    await expect(page.locator('#time')).toHaveText('10 giây');
    await expect(page.locator('#round')).toHaveText('1/3');
  });
});

test.describe('Kéo co motion limits and reduced motion', () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });

  test('rapid real inputs keep bracing at the strongest lead without clipping', async ({ page }) => {
    await openGame(page);
    await press(page, true);
    const center = await scene(page);
    const pull = await page.locator('#pull').boundingBox();
    for (let i = 0; i < 30; i++) await page.touchscreen.tap(pull.x + pull.width / 2, pull.y + pull.height / 2);
    const leaned = await waitForBrace(page, 'player');
    const left = await waitForDestination(page);
    expect(left.shift).toBeLessThan(-14);
    expect(left.shift).toBeGreaterThan(-16);
    assertGripAndBounds(leaned);
    assertGripAndBounds(left);
    assertTracksRope(center, left);
  });

  test('one unavailable portrait preserves the complete lightweight fallback', async ({ page }) => {
    await openGame(page, { fallback: true });
    await expect(page.locator('#rope')).not.toHaveAttribute('data-tug-art');
    await press(page, true);
    const center = await scene(page);
    for (const side of ['player', 'rival']) {
      expect(center[side].people.every(person => !person.ready.shown && !person.brace.shown)).toBe(true);
      expect(center[side].people[0].lean).toBeCloseTo(fallbackLean, 2);
    }
    await press(page, true);
    assertGripAndBounds(await waitForBrace(page, 'player', true));
    const left = await waitForDestination(page);
    expect(left.ribbonX).toBeLessThan(center.ribbonX);
    assertTracksRope(center, left);
  });

  test('switching to reduced motion during a real tug cancels both poses immediately', async ({ page }) => {
    await openGame(page);
    await press(page, true);
    await press(page, true);
    await waitForBrace(page, 'player');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('#rope')).not.toHaveAttribute('data-moving');
    const stop = await scene(page);
    for (const side of ['player', 'rival']) {
      expect(stop[side].people.every(person => !person.moving && person.brace.opacity === 0)).toBe(true);
    }
    expect(stop.shift).toBeLessThan(0);
  });

  test('reduced motion shows lead immediately without dancing or clipping', async ({ page }) => {
    await openGame(page, { reduced: true, rivalRandom: .999 });
    await press(page, true);
    const center = await scene(page);
    await press(page, true);
    const left = await scene(page);
    expect(left.ribbonX).toBeLessThan(center.ribbonX);
    assertTracksRope(center, left);
    await page.clock.fastForward(9900);
    const right = await scene(page);
    expect(right.shift).toBeGreaterThan(14);
    expect(right.shift).toBeLessThan(16);
    for (const side of ['player', 'rival']) {
      expect(right[side].people.every(person => !person.moving)).toBe(true);
      expect(right[side].people[0].brace.opacity).toBe(0);
    }
    assertGripAndBounds(right);
    assertTracksRope(center, right);
  });
});
