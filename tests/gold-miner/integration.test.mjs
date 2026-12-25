import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GAMES } from '../../data/games.js';
import { BEST_CASH_KEY, BEST_LEVEL_KEY, LEGACY_CASH_KEY, SOUND_KEY, readScore, storeScore } from '../../src/features/gold-miner/records.js';

import { duration, goals, kinds, maps, supplies } from '../../src/features/gold-miner/mach-vang-rules.js';

const file = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

test('the Đào Vàng catalog describes the released rules, not the classic game', () => {
  const description = GAMES.find(game => game.id === 'dao-vang')?.description;
  assert.match(description, new RegExp(`\\b${goals.length} lượt, mỗi lượt ${duration} giây`, 'u'));
  const lower = description.toLocaleLowerCase('vi');
  for (const { name } of Object.values(kinds)) {
    assert.ok(lower.includes(name.toLocaleLowerCase('vi')), `Catalog omits ${name}`);
  }
  assert.match(lower, /đạt chỉ tiêu/);
  assert.match(lower, /mua vật phẩm giữa các lượt/);
  assert.doesNotMatch(lower, /túi bí ẩn|kim cương/);
});

test('the game stays at its listed canonical route and legacy alias', () => {
  const item = GAMES.find(game => game.id === 'dao-vang');
  assert.equal(item?.href, '/games/dao-vang.html');
  assert.match(file('dao-vang.html'), /url=\/games\/dao-vang\.html/);
  const page = file('games/dao-vang.html');
  assert.match(page, /<title>Đào Vàng \| Tobirift<\/title>/);
  assert.match(page, /<h1 class="sr">Đào Vàng<\/h1>/);
  assert.doesNotMatch(page, /class="hero"|id="best"|Kỷ lục|Mạch Vàng/);
  assert.match(page, /data-game-id="dao-vang"/);
  for (const path of ['src/pages/mach-vang.js', 'assets/styles/mach-vang.css']) {
    const version = createHash('sha256').update(file(path)).digest('hex').slice(0, 12);
    assert.ok(page.includes(`/${path}?v=${version}"`), `${path}: stale cache pin`);
  }
  assert.match(page, /<canvas id="field" width="640" height="480"/);
  assert.match(page, /id="cut"[^>]+aria-keyshortcuts="C"/);
  assert.match(page, /<dialog class="shop" id="shop"/);
  assert.match(page, /Thợ mỏ vận hành tời/);
  assert.match(file('src/pages/mach-vang.js'), /'mach-vang-best'/);
  assert.doesNotMatch(page, /\/src\/pages\/dao-vang\.js/);
  // Sprites live in the private R2 bucket, served by the image Worker.
  assert.match(file('src/features/gold-miner/renderer.js'),
    /tobirift-assets\.m-y-m-t\.workers\.dev\/assets\/images\/games\/mach-vang\//);
  assert.match(file('src/pages/mach-vang.js'),
    /tobirift-assets\.m-y-m-t\.workers\.dev\/assets\/images\/games\/mach-vang\/miner\.webp/);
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


test('the released Mạch Vàng keeps the ZIP rules distinct from legacy Đào vàng', () => {
  assert.deepEqual(goals, [480, 680, 850]);
  assert.equal(duration, 45);
  assert.deepEqual(Object.values(kinds).map(k => [k.value, k.speed]), [[180, 145], [320, 230], [25, 94]]);
  assert.deepEqual(supplies.map(({ id, price }) => [id, price]), [['rope',120],['oil',220],['watch',180],['dynamite',90]]);
  assert.deepEqual(maps.map(map => map.length), [10, 10]);
  const game = file('src/pages/mach-vang.js');
  const rules = 'src/features/gold-miner/mach-vang-rules.js';
  assert.ok(game.includes(`mach-vang-rules.js?v=${createHash('sha256').update(file(rules)).digest('hex').slice(0, 12)}`));
  assert.match(game, /if \(index===2\) inventory=inventory\.map\(item=>\(\{\.\.\.item,x:1-item\.x\}\)\);/);
});
