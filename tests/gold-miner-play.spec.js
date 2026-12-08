const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');

const path = '/games/dao-vang.html';
const loadModule = new Function('url', 'return import(url)');
let mechanics;

test.beforeAll(async () => {
  mechanics = await loadModule(pathToFileURL(resolve(__dirname, '../src/features/gold-miner/engine.js')).href);
});

async function observeEngine(page) {
  await page.route(/\/src\/features\/gold-miner\/engine\.js(?:\?v=[a-f0-9]+)?$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export * from './engine.js?fixture=real';
      import { createGame as realCreate } from './engine.js?fixture=real';
      export function createGame() {
        let seed = 271828;
        const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        const current = realCreate({ rng });
        window.testMineSnapshot = () => ({
          phase: current.phase, paused: current.paused, level: current.level, target: current.target,
          cash: current.cash, timeLeft: current.timeLeft, dynamite: current.dynamite,
          items: current.items.map(x => ({...x})), hook: {...current.hook},
        });
        return current;
      }
    `,
  }));
}

const snap = page => page.evaluate(() => window.testMineSnapshot());
const positions = state => state.items.map(({x,y,type}) => [x,y,type]);

function firstHit(state) {
  const { angle, length } = state.hook;
  const { pivotX, pivotY } = mechanics.WORLD;
  const dx = Math.sin(angle);
  const dy = Math.cos(angle);
  let nearest = Infinity;
  let hit;
  for (const item of state.items) {
    if (item.removed || item.caught) continue;
    const ix = item.x - pivotX;
    const iy = item.y - pivotY;
    const along = ix * dx + iy * dy;
    const across = ix * dy - iy * dx;
    // Plan shots with extra margin, not a razor-edge intersection.
    const radius = item.radius + 5;
    if (along < length || Math.abs(across) >= radius) continue;
    const enter = along - Math.sqrt(radius * radius - across * across);
    if (enter >= nearest) continue;
    nearest = enter;
    hit = item;
  }
  return hit;
}

test('native controls collect real gold, finish a timed mine, buy gear, and enter two generated mines', async ({ page }) => {
  test.setTimeout(90_000);
  await observeEngine(page);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(path);
  expect(await page.locator('#dial').count()).toBe(0);
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');

  const initial = await snap(page);
  expect(initial.level).toBe(1);
  expect(initial.target).toBe(650);
  for (const threshold of [250, 100, 50]) {
    for (let attempt = 0; attempt < 120; attempt++) {
      const state = await snap(page);
      if (state.cash >= state.target) break;
      const hit = state.hook.mode === 'swing' && firstHit(state);
      if (hit && mechanics.ITEM_TYPES[hit.type].value >= threshold) {
        await page.keyboard.press('ArrowDown');
        await page.clock.runFor(2400);
      } else {
        await page.clock.runFor(32);
      }
    }
    const current = await snap(page);
    if (current.cash >= current.target) break;
  }
  const earned = await snap(page);
  expect(earned.cash).toBeGreaterThanOrEqual(earned.target);

  // Let the real 60-second countdown finish; neither engine nor state is replaced.
  await page.clock.runFor(Math.ceil(earned.timeLeft * 1000) + 120);
  await expect(page.locator('#shop')).toBeVisible();
  await expect(page.locator('[data-buy-item]')).toHaveCount(5);
  const purchase = page.locator('[data-buy-item="dynamite"]');
  await expect(purchase).toBeEnabled();
  await purchase.click();
  await expect(purchase).toBeDisabled();
  const wallet = await snap(page);
  expect(wallet.cash).toBeLessThan(earned.cash);
  expect(wallet.dynamite).toBe(1);
  await page.locator('#next-level').click();
  await expect(page.locator('#level')).toHaveText('2');
  await expect(page.locator('#time')).toHaveText('60 giây');
  const second = await snap(page);
  expect(second.target).toBeGreaterThan(initial.target);
  expect(second.cash).toBe(wallet.cash);
  expect(positions(second)).not.toEqual(positions(initial));
  expect(await page.evaluate(() => Number(localStorage.getItem('tobirift:dao-vang:classic:best')))).toBe(earned.cash);

  await page.locator('#gold-reset').click();
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  const restarted = await snap(page);
  expect(restarted.level).toBe(1);
  expect(positions(restarted)).not.toEqual(positions(initial));
});

test.describe('Gold Miner touch viewport', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  async function rawTap(page, selector) {
    const target = page.locator(selector);
    await expect(target).toBeInViewport({ ratio: 1 });
    const point = await target.evaluate(el => {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
    });
    expect(point.hit, selector).toBe(true);
    await page.touchscreen.tap(point.x, point.y);
  }

  async function expectPlayVisible(page) {
    for (const selector of ['#gold-mine-hud', '#gold-canvas', '#target', '#time', '#drop-hook', '#use-dynamite', '#gold-pause']) {
      await expect(page.locator(selector), selector).toBeInViewport({ ratio: 1 });
    }
    const view = await page.evaluate(() => ({
      mine: document.querySelector('#play-area').getBoundingClientRect().top,
      header: document.querySelector('.site-header').getBoundingClientRect().bottom,
      actionBottom: document.querySelector('#game-actions').getBoundingClientRect().bottom,
      height: innerHeight,
      scrollY,
    }));
    expect(view.mine).toBeGreaterThanOrEqual(view.header);
    expect(view.actionBottom).toBeLessThanOrEqual(view.height);
    return view.scrollY;
  }

  async function open(page) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(page.locator('main[data-reveal]')).toHaveClass(/\bis-visible\b/);
  }

  test('opens with canvas and thumb controls visible, pauses and continues', async ({ page }) => {
    await open(page);
    for (const selector of ['#gold-canvas', '#start', '#gold-opening-guide']) {
      await expect(page.locator(selector), selector).toBeInViewport({ ratio: 1 });
    }
    await rawTap(page, '#start');
    expect(await expectPlayVisible(page)).toBe(0);
    await rawTap(page, '#drop-hook');
    await expect(page.locator('#drop-hook')).toHaveAttribute('data-reeling', '');
    await rawTap(page, '#gold-pause');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'paused');
    await rawTap(page, '#gold-resume');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
    expect(await expectPlayVisible(page)).toBe(0);
  });

  test('restores the whole mine and controls when Start or Resume is tapped after scrolling', async ({ page }) => {
    await open(page);
    // Reproduce a partially scrolled opening whose Start button is still touchable.
    await page.evaluate(() => scrollTo({ top: 196, behavior: 'instant' }));
    expect(await page.evaluate(() => scrollY)).toBe(196);
    await rawTap(page, '#start');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
    expect(await expectPlayVisible(page)).toBeLessThan(196);
    await expect(page.locator('#drop-hook')).toBeFocused();

    await rawTap(page, '#gold-pause');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'paused');
    const beforeResume = await page.evaluate(() => {
      const resume = document.querySelector('#gold-resume').getBoundingClientRect();
      const sticky = document.querySelector('.site-header').getBoundingClientRect().bottom;
      const clipped = Math.floor(scrollY + resume.top - sticky - 12);
      scrollTo({ top: clipped, behavior: 'instant' });
      return scrollY;
    });
    const clippedMine = await page.locator('#play-area').boundingBox();
    expect(clippedMine.y).toBeLessThan(60);
    await rawTap(page, '#gold-resume');
    await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
    expect(await expectPlayVisible(page)).toBeLessThan(beforeResume);
    await expect(page.locator('#drop-hook')).toBeFocused();
  });
});

test('desktop centers the mine, aligns equal actions, and shows the new record rather than dial points', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 918 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => {
    localStorage.setItem('tobirift:dao-vang:best', '99999');
    localStorage.setItem('tobirift:dao-vang:classic:best', '1250');
  });
  await page.goto(path);
  const canvas = page.locator('#gold-canvas');
  const box = await canvas.boundingBox();
  expect(Math.abs(box.x + box.width / 2 - 780)).toBeLessThanOrEqual(1);
  expect(box.width).toBeGreaterThanOrEqual(720);
  for (const selector of ['#start', '#gold-canvas', '#gold-opening-guide']) {
    await expect(page.locator(selector), selector).toBeInViewport({ ratio: 1 });
  }
  await expect(page.locator('#best')).toHaveText(/1[.,]250/);
  await expect(page.locator('main')).not.toContainText(/canh kim/i);
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  for (const selector of ['#score', '#target', '#time']) {
    await expect(page.locator(selector), selector).toBeInViewport({ ratio: 1 });
  }
  const controls = ['#drop-hook', '#use-dynamite', '#gold-pause'];
  const targets = await Promise.all(controls.map(selector => page.locator(selector).boundingBox()));
  expect(Math.max(...targets.map(target => target.width)) - Math.min(...targets.map(target => target.width)))
    .toBeLessThanOrEqual(1);
  for (const target of targets) {
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(target.y + target.height).toBeLessThanOrEqual(918);
  }
});

test('the library card uses the classic cash record and depicts a mine, not the old dial', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('tobirift:dao-vang:best', '99999');
    localStorage.setItem('tobirift:dao-vang:classic:best', '1250');
  });
  await page.goto('/games/');
  await page.locator('#game-search').fill('Đào vàng');
  const card = page.locator('a.game-card[href="/games/dao-vang.html"]');
  await expect(card).toContainText(/Kỷ lục: 1[.,]250 \$/);
  await expect(card).not.toContainText(/canh kim|99[.,]999/i);
  await expect(card.locator('img')).toHaveAttribute('src', /dao-vang-classic\/cover\.svg$/);
});

test('Escape pauses the mine and a better record saved after page load stays intact', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(path);
  await page.evaluate(() => {
    localStorage.setItem('tobirift:dao-vang:classic:best', '4200');
    localStorage.setItem('tobirift:dao-vang:classic:best-level', '8');
  });
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.locator('#best')).toHaveText(/4[.,]200/);
  await expect(page.locator('#use-dynamite')).toHaveAttribute('title', 'Chưa có thuốc nổ');
  await page.keyboard.press('Escape');
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'paused');
  await page.clock.runFor(5000);
  await expect(page.locator('#time')).toHaveText('60 giây');
  await page.keyboard.press('Escape');
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  await expect(page.locator('#drop-hook')).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('tobirift:dao-vang:classic:best'))).toBe('4200');
});
