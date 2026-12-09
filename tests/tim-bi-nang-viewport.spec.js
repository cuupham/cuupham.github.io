const { test, expect } = require('@playwright/test');

const balls = '.tim-bi-nang-ball';
const stats = ['#score', '#weighings', '#best'];
const recordKey = 'tobirift:tim-bi-nang:best';

async function openGame(page) {
  await page.addInitScript(key => {
    Math.random = () => 0; // Bi 1.
    localStorage.setItem(key, '100');
  }, recordKey);
  await page.goto('/games/tim-bi-nang.html');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
}

async function view(page, selectors) {
  const clipped = await page.evaluate(list => {
    const topEdge = document.fullscreenElement ? 0 :
      Math.max(0, document.querySelector('.site-header').getBoundingClientRect().bottom);
    return list.flatMap(selector => {
      const matches = [...document.querySelectorAll(selector)];
      if (!matches.length) return [selector];
      return matches.flatMap(el => {
        const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
        return !width || !height || left < -.5 || right > innerWidth + .5 ||
          top < topEdge - .5 || bottom > innerHeight + .5
          ? [`${selector}: ${[left, top, right, bottom].map(Math.round).join(', ')}`]
          : [];
      });
    });
  }, selectors);
  expect(clipped, 'controls and live stats should fit before any scroll').toEqual([]);
}

async function press(page, selector, touch) {
  const hit = await page.locator(selector).evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const cx = x + width / 2;
    const cy = y + height / 2;
    return { x: cx, y: cy, hit: el.contains(document.elementFromPoint(cx, cy)) };
  });
  expect(hit.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(hit.x, hit.y);
  else await page.mouse.click(hit.x, hit.y);
}

const playControls = ['#scale', '#sides label', balls, '#weigh', '#reset-selection', '#answer', '#round-status', ...stats];

for (const [width, height, colorScheme] of [
  [320, 700, 'light'], [390, 844, 'dark'], [640, 360, 'dark'], [844, 390, 'light'], [1560, 918, 'dark'],
]) {
  const touch = width < 1000;
  test.describe(`${width}×${height} ${colorScheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    test('starts, weighs, answers and replays from visible targets without scrolling', async ({ page }) => {
      await openGame(page);
      await view(page, ['#game-title', '#scale', '#start', '.game-meta .game-guide-link', ...stats]);
      const category = page.locator('.tim-bi-nang-game').getByRole('link', { name: 'Trí tuệ', exact: true });
      await expect(category).toHaveCount(1);
      await expect(category).toHaveAttribute('href', '/games/?cat=Tr%C3%AD+tu%E1%BB%87#game-library-title');
      await expect(page.locator('.game-meta .game-guide-link')).toHaveAttribute('href', '#game-guide');
      await expect(page.locator('#board')).toHaveAttribute('inert', '');
      await expect(page.locator('#best')).toHaveText('100');
      await press(page, '#start', touch);
      await expect(page.locator(`${balls}:first-child`)).toBeFocused();
      await view(page, playControls);
      const allTargets = await page.locator(`#sides label, ${balls}, #weigh, #reset-selection, #answer`).evaluateAll(elements =>
        elements.map(el => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]));
      expect(allTargets).toHaveLength(14);
      expect(allTargets.every(([w, h]) => w >= 44 && h >= 44)).toBe(true);
      const actionWidths = allTargets.slice(-3).map(([w]) => w);
      expect(Math.max(...actionWidths) - Math.min(...actionWidths)).toBeLessThan(.5);
      if (!touch) {
        const play = await page.locator('#play-area').boundingBox();
        expect(play.width).toBeGreaterThan(700);
        expect(Math.abs(play.x + play.width / 2 - width / 2)).toBeLessThan(1);
      }

      await press(page, '#weigh', touch);
      await expect(page.locator('#round-status')).toContainText('cùng số bi');
      await view(page, playControls);
      await press(page, `${balls}:nth-child(1)`, touch);
      await press(page, '#sides label:last-of-type', touch);
      await press(page, `${balls}:nth-child(2)`, touch);
      await press(page, '#weigh', touch);
      await expect(page.locator('#weighings')).toHaveText('1 / 2');
      await expect(page.locator('#scale')).toHaveAttribute('data-tilt', 'left');
      await expect(page.locator('#history li')).toHaveCount(1);
      await press(page, '#weigh', touch);
      await expect(page.locator('#round-status')).toContainText('Hai nhóm này đã cân');
      await view(page, playControls);
      await press(page, '#answer', touch);
      await expect(page.locator('#round-status')).toContainText('Chọn viên bi nặng');
      await expect(page.locator('#answer-hint')).toBeHidden();
      await view(page, [balls, '#answer', '#cancel-answer', '#round-status', ...stats]);
      await press(page, `${balls}:nth-child(1)`, touch);
      await press(page, '#answer', touch);

      await expect(page.locator('#game-status')).toHaveText('Chính xác!');
      await expect(page.locator('#score')).toHaveText('300');
      expect(await page.evaluate(key => localStorage.getItem(key), recordKey)).toBe('300');
      await view(page, ['#restart', '#game-summary', ...stats]);
      await press(page, '#restart', touch);
      await view(page, playControls);
      await expect(page.locator('#weighings')).toHaveText('0 / 2');
      await expect(page.locator('#best')).toHaveText('300');
      expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth])).toEqual([0, width]);
    });
  });
}

