import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPanelView,
  buildStatusText,
  formatRecord,
} from '../../src/features/noi-cap/panel-views.js';

const layouts = {
  'full-16x9': { cols: 16, rows: 9 },
  'compact-6x8': { cols: 6, rows: 8 },
};
const stages = [
  { gravityId: 'fixed' },
  { gravityId: 'down' },
  { gravityId: 'up' },
];
const callbacks = {
  closeMenu: () => {},
  restart: () => {},
  resume: () => {},
  requestShuffle: () => {},
  cancelShuffle: () => {},
  endRun: () => {},
  nextStage: () => {},
  goLibrary: () => {},
};

const panel = (overrides = {}) => buildPanelView({
  menu: null,
  state: { phase: 'playing', layoutId: 'full-16x9', stageIndex: 1, stageBonus: 200, score: 1500, stagesCleared: 2 },
  layoutId: 'full-16x9',
  layouts,
  stages,
  initialHints: 3,
  initialShuffles: 2,
  callbacks,
  ...overrides,
});

test('formatRecord formats missing and present results', () => {
  assert.equal(formatRecord(null, 9), 'Chưa có');
  assert.match(formatRecord({ score: 1200, stagesCleared: 4 }, 9), /1\.200 điểm · 4\/9 bàn/);
});

test('buildPanelView prioritizes menu overlays over phase views', () => {
  const records = panel({ menu: 'records', layoutId: 'compact-6x8' });
  assert.equal(records.title, 'Bảng thành tích');
  assert.equal(records.ledgerId, 'compact-6x8');
  assert.match(records.detail, /6 × 8/);
  assert.equal(records.onFirst, callbacks.closeMenu);

  const help = panel({ menu: 'help' });
  assert.equal(help.title, 'Cách chơi');
  assert.match(help.detail, /3 gợi ý và 2 lượt đổi/);

  const confirm = panel({ menu: 'confirm' });
  assert.equal(confirm.first, 'Chơi lại');
  assert.equal(confirm.other, 'Đóng');
  assert.equal(confirm.onFirst, callbacks.restart);
  assert.equal(confirm.onOther, callbacks.closeMenu);
});

test('buildPanelView maps every gameplay phase accurately', () => {
  assert.equal(panel({ state: { phase: 'ready' } }).title, 'Mở đường cho linh thú');
  assert.equal(panel({ state: { phase: 'playing' } }), null);

  const pausedManual = panel({ state: { phase: 'paused', pauseReason: 'manual' } });
  assert.match(pausedManual.detail, /Đồng hồ đang dừng/);
  const pausedShuffle = panel({ state: { phase: 'paused', pauseReason: 'shuffle' } });
  assert.match(pausedShuffle.detail, /Đã đổi vị trí/);

  const stuckIdle = panel({ state: { phase: 'stuck', shuffleRequest: null } });
  assert.equal(stuckIdle.first, 'Đổi ô');
  assert.equal(stuckIdle.other, 'Dừng ván');
  const stuckBusy = panel({ state: { phase: 'stuck', shuffleRequest: {} } });
  assert.equal(stuckBusy.first, null);
  assert.equal(stuckBusy.other, 'Hủy đổi');

  const clear = panel({ state: { phase: 'stage-clear', stageIndex: 1, stageBonus: 350 } });
  assert.match(clear.title, /Qua bàn 1!/);
  assert.match(clear.detail, /Dồn xuống/);

  const complete = panel({ state: { phase: 'campaign-complete', layoutId: 'full-16x9', score: 9000, stagesCleared: 3 } });
  assert.equal(complete.ledgerId, 'full-16x9');
  assert.equal(complete.title, 'Hoàn thành 9 bàn!');

  const timeout = panel({ state: { phase: 'lost-timeout', layoutId: 'full-16x9', score: 400, stagesCleared: 1 } });
  assert.equal(timeout.title, 'Hết giờ');

  const abandoned = panel({ state: { phase: 'lost-stuck', notice: 'abandoned', layoutId: 'full-16x9', score: 400, stagesCleared: 1 } });
  assert.equal(abandoned.title, 'Đã dừng ván');
  const outOfShuffles = panel({ state: { phase: 'lost-stuck', notice: 'no-moves', layoutId: 'full-16x9', score: 400, stagesCleared: 1 } });
  assert.equal(outOfShuffles.title, 'Hết lượt đổi');
});

test('buildStatusText handles loading, hint, and standard notices', () => {
  assert.equal(buildStatusText({ pendingStart: {}, state: {}, cols: 16 }), 'Đang tải hình linh thú…');
  assert.equal(
    buildStatusText({ pendingStart: null, state: { notice: 'hint', hint: [0, 17], selected: null }, cols: 16 }),
    'Gợi ý: hàng 1 cột 1 và hàng 2 cột 2.',
  );
  assert.equal(
    buildStatusText({ pendingStart: null, state: { notice: 'hint', hint: [0, 17], selected: 0 }, cols: 16 }),
    'Nối với hàng 2 cột 2.',
  );
  assert.equal(buildStatusText({ pendingStart: null, state: { notice: 'shuffled' }, cols: 16 }), 'Đã đổi vị trí. Bàn mới có lời giải.');
  assert.equal(buildStatusText({ pendingStart: null, state: { notice: 'unknown' }, cols: 16 }), '');
});
