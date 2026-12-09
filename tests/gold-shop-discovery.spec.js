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

async function openMine(page, opening = null) {
  // Same deterministic real-engine harness as gold-miner-play: observe state
  // and seed map generation, without simulating a win or changing the rules.
  await page.route(/\/src\/features\/gold-miner\/engine\.js(?:\?v=[a-f0-9]+)?$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export * from "./engine.js?fixture=real";
      import { createGame as realCreate, targetForLevel } from "./engine.js?fixture=real";
      import { layoutForLevel } from "./levels.js";
      export function createGame() {
        let seed = 271828;
        const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        const fixture = ${JSON.stringify(opening)};
        const current = realCreate({ rng, ...fixture && {
          layoutFactory(level, generate) { return level === 1 ? fixture : layoutForLevel(level, generate); },
        } });
        window.sampleLongGoldHud = (doubleCompact = false) => {
          // Expose a late-level rendering fixture without asking the test to
          // replay hundreds of levels; the running page still formats it.
          current.level = 500;
          current.target = targetForLevel(500);
          current.cash = doubleCompact ? current.target : 99_999;
          current.dynamite = 999;
          current.event = { id: ++current.eventId, type: 'catch', itemType: 'mole' };
        };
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

async function rawTap(page, locator, edge = false) {
  await expect(locator).toBeEnabled();
  await expect(locator).toBeInViewport({ ratio: 1 });
  const point = await locator.evaluate((el, edge) => {
    const r = el.getBoundingClientRect();
    const x = r.x + (edge ? r.width - 6 : r.width / 2);
    const y = r.y + (edge ? r.height - 6 : r.height / 2);
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
  }, edge);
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

async function mineUntil(page, enoughCash, thresholds = [250, 100, 50], edge = false) {
  for (const threshold of thresholds) {
    for (let attempt = 0; attempt < 120; attempt++) {
      const state = await snapshot(page);
      if (enoughCash(state)) return state;
      const hit = firstHit(state);
      if (hit && mechanics.ITEM_TYPES[hit.type].value >= threshold) {
        await rawTap(page, page.locator('#drop-hook'), edge);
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

for (const [width, height] of [[640, 360], [844, 390]]) {
  test.describe(`Đào vàng landscape settlement on ${width}×${height}`, () => {
    test.use({ viewport: { width, height } });

    for (const [cash, opening] of [
      [531, [{ type: 'goldGiant', x: 350, y: 206 }, { type: 'rockLarge', x: 294, y: 297 }, { type: 'rockSmall', x: 238, y: 392 }]],
      [650, [{ type: 'diamond', x: 347, y: 210 }, { type: 'goldSmall', x: 295, y: 294 }]],
    ]) {
      test(`actual hook earns exactly ${cash} and settles only when the timer ends`, async ({ page }) => {
        // Fixture supplies only the opening positions. All timed shots, item
        // values, end-of-round rules, shopping and the next field are real.
        await openMine(page, opening);
        await rawTap(page, page.locator('#start'), true);
        const earned = await mineUntil(page, state => state.cash === cash, [11], true);
        expect(earned.cash).toBe(cash);
        expect(earned.timeLeft).toBeGreaterThan(0);
        await expect(page.locator('#score')).toHaveText(`${cash} $`);
        await expect(page.locator('#target')).toHaveText('650 $');
        const feedback = page.locator('#gold-event');
        await expect(feedback).toContainText(/Kéo được/);
        await expect(feedback).toBeInViewport({ ratio: 1 });
        const shop = page.locator('#shop');
        await expect(shop).toBeHidden();
        await page.clock.fastForward(Math.ceil(earned.timeLeft * 1_000) + 36);

        if (cash === 531) {
          await expect(shop).toBeHidden();
          await expect(page.locator('#game-summary')).toContainText(/thiếu\s+119\s*\$/i);
          await expect(page.locator('#start')).toHaveAccessibleName('Chơi lại');
          await rawTap(page, page.locator('#start'), true);
          await expect(page.locator('#time')).toHaveText('60 giây');
          return;
        }

        await expect(shop).toBeVisible();
        const next = shop.locator('#next-level');
        await expect(next).toBeInViewport({ ratio: 1 });
        const offers = shop.locator('[data-buy-item]');
        await expect(offers).toHaveCount(5);
        for (const offer of await offers.all()) {
          await offer.evaluate(button => {
            const list = button.closest('#gold-shop-list');
            list.scrollTop += button.getBoundingClientRect().top - list.getBoundingClientRect().top - 4;
          });
          await expect(offer).toBeInViewport({ ratio: 1 });
          await expect(next).toBeInViewport({ ratio: 1 });
          const hit = await offer.evaluate(button => {
            const r = button.getBoundingClientRect();
            return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          });
          expect(hit).toBe(true);
        }
        const purchase = shop.locator('[data-buy-item="dynamite"]');
        await purchase.evaluate(button => {
          const list = button.closest('#gold-shop-list');
          list.scrollTop += button.getBoundingClientRect().top - list.getBoundingClientRect().top - 4;
        });
        await rawTap(page, purchase, true);
        await expect(purchase).toBeDisabled();
        await rawTap(page, next, true);
        await expect(page.locator('#level')).toHaveText('2');
        await expect(page.locator('#dynamite-count')).toHaveText('1');
        for (let i = 0; i < 140; i++) {
          const state = await snapshot(page);
          if (firstHit(state)) break;
          await page.clock.runFor(32);
        }
        await rawTap(page, page.locator('#drop-hook'), true);
        const tnt = page.locator('#use-dynamite');
        for (let frame = 0; frame < 55 && !await tnt.isEnabled(); frame++) await page.clock.runFor(16);
        await rawTap(page, tnt, true);
        await expect(page.locator('#dynamite-count')).toHaveText('0');
        await expect(feedback).toHaveText('Đã bỏ vật đang kéo. Móc sẽ quay về.');
        await expect(feedback).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => scrollY)).toBe(0);
      });
    }

  });
}

for (const [width, height] of [[560, 320], [640, 320], [640, 360], [844, 390]]) {
  test.describe(`Đào vàng landscape long HUD values on ${width}×${height}`, () => {
    test.use({ viewport: { width, height } });
    for (const widerFont of height === 320 ? [false, true] : [false]) {
      test(widerFont ? 'both compact money values wrap with wider font metrics without clipping'
        : 'localized later-level values and a long live verdict remain whole', async ({ page }) => {
        await openMine(page);
        if (widerFont) {
          // Simulate a wider system fallback without changing production styling.
          await page.addStyleTag({ content: `
            #gold-mine-hud output { font-family: "DejaVu Sans", monospace; }
            #gold-mine-hud :is(#score, #target) { letter-spacing: .05em; }
          ` });
        }
        if (height === 320) {
          // The short opening retains its own scrollbar. Do not move the page.
          await page.locator('.gold-mine-overlay').evaluate(overlay => { overlay.scrollTop = overlay.scrollHeight; });
        }
        await rawTap(page, page.locator('#start'), true);
        await page.evaluate(widerFont => window.sampleLongGoldHud(widerFont), widerFont);
        await page.clock.runFor(30);
        await expect(page.locator('#level')).toHaveText('500');
        await expect(page.locator('#score')).toHaveText(widerFont ? /717,7\s+N\s+\$/ : '99.999 $');
        await expect(page.locator('#target')).toHaveAttribute('title', `${numbers.format(mechanics.targetForLevel(500))} $`);
        await expect(page.locator('#target')).toHaveText(/717,7\s+N\s+\$/);
        if (widerFont) {
          const lines = await page.locator('#score, #target').evaluateAll(outputs => outputs.map(output => {
            const range = document.createRange();
            range.selectNodeContents(output);
            return new Set([...range.getClientRects()].map(rect => rect.top)).size;
          }));
          expect(lines).toEqual([2, 2]);
        }
        await expect(page.locator('#dynamite-count')).toHaveText('999');
        const feedback = page.locator('#gold-event');
        await expect(feedback).toHaveText('Đang kéo chuột chũi mang ngọc.');
        await expect(feedback).toBeInViewport({ ratio: 1 });
        const boxes = await page.locator('#gold-mine-hud output, #gold-event').evaluateAll(nodes =>
          nodes.map(el => {
            // Font ascenders/descenders can extend beyond the output line
            // box, but must remain inside the actual chip and viewport.
            const rect = (el.closest('.stat-chip') ?? el).getBoundingClientRect();
            const text = document.createRange();
            text.selectNodeContents(el);
            const ink = text.getBoundingClientRect();
            return { id: el.id, inside: ink.left >= rect.left - 1 && ink.right <= rect.right + 1 &&
              ink.top >= rect.top - 1 && ink.bottom <= rect.bottom + 1,
              visible: rect.bottom <= innerHeight };
          }),
        );
        expect(boxes).toHaveLength(6);
        expect(boxes.filter(({ inside, visible }) => !inside || !visible)).toEqual([]);
        const hud = page.locator('#gold-mine-hud');
        await expect(hud).toBeInViewport({ ratio: 1 });
        const chips = await hud.locator('.stat-chip').all();
        expect(chips).toHaveLength(5);
        for (const chip of chips) await expect(chip).toBeInViewport({ ratio: 1 });
        const actions = await page.locator('#game-actions > button').all();
        expect(actions).toHaveLength(3);
        for (const action of actions) {
          await expect(action).toBeInViewport({ ratio: 1 });
          const rect = await action.boundingBox();
          expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
        }
        expect(await page.evaluate(() => scrollY)).toBe(0);
      });
    }
  });
}