test.describe('640×360 navigation links', () => {
  test.use({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('the shared Cách chơi shortcut reaches and focuses the guide', async ({ page }) => {
    await openGame(page);
    await view(page, ['.game-meta .game-guide-link', '.game-meta .game-category-link']);
    await press(page, '.game-meta .game-guide-link', true);
    await expect(page).toHaveURL(/#game-guide$/);
    await expect(page.locator('#game-guide')).toBeFocused();
    await expect(page.locator('#game-guide')).toContainText('đổi đĩa không tính lần mới');
  });

  for (const delayed of [false, true]) {
    test(`the metadata category opens and filters the games library (${delayed ? 'delayed' : 'normal'} mount)`, async ({ page }) => {
      await openGame(page);
      const name = 'Trí tuệ';
      const category = page.locator('.game-meta .game-category-link');
      await expect(category).toHaveAttribute('href', '/games/?cat=Tr%C3%AD+tu%E1%BB%87#game-library-title');
      const destination = url => url.pathname === '/games/' &&
        url.searchParams.get('cat') === name && url.hash === '#game-library-title';
      const root = page.locator('html');
      let release;
      if (delayed) {
        const hold = new Promise(resolve => { release = resolve; });
        await page.route(url => url.pathname === '/src/pages/games.js', async request => {
          await hold;
          await request.continue();
        });
      }
      try {
        await press(page, '.game-meta .game-category-link', true);
        if (delayed) {
          await page.waitForURL(url => destination(url) && !url.searchParams.has('page'), { waitUntil: 'commit' });
          await expect(page.locator('#game-loading')).toBeVisible();
        }
      } finally {
        release?.();
      }

      // Mount renders page one and canonically adds page=1 without changing the linked filter or anchor.
      await expect(root).toHaveAttribute('data-catalog-mounted', 'true');
      await expect(page).toHaveURL(url => destination(url) && url.searchParams.get('page') === '1');
      await expect(page.locator('#game-library-title')).toBeVisible();
      await expect(page.getByRole('button', { name: /^Trí tuệ \(\d+\)$/ })).toHaveAttribute('aria-pressed', 'true');
      const cards = page.locator('.game-list > li');
      await expect(cards.first()).toBeVisible();
      await expect(cards.locator('.game-card-genre')).toHaveText(Array(await cards.count()).fill(name));
    });
  }
});

test('fullscreen keeps the original start, keyboard controls and toolbar', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await openGame(page);
  const fullscreen = page.getByRole('button', { name: 'Toàn màn hình' });
  await fullscreen.click();
  await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
  await view(page, ['#start', '#scale', ...stats]);
  await page.locator('#start').press('Enter');
  await page.keyboard.press('1');
  await page.locator('#sides input[value="right"]').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await expect(page.locator('#weighings')).toHaveText('1 / 2');
  await view(page, playControls);
  await page.getByRole('button', { name: 'Thoát toàn màn hình' }).click();
  await expect(fullscreen).toBeVisible();
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
});

for (const [width, height] of [[320, 700], [640, 360]]) {
  test.describe(`${width}×${height} dense comparisons`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

    test('long feedback and two history entries do not hide the live controls', async ({ page }) => {
      await openGame(page);
      await press(page, '#start', true);
      const pick = n => press(page, `${balls}:nth-child(${n})`, true);
      for (let n = 1; n <= 9; n++) await pick(n);
      await press(page, '#weigh', true);
      await expect(page.locator('#round-status')).toContainText('cùng số bi');
      await view(page, playControls);
      await expect(page.locator('#weighings')).toHaveText('0 / 2');
      await pick(9); // Leave one ball out.
      await press(page, '#sides label:last-of-type', true);
      for (let n = 5; n <= 8; n++) await pick(n);
      await press(page, '#weigh', true);
      await expect(page.locator('#left-pan')).toHaveText('1 · 2 · 3 · 4');
      await expect(page.locator('#right-pan')).toHaveText('5 · 6 · 7 · 8');
      await view(page, playControls);

      await pick(1);
      await press(page, '#sides label:first-of-type', true);
      await pick(5);
      await press(page, '#weigh', true);
      await expect(page.locator('#weighings')).toHaveText('2 / 2');
      await expect(page.locator('#history li')).toHaveCount(2);
      await expect(page.locator('#round-status')).toContainText('Hãy chọn Trả lời');
      await view(page, playControls);
      await expect(page.locator('#answer')).toBeFocused();
      await press(page, '#answer', true);
      await view(page, [balls, '#answer', '#round-status', ...stats]);
      await pick(1);
      await press(page, '#answer', true);
      await expect(page.locator('#score')).toHaveText('200');
      await view(page, ['#restart', ...stats]);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  });
}
