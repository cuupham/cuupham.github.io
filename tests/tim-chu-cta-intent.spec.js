const { test, expect } = require('@playwright/test');

const lastPlayedKey = 'tobirift-tim-chu-last-played';
const currentBestKey = 'tobirift:tim-chu:three-stage:best';
const legacyBestKey = 'tobirift:tim-chu:best';
const gridSelector = '#letter-grid';

async function open(page) {
  await page.addInitScript(({ lastPlayedKey, legacyBestKey }) => {
    let seed = 238805;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
    localStorage.setItem(legacyBestKey, '777');
    window.actionEvents = [];
    window.playRecords = [];
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
      window.addEventListener(type, event => {
        if (event.target.closest('.tim-chu-game')) window.actionEvents.push(event);
      }, true);
    }
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === lastPlayedKey) window.playRecords.push(value);
      return setItem.call(this, key, value);
    };
  }, { lastPlayedKey, legacyBestKey });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto('/games/tim-chu.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await expect(page.locator('main')).toHaveCSS('transform', 'none');
}

function cell(page, index) {
  return page.locator(`${gridSelector} [data-index="${index}"]`);
}

async function point(locator) {
  return locator.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    return { x, y, hit: element.contains(document.elementFromPoint(x, y)) };
  });
}

async function tap(page, locator) {
  const { x, y, hit } = await point(locator);
  expect(hit).toBe(true);
  await page.touchscreen.tap(x, y);
  return { x, y };
}

async function trackStart(page) {
  await page.evaluate(() => { window.actionEvents.length = 0; });
}

async function events(page) {
  return page.evaluate(() => window.actionEvents.map(event => ({
    type: event.type, target: event.target.dataset.index ?? event.target.id,
    trusted: event.isTrusted, pointer: event.pointerType, id: event.pointerId, detail: event.detail,
    canceled: event.defaultPrevented,
  })));
}

async function records(page) {
  return page.evaluate(() => window.playRecords.length);
}

async function hitAt(page, { x, y }) {
  return page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, { x, y });
}

async function paths(page) {
  const labels = await page.locator('#word-list li').allTextContents();
  const letters = await page.locator(`${gridSelector} button`).allTextContents();
  const size = 8;
  return labels.map(label => {
    const word = Array.from(label.toLocaleUpperCase('vi').replace(/\s/gu, '').normalize('NFC'));
    for (let start = 0; start < letters.length; start++) {
      for (const dr of [-1, 0, 1]) {
        for (const dc of [-1, 0, 1]) {
          if (!dr && !dc) continue;
          const coords = word.map((_, i) => [Math.floor(start / size) + i * dr, start % size + i * dc]);
          if (coords.every(([r, c], i) => r >= 0 && r < size && c >= 0 && c < size && letters[r * size + c] === word[i])) {
            return { label, indexes: coords.map(([r, c]) => r * size + c) };
          }
        }
      }
    }
    throw new Error(`No seeded path for '${label}'`);
  });
}

