// Overlay dùng chung cho các trang game (Memory, Tetris, 2048).
// Hợp đồng DOM: #game-overlay, #overlay-title, #overlay-sub, #overlay-action
// và #overlay-secondary (tùy chọn, chỉ 2048 có nút phụ "Chơi tiếp").

export function createGameOverlay({ overlay, title, sub, action, secondary = null }) {
  return {
    show(tieuDe, phuDe, nhanNut, nhanPhu = null, { focus = true } = {}) {
      title.textContent = tieuDe;
      sub.textContent = phuDe;
      action.textContent = nhanNut;
      if (secondary) {
        secondary.hidden = !nhanPhu;
        if (nhanPhu) secondary.textContent = nhanPhu;
      }
      overlay.hidden = false;
      if (focus) action.focus();
    },
    hide() {
      overlay.hidden = true;
    },
  };
}
