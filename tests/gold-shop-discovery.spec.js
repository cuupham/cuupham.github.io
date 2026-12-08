const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');

const GAME_PATH = '/games/dao-vang.html';
const GAME_TITLE = /^Đào vàng(?: \| Tobirift)?$/;
const numbers = new Intl.NumberFormat('vi-VN');
let mechanics;

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

test.beforeAll(async () => {
  mechanics = await import(pathToFileURL(resolve(__dirname, '../src/features/gold-miner/engine.js')).href);
});

async function openMine(page) {
  // Same deterministic real-engine harness as gold-miner-play: observe state
  // and seed map generation, without simulating a win or changing the rules.
  await page.route(/\/src\/features\/gold-miner\/engine\.js(?:\?v=[a-f0-9]+)?$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export * from "./engine.js?fixture=real";
      import { createGame as realCreate } from "./engine.js?fixture=real";
      export function createGame() {
        let seed = 271828;
        const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        const current = realCreate({ rng });
        window.observeGoldShop = () => ({
          phase: current.phase, level: current.level, target: current.target, cash: current.cash,
          timeLeft: current.timeLeft, dynamite: current.dynamite,
          items: current.items.map(x => ({ ...x })), hook: { ...current.hook },
        });
        return current;
      }
    `,
  }));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(() => localStorage.setItem('tobirift:dao-vang:classic:sound', 'off'));
  await page.goto(GAME_PATH);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('main[data-reveal]')).toHaveClass(/\bis-visible\b/);
}

const snapshot = page => page.evaluate(() => window.observeGoldShop());

async function rawTap(page, locator) {
  await expect(locator).toBeEnabled();
  await expect(locator).toBeInViewport({ ratio: 1 });
  const point = await locator.evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.hit).toBe(true);
  await page.touchscreen.tap(point.x, point.y);
}

function firstHit(state) {
  if (state.hook.mode !== 'swing') return null;
  const { angle, length } = state.hook;
  const { pivotX, pivotY } = mechanics.WORLD;
  const dx = Math.sin(angle), dy = Math.cos(angle);
  let nearest = Infinity;
  let hit = null;
  for (const item of state.items) {
    if (item.removed || item.caught) continue;
    const ix = item.x - pivotX, iy = item.y - pivotY;
    const along = ix * dx + iy * dy, across = ix * dy - iy * dx;
    const radius = item.radius + 5;
    if (along < length || Math.abs(across) >= radius) continue;
    const enter = along - Math.sqrt(radius * radius - across * across);
    if (enter < nearest) {
      nearest = enter;
      hit = item;
    }
  }
  return hit;
}

async function mineUntil(page, enoughCash) {
  for (const threshold of [250, 100, 50]) {
    for (let attempt = 0; attempt < 120; attempt++) {
      const state = await snapshot(page);
      if (enoughCash(state)) return state;
      const hit = firstHit(state);
      if (hit && mechanics.ITEM_TYPES[hit.type].value >= threshold) {
        await rawTap(page, page.locator('#drop-hook'));
        await page.clock.runFor(2400);
      } else {
        await page.clock.runFor(32);
      }
    }
  }
  return snapshot(page);
}

test('Đào vàng explains when the shop opens and a timed loss shows the exact missing amount', async ({ page }) => {
  test.setTimeout(90_000);
  await openMine(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đào vàng');
  await expect(page).toHaveTitle(GAME_TITLE);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', GAME_TITLE);

  const guide = page.locator('#gold-opening-guide');
  await expect(guide).toBeInViewport({ ratio: 1 });
  await expect(guide).toContainText(/đủ chỉ tiêu.*mở cửa hàng.*hết giờ/i);

  await rawTap(page, page.getByRole('button', { name: 'Bắt đầu', exact: true }));
  const earned = await mineUntil(page, state => state.cash > 0);
  expect(earned.target).toBe(650);
  expect(earned.cash).toBeGreaterThan(0);
  expect(earned.cash).toBeLessThan(earned.target);
  expect(earned.phase).toBe('playing');
  expect(earned.timeLeft).toBeGreaterThan(0);
  await expect(page.locator('#shop')).toBeHidden();

  await page.clock.runFor(Math.ceil(earned.timeLeft * 1000) + 120);
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'over');
  await expect(page.locator('#shop')).toBeHidden();
  const result = page.locator('#play-area [data-game-overlay][data-game-state="result"]');
  await expect(result).toBeVisible();
  const missing = numbers.format(earned.target - earned.cash);
  const summary = result.locator('#game-summary');
  await expect(summary).toContainText(new RegExp('thiếu[^.]*' + missing + '\\s*\\$', 'i'));
  await expect(summary).toContainText(/qua ải để mở cửa hàng/i);
  await expect(result.getByRole('button', { name: 'Chơi lại', exact: true })).toBeInViewport({ ratio: 1 });
});

test('a timed win opens five shop offers, a touch purchase carries into ải 2', async ({ page }) => {
  test.setTimeout(90_000);
  await openMine(page);
  await rawTap(page, page.getByRole('button', { name: 'Bắt đầu', exact: true }));
  const earned = await mineUntil(page, state => state.cash >= state.target);
  expect(earned.cash).toBeGreaterThanOrEqual(earned.target);
  expect(earned.phase).toBe('playing');
  expect(earned.timeLeft).toBeGreaterThan(0);
  await expect(page.locator('#shop')).toBeHidden();

  await page.clock.runFor(Math.ceil(earned.timeLeft * 1000) + 120);
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'shop');
  const shop = page.getByRole('region', { name: /cửa hàng/i });
  await expect(shop).toBeVisible();
  await expect(shop.getByRole('heading', { level: 2 })).toContainText(/vượt ải 1/i);
  await expect(shop.locator('[data-buy-item]')).toHaveCount(5);
  await expect(shop.locator('.gold-shop-card h3')).toHaveCount(5);

  const purchase = shop.locator('[data-buy-item="dynamite"]');
  await rawTap(page, purchase);
  await expect(purchase).toBeDisabled();
  await expect(shop.getByRole('status')).toContainText(/đã mua/i);
  const wallet = await snapshot(page);
  expect(wallet.cash).toBeLessThan(earned.cash);
  expect(wallet.dynamite).toBe(1);

  await rawTap(page, shop.getByRole('button', { name: /sang ải/i }));
  await expect(page.locator('#play-area')).toHaveAttribute('data-phase', 'playing');
  await expect(shop).toBeHidden();
  await expect(page.locator('#level')).toHaveText('2');
  await expect(page.locator('#time')).toHaveText('60 giây');
  const second = await snapshot(page);
  expect(second.cash).toBe(wallet.cash);
  expect(second.dynamite).toBe(wallet.dynamite);
  expect(second.target).toBeGreaterThan(earned.target);
});