for (const [width, height] of [[568, 320], [640, 360]]) {
  test.describe(`Tìm chữ CTA intent ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

    test('the last Dưa hấu touch stays on the completed board until a fresh tap', async ({ page }) => {
      await open(page);
      const start = page.locator('#start');
      const overlay = page.locator('#game-overlay');
      await tap(page, start);
      expect(await records(page)).toBe(1);
      await expect(page.locator('#time-left')).toHaveText('1:15');
      const pathsByWord = await paths(page);
      const lastWord = pathsByWord.find(({ label }) => label === 'Dưa hấu');
      expect(lastWord.indexes.at(-1)).toBe(45);
      for (const word of pathsByWord.filter(word => word !== lastWord)) {
        await tap(page, cell(page, word.indexes[0]));
        await tap(page, cell(page, word.indexes.at(-1)));
      }
      await expect(page.locator('#score')).toHaveText('200');
      await page.clock.runFor(1000);
      await tap(page, cell(page, lastWord.indexes[0]));
      await trackStart(page);
      const lastPoint = await tap(page, cell(page, 45));
      const finalGesture = await events(page);
      const bareNextClick = finalGesture.find(event => event.type === 'click' && event.target === 'start');
      expect(finalGesture[0]).toMatchObject({ type: 'pointerdown', target: '45', trusted: true, pointer: 'touch' });
      expect(bareNextClick).toMatchObject({ trusted: true, pointer: 'touch', detail: 1, canceled: true });
      expect(finalGesture.filter(event => event.type === 'pointerdown' && event.target === 'start')).toHaveLength(0);
      await expect(overlay).toHaveAttribute('data-game-state', 'between');
      await expect(page.locator('#round')).toHaveText('1/3');
      await expect(page.locator('#score')).toHaveText('374');
      await expect(page.locator('#time-left')).toHaveText('1:14');
      await expect(start).toBeFocused();
      expect(await records(page)).toBe(1);
      expect(await hitAt(page, lastPoint)).toBe('start');

      // Same coordinates immediately, but now with a genuinely fresh press.
      await trackStart(page);
      await page.touchscreen.tap(lastPoint.x, lastPoint.y);
      await expect(overlay).toHaveAttribute('data-game-state', 'playing');
      await expect(page.locator('#round')).toHaveText('2/3');
      await expect(page.locator('#time-left')).toHaveText('1:35');
      await expect(page.locator('#score')).toHaveText('374');
      const fresh = await events(page);
      const down = fresh.find(event => event.type === 'pointerdown');
      const click = fresh.find(event => event.type === 'click');
      expect(down).toMatchObject({ target: 'start', trusted: true, pointer: 'touch' });
      expect(click).toMatchObject({ target: 'start', trusted: true, pointer: 'touch', id: down.id, canceled: false });
      expect(await records(page)).toBe(2);
      expect(await page.evaluate(key => localStorage.getItem(key), currentBestKey)).toBe('374');
    });
  });
}

async function touchEvent(session, type, coordinate) {
  await session.send('Input.dispatchTouchEvent', { type, touchPoints: coordinate ? [coordinate] : [] });
}

async function drag(page, session, from, to) {
  const start = await point(cell(page, from));
  const end = await point(cell(page, to));
  expect(start.hit && end.hit).toBe(true);
  await touchEvent(session, 'touchStart', { x: start.x, y: start.y });
  for (let step = 1; step <= 8; step++) {
    await touchEvent(session, 'touchMove', {
      x: start.x + (end.x - start.x) * step / 8,
      y: start.y + (end.y - start.y) * step / 8,
    });
  }
  await touchEvent(session, 'touchEnd');
}

async function recordKeys(page) {
  return page.evaluate(({ currentBestKey, legacyBestKey }) => [
    localStorage.getItem(currentBestKey), localStorage.getItem(legacyBestKey),
  ], { currentBestKey, legacyBestKey });
}

test.describe('Tìm chữ expanded input routes', () => {
  test.use({ viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('canceling an opening press does not activate it and a fresh touch still starts', async ({ page }) => {
    await open(page);
    const start = page.locator('#start');
    const session = await page.context().newCDPSession(page);
    try {
      const { x, y, hit } = await point(start);
      expect(hit).toBe(true);
      await touchEvent(session, 'touchStart', { x, y });
      await touchEvent(session, 'touchCancel');
      const canceled = await events(page);
      expect(canceled.map(({ type }) => type)).toEqual(['pointerdown', 'pointercancel']);
      expect(canceled.every(event => event.target === 'start' && event.trusted && event.pointer === 'touch')).toBe(true);
      expect(await records(page)).toBe(0);
      await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-state', 'opening');
      await page.touchscreen.tap(x, y);
      await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-state', 'playing');
      await expect(page.locator('#time-left')).toHaveText('1:15');
      expect(await records(page)).toBe(1);
    } finally {
      await session.detach();
    }
  });

  test('a real same-location touch already held by the board cannot replay on timeout', async ({ page }) => {
    await open(page);
    await tap(page, page.locator('#start'));
    const { x, y, hit } = await point(cell(page, 34));
    expect(hit).toBe(true);
    const session = await page.context().newCDPSession(page);
    try {
      await page.clock.runFor(74_999);
      await expect(page.locator('#time-left')).toHaveText('0:01');
      await trackStart(page);
      await touchEvent(session, 'touchStart', { x, y });
      await page.clock.runFor(1);
      await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-state', 'result');
      await expect(page.locator('#time-left')).toHaveText('0:00');
      await expect(page.locator('#start')).toBeFocused();
      expect(await hitAt(page, { x, y })).toBe('start');
      await touchEvent(session, 'touchEnd');
      const held = await events(page);
      expect(held[0]).toMatchObject({ type: 'pointerdown', target: '34', trusted: true, pointer: 'touch' });
      expect(held.some(event => ['pointerup', 'pointercancel'].includes(event.type) && event.trusted)).toBe(true);
      for (const click of held.filter(event => event.type === 'click' && event.target === 'start')) expect(click.canceled).toBe(true);
      await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-state', 'result');
      expect(await records(page)).toBe(1);
      await page.touchscreen.tap(x, y);
      await expect(page.locator('#game-overlay')).toHaveAttribute('data-game-state', 'playing');
      await expect(page.locator('#time-left')).toHaveText('1:15');
      expect(await records(page)).toBe(2);
    } finally {
      await session.detach();
    }
  });

  test('native drags can win all three boards without skipping the next or replay buttons', async ({ page }) => {
    await open(page);
    const session = await page.context().newCDPSession(page);
    try {
      const overlay = page.locator('#game-overlay');
      const start = page.locator('#start');
      await tap(page, start);
      const totals = [375, 870, 1480];
      for (const [stage, count] of [3, 4, 5].entries()) {
        await expect(page.locator('#round')).toHaveText(`${stage + 1}/3`);
        const stagePaths = await paths(page);
        expect(stagePaths).toHaveLength(count);
        for (const [i, { indexes }] of stagePaths.entries()) {
          await drag(page, session, indexes.at(-1), indexes[0]); // Real touch drag, backwards.
          await expect(page.locator('#words-found')).toHaveText(`${i + 1}/${count}`);
        }
        await expect(overlay).toHaveAttribute('data-game-state', stage === 2 ? 'result' : 'between');
        await expect(page.locator('#score')).toHaveText(String(totals[stage]));
        await expect(start).toBeFocused();
        expect(await records(page)).toBe(stage + 1);
        // Exercise the focused control with a deliberate second input after the drag.
        await page.keyboard.press('Enter');
      }
      await expect(page.locator('#round')).toHaveText('1/3');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#time-left')).toHaveText('1:15');
      expect(await recordKeys(page)).toEqual(['1480', '777']);
      expect(await records(page)).toBe(4);
    } finally {
      await session.detach();
    }
  });
});

async function moveKeyboard(page, to) {
  const from = Number(await page.evaluate(() => document.activeElement.dataset.index));
  const [vertical, horizontal] = [Math.floor(to / 8) - Math.floor(from / 8), (to % 8) - (from % 8)];
  for (let n = 0; n < Math.abs(vertical); n++) await page.keyboard.press(vertical < 0 ? 'ArrowUp' : 'ArrowDown');
  for (let n = 0; n < Math.abs(horizontal); n++) await page.keyboard.press(horizontal < 0 ? 'ArrowLeft' : 'ArrowRight');
  await expect(cell(page, to)).toBeFocused();
}

async function nativeMouseClick(page, locator) {
  const { x, y, hit } = await point(locator);
  expect(hit).toBe(true);
  await page.mouse.click(x, y);
}

test('keyboard Enter and Space, semantic .click and native fullscreen mouse replay are retained', async ({ page }) => {
  await page.setViewportSize({ width: 1067, height: 815 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const start = page.locator('#start');
  const overlay = page.locator('#game-overlay');
  await start.focus();
  await page.keyboard.press('Enter');
  await expect(overlay).toHaveAttribute('data-game-state', 'playing');
  expect(await records(page)).toBe(1);
  expect((await events(page)).find(event => event.type === 'click' && event.target === 'start'))
    .toMatchObject({ trusted: true, detail: 0, canceled: false });
  for (const { indexes } of await paths(page)) {
    await moveKeyboard(page, indexes[0]);
    await page.keyboard.press('Enter');
    await moveKeyboard(page, indexes.at(-1));
    await page.keyboard.press('Enter');
  }
  await expect(start).toBeFocused();
  await expect(overlay).toHaveAttribute('data-game-state', 'between');
  await trackStart(page);
  await page.keyboard.press('Space');
  await expect(page.locator('#round')).toHaveText('2/3');
  await expect(page.locator('#score')).toHaveText('375');
  expect((await events(page)).find(event => event.type === 'click' && event.target === 'start'))
    .toMatchObject({ trusted: true, detail: 0, canceled: false });
  expect(await records(page)).toBe(2);

  const fullscreen = page.locator('.game-fullscreen');
  await nativeMouseClick(page, fullscreen);
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
  await page.clock.runFor(95_000);
  await expect(start).toBeFocused();
  await expect(overlay).toHaveAttribute('data-game-state', 'result');
  await trackStart(page);
  await nativeMouseClick(page, start);
  await expect(page.locator('#round')).toHaveText('1/3');
  await expect(page.locator('#score')).toHaveText('0');
  expect((await events(page)).find(event => event.type === 'click' && event.target === 'start'))
    .toMatchObject({ trusted: true, pointer: 'mouse', detail: 1, canceled: false });
  expect(await records(page)).toBe(3);

  await page.clock.runFor(75_000);
  await expect(overlay).toHaveAttribute('data-game-state', 'result');
  await trackStart(page);
  await start.evaluate(element => element.click());
  await expect(overlay).toHaveAttribute('data-game-state', 'playing');
  await expect(page.locator('#time-left')).toHaveText('1:15');
  expect((await events(page)).find(event => event.type === 'click' && event.target === 'start'))
    .toMatchObject({ trusted: false, detail: 0, canceled: false });
  expect(await records(page)).toBe(4);
  expect(await recordKeys(page)).toEqual(['375', '777']);
  await nativeMouseClick(page, fullscreen);
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
});
