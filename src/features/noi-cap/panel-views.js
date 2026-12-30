export const GRAVITY_TEXT = {
  fixed: 'Đứng yên',
  down: 'Dồn xuống',
  up: 'Dồn lên',
  left: 'Dồn sang trái',
  right: 'Dồn sang phải',
  'vertical-out': 'Dồn lên hai mép trên – dưới',
  'vertical-in': 'Dồn vào giữa theo chiều dọc',
  'horizontal-out': 'Dồn sang hai mép trái – phải',
  'horizontal-in': 'Dồn vào giữa theo chiều ngang',
};

export const NOTICE = {
  'invalid-pair': 'Cặp này chưa nối được.',
  'hints-empty': 'Đã dùng hết gợi ý.',
  stuck: 'Không còn cặp nào để nối.',
  shuffling: 'Đang đổi vị trí…',
  'shuffle-cancelled': 'Đã hủy đổi vị trí.',
  'shuffle-failed': 'Không đổi được. Anh chưa mất lượt.',
  'shuffle-empty': 'Đã hết lượt đổi.',
  shuffled: 'Đã đổi vị trí. Bàn mới có lời giải.',
  paused: 'Đã tạm dừng.',
  timeout: 'Đã hết giờ.',
  'stage-clear': 'Đã qua bàn.',
  'campaign-complete': 'Đã vượt cả chín bàn.',
  'no-moves': 'Không còn cặp để nối và đã hết lượt đổi.',
  abandoned: 'Đã dừng ván. Kết quả này không được ghi vào bảng thành tích.',
};

export const LAYOUT_NAMES = { 'full-16x9': 'Đầy đủ', 'compact-6x8': 'Gọn', 'compact-8x6': 'Gọn' };

export const scoreFormatter = new Intl.NumberFormat('vi-VN');

export function formatRecord(result, stageCount) {
  return result
    ? scoreFormatter.format(result.score) + ' điểm · ' + result.stagesCleared + '/' + stageCount + ' bàn'
    : 'Chưa có';
}

function buildResultView(state, stages, title, reason, callbacks) {
  return {
    title,
    detail: 'Ván này · ' + scoreFormatter.format(state.score) + ' điểm · Qua '
      + state.stagesCleared + '/' + stages.length + ' bàn' + (reason ? '. ' + reason : ''),
    ledgerId: state.layoutId,
    first: 'Chơi lại',
    onFirst: callbacks.restart,
    other: 'Về thư viện',
    onOther: callbacks.goLibrary,
  };
}

export function buildPanelView({
  menu,
  state,
  layoutId,
  layouts,
  stages,
  initialHints,
  initialShuffles,
  callbacks,
}) {
  if (menu === 'records') {
    const { cols, rows } = layouts[layoutId];
    return {
      title: 'Bảng thành tích',
      detail: LAYOUT_NAMES[layoutId] + ' · ' + cols + ' × ' + rows,
      ledgerId: layoutId,
      first: 'Đóng',
      onFirst: callbacks.closeMenu,
    };
  }
  if (menu === 'help') {
    return {
      title: 'Cách chơi',
      detail: 'Chọn hai ô cùng hình. Đường nối tối đa hai góc, kể cả vòng mép. Mũi tên trái/phải đi qua hàng kế tiếp. Enter hoặc Space để chọn. '
        + `Có ${initialHints} gợi ý và ${initialShuffles} lượt đổi khi bắt đầu. `
        + 'Nếu còn ô mà không nối được, đồng hồ dừng. Đổi ô rồi bấm Tiếp tục.',
      first: 'Đóng',
      onFirst: callbacks.closeMenu,
    };
  }
  if (menu === 'confirm') {
    return {
      title: 'Chơi lại từ đầu?',
      detail: 'Ván hiện tại sẽ kết thúc. Thành tích đã lưu vẫn được giữ.',
      first: 'Chơi lại',
      onFirst: callbacks.restart,
      other: 'Đóng',
      onOther: callbacks.closeMenu,
    };
  }

  switch (state.phase) {
    case 'ready':
      return {
        title: 'Mở đường cho linh thú',
        detail: 'Nối hai linh thú giống nhau qua tối đa hai góc. Vượt đủ chín bàn.',
      };
    case 'paused':
      return {
        title: 'Tạm dừng',
        detail: state.pauseReason === 'shuffle'
          ? 'Đã đổi vị trí. Sẵn sàng thì bấm Tiếp tục.'
          : 'Đồng hồ đang dừng. Ván chơi vẫn ở đây.',
        first: 'Tiếp tục',
        onFirst: callbacks.resume,
      };
    case 'stuck':
      return {
        title: state.shuffleRequest ? 'Đang đổi vị trí…' : 'Hết cặp để nối',
        detail: state.shuffleRequest
          ? 'Đang tìm cách sắp lại những quân còn trên bàn.'
          : 'Đồng hồ đang dừng. Đổi ô để tiếp tục; nếu dừng ván, kết quả sẽ không được lưu.',
        first: state.shuffleRequest ? null : 'Đổi ô',
        onFirst: callbacks.requestShuffle,
        other: state.shuffleRequest ? 'Hủy đổi' : 'Dừng ván',
        onOther: state.shuffleRequest ? callbacks.cancelShuffle : callbacks.endRun,
      };
    case 'stage-clear': {
      const nextRule = stages[state.stageIndex]?.gravityId;
      return {
        title: 'Qua bàn ' + state.stageIndex + '!',
        detail: 'Thưởng +' + scoreFormatter.format(state.stageBonus)
          + ' điểm · Bàn tiếp: ' + (GRAVITY_TEXT[nextRule] ?? 'Dồn quân') + '.',
        first: 'Bàn tiếp theo',
        onFirst: callbacks.nextStage,
      };
    }
    case 'campaign-complete':
      return buildResultView(state, stages, 'Hoàn thành 9 bàn!', '', callbacks);
    case 'lost-timeout':
      return buildResultView(state, stages, 'Hết giờ', '', callbacks);
    case 'lost-stuck':
      return state.notice === 'abandoned'
        ? buildResultView(state, stages, 'Đã dừng ván', 'Kết quả này không được lưu.', callbacks)
        : buildResultView(state, stages, 'Hết lượt đổi', 'Không còn cặp để nối.', callbacks);
    default:
      return null;
  }
}

export function buildStatusText({ pendingStart, state, cols }) {
  if (pendingStart) return 'Đang tải hình linh thú…';
  if (state.notice === 'hint' && state.hint) {
    const hintPosition = (index) => 'hàng ' + (Math.floor(index / cols) + 1) + ' cột ' + (index % cols + 1);
    return state.selected === null
      ? 'Gợi ý: ' + state.hint.map(hintPosition).join(' và ') + '.'
      : 'Nối với ' + hintPosition(state.hint.find((index) => index !== state.selected)) + '.';
  }
  return NOTICE[state.notice] || '';
}
