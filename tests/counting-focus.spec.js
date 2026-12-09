const { expect, test } = require('@playwright/test');

const games = [
  { id: 'dem-nhanh', board: '#board', round: '#question-number', time: '#timer', status: '#round-status', replay: '#restart', ms: 10_000, feedback: 850, award: 20 },
  { id: 'dem-tien', board: '#quiz', round: '#round', time: '#time', status: '#round-feedback', replay: '#start', ms: 20_000, feedback: 1300, award: 10 },
];
const phase = '#play-area';
const header = '.theme-toggle';
const buttons = '#answers button';

async function open(page, game) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { let calls = 0; Math.random = () => calls++ === 0 ? 0 : .999; });
  await page.goto(`/games/${game.id}.html`);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
}

async function rawPress(page, locator, touch) {
  const point = await locator.evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.hit).toBe(true);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function moveFocusByTab(page, target, key = 'Tab') {
  for (let i = 0; i < 16 && !await target.evaluate(el => el === document.activeElement); i++) {
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

async function correctKey(page, game) {
  const key = await page.evaluate(id => {
    const choices = [...document.querySelectorAll('#answers button')];
    const correct = id === 'dem-nhanh' ? document.querySelector('#objects').children.length :
      [...document.querySelectorAll('#money [data-value]')].reduce((sum, coin) => sum + Number(coin.dataset.value), 0);
    const choice = choices.find(button => Number(button.lastElementChild.textContent.replace(/\D/g, '')) === correct);
    return choice?.getAttribute('aria-keyshortcuts');
  }, game.id);
  expect(key).toMatch(/^[1-4]$/);
  return key;
}
const byKey = (page, key) => page.locator(`#answers button[aria-keyshortcuts="${key}"]`);
const readScroll = page => page.evaluate(() => scrollY);
const readFullscreenScroll = page => page.evaluate(() => document.fullscreenElement.scrollTop);
const feedback = (page, game) => page.locator(game.status);
const score = page => page.locator('#score');
const best = page => page.locator('#best');
const round = (page, game) => page.locator(game.round);

async function prescroll(page) {
  await page.evaluate(() => scrollTo({ top: 141, behavior: 'instant' }));
  expect(await readScroll(page)).toBe(141);
}

async function expectRealExpiry(page, game) {
  await page.clock.runFor(game.ms - 1);
  await expect(page.locator(game.time)).toHaveText('1 giây');
  await expect(feedback(page, game)).not.toContainText('Hết giờ');
  await page.clock.runFor(game.id === 'dem-nhanh' ? 1 : 17);
  await expect(page.locator(game.time)).toHaveText('0 giây');
  await expect(feedback(page, game)).toContainText('Hết giờ');
}

for (const g of games) {
  for (const [width, height, touch] of [[320, 700, true], [640, 360, true], [1560, 918, false]]) {
    test.describe(`${g.id} ${width}×${height}`, () => {
      test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme: touch ? 'dark' : 'light' });

      test('external digit stays untouched; non-final and last expiry preserve focus and scroll; Tab reaches Replay', async ({ page }) => {
        await open(page, g);
        const first = page.locator(buttons).first();
        const toggle = page.locator(header);
        await rawPress(page, page.locator('#start'), touch);
        await expect(first).toBeFocused();
        await moveFocusByTab(page, toggle, 'Shift+Tab');
        const key = await correctKey(page, g);
        const initialFeedback = await feedback(page, g).textContent();
        const initialTime = await page.locator(g.time).textContent();
        await page.evaluate(() => {
          window.observedOutsideDigits = [];
          window.addEventListener('keydown', event => {
            if (/^[1-4]$/.test(event.key)) window.observedOutsideDigits.push([event.key, event.defaultPrevented]);
          });
        });
        await page.keyboard.press(key);
        await expect(score(page)).toHaveText('0');
        await expect(feedback(page, g)).toHaveText(initialFeedback);
        await expect(page.locator(g.time)).toHaveText(initialTime);
        expect(await page.evaluate(() => window.observedOutsideDigits)).toEqual([[key, false]]);

        await prescroll(page);
        await expectRealExpiry(page, g);
        await page.clock.runFor(g.feedback);
        await expect(round(page, g)).toHaveText('2/10');
        await expect(toggle).toBeFocused();
        expect(await readScroll(page)).toBe(141);
        await moveFocusByTab(page, first);

        // Use the native activation path on two real answers before using the
        // board's shortcut. Keyboard events remain real even with the test clock.
        await moveFocusByTab(page, byKey(page, await correctKey(page, g)));
        await page.keyboard.press('Enter');
        await expect(score(page)).toHaveText(String(g.award));
        await page.clock.runFor(g.feedback);
        const third = byKey(page, await correctKey(page, g));
        // Shift+Tab if the correct third-round answer comes before the held answer.
        for (let i = 0; i < 4 && !await third.evaluate(el => document.activeElement === el); i++) {
          const direction = await third.evaluate(el => {
            const items = [...el.parentElement.children];
            return items.indexOf(document.activeElement) < items.indexOf(el) ? 'Tab' : 'Shift+Tab';
          });
          await page.keyboard.press(direction);
        }
        await expect(third).toBeFocused();
        await page.keyboard.press('Space');
        await expect(score(page)).toHaveText(String(2 * g.award));
        await page.clock.runFor(g.feedback);
        for (let index = 4; index <= 9; index++) {
          await expect(round(page, g)).toHaveText(`${index}/10`);
          await page.keyboard.press(await correctKey(page, g));
          await page.clock.runFor(g.feedback);
        }

        await expect(round(page, g)).toHaveText('10/10');
        const total = String(8 * g.award);
        await expect(score(page)).toHaveText(total);
        await moveFocusByTab(page, toggle, 'Shift+Tab');
        await prescroll(page);
        await expectRealExpiry(page, g);
        await page.clock.runFor(g.feedback);
        await expect(page.locator(phase)).toHaveAttribute('data-phase', 'finished');
        await expect(toggle).toBeFocused();
        expect(await readScroll(page)).toBe(141);
        await expect(best(page)).toHaveText(total);
        expect(await page.evaluate(id => localStorage.getItem(`tobirift:${id}:best`), g.id)).toBe(total);

        const replay = page.locator(g.replay);
        await moveFocusByTab(page, replay);
        await expect(replay).toBeInViewport();
        await page.keyboard.press('Enter');
        await expect(first).toBeFocused();
        await expect(round(page, g)).toHaveText('1/10');
        await expect(score(page)).toHaveText('0');
        await expect(best(page)).toHaveText(total);
      });
    });
  }

  test(`${g.id}: canceled/composing/repeated/modified digits stay untouched inside the quiz`, async ({ page }) => {
    await open(page, g);
    const first = page.locator(buttons).first();
    await rawPress(page, page.locator('#start'), false);
    const key = await correctKey(page, g);
    const results = await first.evaluate((active, key) => {
      const dispatch = init => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
        active.dispatchEvent(event);
        return event.defaultPrevented;
      };
      const untreated = [
        dispatch({ isComposing: true }), dispatch({ repeat: true }), dispatch({ altKey: true }),
        dispatch({ ctrlKey: true }), dispatch({ metaKey: true }),
      ];
      active.addEventListener('keydown', event => event.preventDefault(), { once: true });
      return { untreated, canceled: dispatch({}) };
    }, key);
    expect(results).toEqual({ untreated: [false, false, false, false, false], canceled: true });
    await expect(score(page)).toHaveText('0');
    await expect(first).not.toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press(key);
    await expect(score(page)).toHaveText(String(g.award));
  });


  for (const touch of [false, true]) {
    test.describe(`${g.id} no browser pointer focus: ${touch ? 'touch' : 'mouse'}`, () => {
      test.use({ viewport: { width: 640, height: 360 }, hasTouch: touch, isMobile: touch });
      test('a native answer gets focus, but never pulls focus or scroll back after the player leaves', async ({ page }) => {
        await open(page, g);
        await rawPress(page, page.locator('#start'), touch);
        const toggle = page.locator(header);
        await moveFocusByTab(page, toggle, 'Shift+Tab');
        // Suppress the automatic focus from a native mouse click or touchscreen
        // tap (as some browsers do) without replacing the trusted click itself.
        await page.locator(g.board).evaluate(el => el.addEventListener('mousedown', event => event.preventDefault()));
        const answer = byKey(page, await correctKey(page, g));
        await rawPress(page, answer, touch);
        await expect(answer).toBeFocused();
        await expect(score(page)).toHaveText(String(g.award));
        await moveFocusByTab(page, toggle, 'Shift+Tab');
        await prescroll(page);
        await page.clock.runFor(g.feedback);
        await expect(round(page, g)).toHaveText('2/10');
        await expect(toggle).toBeFocused();
        expect(await readScroll(page)).toBe(141);
      });
    });
  }

  for (const finish of ['answer', 'timeout']) {
    test(`${g.id}: pre-scrolled fullscreen owned final ${finish} refits the visible Replay`, async ({ page }) => {
      await page.setViewportSize({ width: 640, height: 360 });
      await open(page, g);
      const first = page.locator(buttons).first();
      await rawPress(page, page.locator('#start'), false);
      await rawPress(page, page.locator('.game-fullscreen'), false);
      await expect(page.locator('.game-fullscreen')).toHaveAttribute('aria-pressed', 'true');
      await page.clock.runFor(17);
      await moveFocusByTab(page, first, 'Shift+Tab');
      for (let i = 1; i < 10; i++) {
        await page.keyboard.press(await correctKey(page, g));
        await page.clock.runFor(g.feedback);
      }
      await expect(round(page, g)).toHaveText('10/10');
      await expect(first).toBeFocused();
      // Opening result must refit even if the player moves the fullscreen
      // scroll position away from the board while retaining answer focus.
      const clippedScroll = await page.evaluate(() => {
        const root = document.fullscreenElement;
        // An ordinary landscape fullscreen deck fits entirely. A noninteractive
        // fixture below it creates real scroll range without altering deck geometry.
        const spacer = document.createElement('div');
        spacer.style.blockSize = '360px';
        spacer.inert = true;
        root.append(spacer);
        root.scrollTo({ top: 141, behavior: 'instant' });
        return root.scrollTop;
      });
      expect(clippedScroll).toBe(141);
      if (finish === 'answer') await page.keyboard.press(await correctKey(page, g));
      else await expectRealExpiry(page, g);
      await expect(first).toBeFocused();
      await page.clock.runFor(g.feedback);
      await expect(page.locator(phase)).toHaveAttribute('data-phase', 'finished');
      const replay = page.locator(g.replay);
      await expect(replay).toBeFocused();
      expect(await readFullscreenScroll(page)).toBeLessThan(clippedScroll);
      await rawPress(page, replay, false);
      await expect(first).toBeFocused();
      await expect(best(page)).toHaveText(String(g.award * (finish === 'answer' ? 10 : 9)));
      await expect(page.locator(g.time)).toHaveText(`${g.ms / 1000} giây`);
    });
  }
}
