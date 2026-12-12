import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GAMES } from '../../data/games.js';
import { sceneProjection } from '../../src/features/gold-miner/renderer.js';
import { BEST_CASH_KEY, BEST_LEVEL_KEY, LEGACY_CASH_KEY, SOUND_KEY, readScore, storeScore } from '../../src/features/gold-miner/records.js';

const file = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

test('the game stays at its listed canonical route and legacy alias', () => {
  const item = GAMES.find(game => game.id === 'dao-vang');
  assert.equal(item?.href, '/games/dao-vang.html');
  assert.match(file('dao-vang.html'), /url=\/games\/dao-vang\.html/);
  const page = file('games/dao-vang.html');
  assert.match(page, /data-game-id="dao-vang"/);
  for (const path of ['src/pages/dao-vang.js', 'assets/styles/dao-vang.css']) {
    const version = createHash('sha256').update(file(path)).digest('hex').slice(0, 12);
    assert.ok(page.includes(`/${path}?v=${version}"`), `${path}: stale cache pin`);
  }
  assert.match(page, /<canvas [^>]* width="640" height="480"/);
  assert.match(page, /id="play-area"[\s\S]*?class="gold-mine-hud hud"[\s\S]*?<canvas[\s\S]*?data-game-overlay/);
  assert.match(page, /id="game-hint" hidden/);
  assert.match(page, /Thợ mỏ vận hành tời/);
  assert.match(page, /Mạch <em>Vàng<\/em>/);
  assert.match(page, /<progress id="gold-progress"/);
  assert.match(page, /<dialog class="gold-shop" id="shop"/);
  const controller = file('src/pages/dao-vang.js');
  assert.match(controller, /engine\.js\?v=mine3/);
  assert.match(controller, /ITEMS\[range\[0\]\]\.value/);
  for (const image of ['mine', 'miner']) {
    const bytes = readFileSync(new URL(`../../assets/images/games/mach-vang/${image}.webp`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
  }
  assert.match(file('src/features/gold-miner/renderer.js'), /rig-art\.js\?v=mine3/);
  assert.doesNotMatch(page, /ARCADE TOBIRIFT|class="game-related"/);
  assert.match(file('src/pages/dao-vang.js'), /gold-miner\/records\.js\?v=mine2/);
});

test('new records remain monotonic and separate from prior classic and dial, including restricted storage', () => {
  const records = new Map([[LEGACY_CASH_KEY, '5000'], ['tobirift:dao-vang:best', '100'], [SOUND_KEY, 'off']]);
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value) };
  assert.equal(readScore(storage, BEST_CASH_KEY), 0);
  assert.equal(storeScore(storage, BEST_CASH_KEY, 800), 800);
  assert.equal(storeScore(storage, BEST_CASH_KEY, 750), 800);
  assert.equal(storeScore(storage, BEST_LEVEL_KEY, 1), 1);
  assert.equal(records.get(LEGACY_CASH_KEY), '5000');
  assert.equal(records.get(SOUND_KEY), 'off');
  assert.equal(readScore(null, BEST_CASH_KEY), 0);
  assert.equal(storeScore(null, BEST_CASH_KEY, 700), 700);
});

test('Mạch Vàng projects centers across the full board and does not stretch sprites', () => {
  const wide = sceneProjection(960, 480);
  assert.deepEqual([wide.sx, wide.sy], [1.5, 1]);
  assert.equal(wide.scale, 1.15);
  const tall = sceneProjection(320, 480);
  assert.deepEqual([tall.sx, tall.sy], [.5, 1]);
  assert.equal(tall.scale, Math.sqrt(.5));
  const page = file('games/dao-vang.html');
  const renderer = file('src/features/gold-miner/renderer.js');
  assert.match(renderer, /createMockRig\(ctx, miner, onReady\)/);
  assert.match(renderer, /rig\.drawHook\(x, y\)/);
  assert.match(page, /id="gold-canvas"/);
});
