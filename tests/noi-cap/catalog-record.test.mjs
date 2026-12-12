import assert from 'node:assert/strict';
import test from 'node:test';
import { gameRecord } from '../../src/features/catalog/game-card.js';
import { campaignRecordKey, writeCampaignResult } from '../../src/features/noi-cap/records.js';

function withStorage(callback) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try { callback(storage, values); }
  finally {
    delete globalThis.localStorage;
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  }
}

const unranked = { score: -Infinity, hasBest: false, lastPlayed: 0 };

test('Onet library badge uses actual v2 terminal records only, no score or recency sorting', () => {
  withStorage((storage, values) => {
    values.set('tobirift-noi-cap-best', '999');
    values.set('tobirift-noi-cap-last-played', '12345');
    values.set('tobirift:noi-cap:best:v1:full-16x9', '{"schemaVersion":1,"score":10000,"stagesCleared":9}');
    values.set(campaignRecordKey('compact-6x8'), '{"schemaVersion":2,"rulesetVersion":"v1"}');
    assert.deepEqual(gameRecord('noi-cap'), { ...unranked, played: false, label: 'Chưa có kết quả' });

    assert.equal(writeCampaignResult(storage, 'compact-8x6',
      { phase: 'lost-timeout', score: 0, stagesCleared: 0 }).writeStatus, 'saved');
    const snapshot = [...values];
    assert.deepEqual(gameRecord('noi-cap'), { ...unranked, played: true, label: 'Đã chơi' });
    assert.deepEqual([...values], snapshot, 'catalog must not write or migrate records');

    values.delete(campaignRecordKey('compact-8x6'));
    assert.equal(writeCampaignResult(storage, 'full-16x9',
      { phase: 'campaign-complete', score: 11_655, stagesCleared: 9 }).writeStatus, 'saved');
    assert.deepEqual(gameRecord('noi-cap'), { ...unranked, played: true, label: 'Đã chơi' });
  });
});

test('missing or blocked storage is neutral for Onet; other cards keep the existing labels and scores', () => {
  withStorage((_storage, values) => {
    assert.equal(gameRecord('co-caro').label, 'Chưa chơi');
    values.set('tobirift-co-caro-stats', '{"bestStreak":4}');
    assert.equal(gameRecord('co-caro').label, 'Kỷ lục: 4 ván liên tiếp');
    assert.equal(gameRecord('co-caro').hasBest, true);
    values.set('tobirift-2048-best', '8192');
    assert.equal(gameRecord('2048').score, 8192);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true,
      get() { throw new DOMException('Storage disabled', 'SecurityError'); } });
    assert.deepEqual(gameRecord('noi-cap'), { ...unranked, played: false, label: 'Chưa có kết quả' });
  });
});
