const { test, expect } = require('@playwright/test');

const grid = '#letter-grid';
const cell = (page, index) => page.locator(`${grid} [data-index="${index}"]`);
const directions = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const modifiers = [['Control', 'ctrlKey'], ['Alt', 'altKey'], ['Meta', 'metaKey']];
const bestKey = 'tobirift:tim-chu:three-stage:best';
const legacyKey = 'tobirift:tim-chu:best';

async function startGame(page, touch) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({ bestKey, legacyKey }) => {
    let seed = 731;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
    localStorage.setItem(bestKey, '90');
    localStorage.setItem(legacyKey, '777');
    window.arrowTrace = [];
    window.addEventListener('keydown', event => {
      if (event.key.startsWith('Arrow')) window.arrowTrace.push(event);
    }, true);
  }, { bestKey, legacyKey });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto('/games/tim-chu.html');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const main = page.locator('main');
  await expect(main).toHaveClass(/is-visible/);
  await expect(main).toHaveCSS('transform', 'none');
  const button = page.getByRole('button', { name: 'Bắt đầu', exact: true });
  const point = await button.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    return { x, y, hit: element.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.hit).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
  await expect(cell(page, 0)).toBeFocused();
  return errors;
}

async function lastArrows(page, count = 1) {
  return page.evaluate(count => window.arrowTrace.slice(-count).map(event => ({
    key: event.key, target: event.target.dataset.index ?? event.target.className,
    trusted: event.isTrusted, canceled: event.defaultPrevented, repeat: event.repeat,
    ctrlKey: event.ctrlKey, altKey: event.altKey, metaKey: event.metaKey, shiftKey: event.shiftKey,
  })), count);
}

async function preview(page) {
  return page.locator(`${grid} .is-preview`).evaluateAll(elements => elements.map(element => Number(element.dataset.index)));
}

async function expectSelection(page, index, path) {
  const focused = cell(page, index);
  await expect(focused).toBeFocused();
  await expect(page.locator(`${grid} [tabindex="0"]`)).toHaveAttribute('data-index', String(index));
  expect(await preview(page)).toEqual(path);
}

for (const [width, height] of [[640, 360], [1067, 815]]) {
  const touch = width < 800;
  test.describe(`Tìm chữ ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    test('modified arrows leave the anchored word intact; plain, Shift and repeat still find it', async ({ page }) => {
      const errors = await startGame(page, touch);
      const time = page.locator('#time-left');
      await page.clock.runFor(1000);
      await expect(time).toHaveText('1:14');
      for (const key of ['ArrowDown', 'ArrowRight']) {
        for (let i = 0; i < 3; i++) await page.keyboard.press(key);
      }
      await page.keyboard.press('Enter');
      await expectSelection(page, 27, [27]);

      for (const [modifier, modifierKey] of modifiers) {
        for (const key of directions) {
          await page.keyboard.press(`${modifier}+${key}`);
          expect((await lastArrows(page))[0]).toMatchObject({
            key, target: '27', [modifierKey]: true, trusted: true, canceled: false,
          });
          await expectSelection(page, 27, [27]);
        }
      }

      // An earlier listener may already own the native key; do not move even in that case.
      await cell(page, 27).evaluate(element => {
        element.addEventListener('keydown', event => event.preventDefault(), { once: true });
      });
      await page.keyboard.press('ArrowRight');
      expect((await lastArrows(page))[0]).toMatchObject({ key: 'ArrowRight', trusted: true, canceled: true });
      await expectSelection(page, 27, [27]);

      await page.keyboard.press('ArrowRight');
      expect((await lastArrows(page))[0]).toMatchObject({ key: 'ArrowRight', trusted: true, canceled: true });
      await expectSelection(page, 28, [27, 28]);
      await page.keyboard.press('Shift+ArrowRight');
      expect((await lastArrows(page))[0]).toMatchObject({ key: 'ArrowRight', shiftKey: true, trusted: true, canceled: true });
      await expectSelection(page, 29, [27, 28, 29]);
      await page.keyboard.down('ArrowLeft');
      await page.keyboard.down('ArrowLeft');
      await page.keyboard.up('ArrowLeft');
      expect(await lastArrows(page, 2)).toMatchObject([
        { key: 'ArrowLeft', trusted: true, repeat: false, canceled: true },
        { key: 'ArrowLeft', trusted: true, repeat: true, canceled: true },
      ]);
      await expectSelection(page, 27, [27]);
      await page.keyboard.press('Escape');
      expect(await preview(page)).toEqual([]);

      for (const key of ['ArrowLeft', 'ArrowUp']) {
        for (let i = 0; i < 3; i++) await page.keyboard.press(key);
      }
      await page.keyboard.press('Space');
      for (const [combo, modifierKey] of [
        ['Control+ArrowUp', 'ctrlKey'], ['Alt+ArrowLeft', 'altKey'], ['Meta+ArrowUp', 'metaKey'],
      ]) {
        await page.keyboard.press(combo);
        expect((await lastArrows(page))[0]).toMatchObject({ target: '0', [modifierKey]: true, trusted: true, canceled: false });
        await expectSelection(page, 0, [0]);
      }

      // The visible seeded word Bến đò runs down the first column. A shortcut
      // after reaching its endpoint must not replace a valid answer with column 2.
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
      await expectSelection(page, 32, [0, 8, 16, 24, 32]);
      await page.keyboard.press('Control+ArrowRight');
      await expectSelection(page, 32, [0, 8, 16, 24, 32]);
      await expect(time).toHaveText('1:14');
      await expect(page.locator('#score')).toHaveText('0');
      await expect(page.locator('#words-found')).toHaveText('0/3');
      await page.keyboard.press('Enter');
      await expect(page.locator('#round-result')).toHaveText('Đã tìm thấy “Bến đò”.');
      await expect(page.locator('#score')).toHaveText('100');
      await expect(page.locator('#words-found')).toHaveText('1/3');
      await expect(page.locator('#round')).toHaveText('1/3');
      await expect(page.locator('#best-score')).toHaveText('100');
      expect(await page.evaluate(({ bestKey, legacyKey }) => [localStorage.getItem(bestKey), localStorage.getItem(legacyKey)], { bestKey, legacyKey }))
        .toEqual(['100', '777']);

      await page.clock.runFor(1000);
      await expect(time).toHaveText('1:13');
      expect(errors).toEqual([]);
    });
  });
}
