import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { restoreLibraryReturn } from '../features/catalog/return-link.js';
import {
  INITIAL_HINTS, INITIAL_SHUFFLES, LAYOUTS, STAGES, RULESET_VERSION, ROUND_MS,
  createGame, reduceGame, remainingMs, formatClock,
  buildShuffle, readCampaignRecords, writeCampaignResult,
} from '../features/noi-cap/index.js?v=6787b8a85eba';
import { getTileArt, NOI_CAP_SOUNDS, TILE_ART } from '../features/noi-cap/art.js';
import { isRepeatedGameActivation, nextOccupiedTile } from '../features/noi-cap/navigation.js';

import { createMascotFeedback } from '../features/noi-cap/mascot.js?v=8de8d5cf4c65';

const byId = (id) => document.getElementById(id);
const game = document.querySelector('.nc-game');
const frame = byId('game-frame');
const mascot = createMascotFeedback(byId('game-mascot'));
const area = byId('play-area');
const board = byId('board');
const field = byId('board-field');
const scroll = byId('board-scroll');
const line = byId('match-line');
const panel = byId('game-panel');
const panelContent = panel.querySelector('.nc-panel');
const start = byId('game-start');
const primary = byId('game-confirm');
const secondary = byId('game-alternate');
const help = byId('game-help');
const ledger = byId('game-ledger');
const records = byId('game-records');
const sound = byId('game-sound');
const fullscreen = byId('game-fullscreen');
const shuffle = byId('game-shuffle');
const hint = byId('game-hint');
const pause = byId('game-pause');
const replay = byId('game-replay');
const status = byId('game-status');
const header = document.querySelector('.site-header');
const libraryReturn = document.querySelector('#library-return .game-category-link');
const MATCH_LINE_MS = 400;
const ARTWORK_START_WAIT_MS = 2500;
const scoreFormatter = new Intl.NumberFormat('vi-VN');
const cells = [];


initThemeToggle();
restoreLibraryReturn(libraryReturn);

let state = createGame();
let menu = null;
let menuOrigin = null;
let soundOn = true;
let actionPrimary;
let actionSecondary;
let drawnLayout;
let focusIndex = -1;
let lastLine = null;
let lineTimer = 0;
let displayedLineToken = null;
let displayedStatus;
let worker;
let workerJob = null;
let fullscreenOrigin = null;
let recordWriteStatus = null;
let pendingStart = null;
let artworkReady = false;
// Keep the preloaded image objects alive for the page lifetime, so all stage
// layouts can reuse the same 36 small local assets, not just the first board.
const artwork = TILE_ART.map(({ src }) => {
  const image = new Image();
  image.src = src;
  return image;
});
const artworkSettled = Promise.allSettled(artwork.map(image => image.decode())).then(() => {
  artworkReady = true;
});

const GRAVITY_TEXT = {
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
const NOTICE = {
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

function browserStorage() {
  try { return window.localStorage; } catch { return null; }
}

const layoutNames = { 'full-16x9': 'Đầy đủ', 'compact-6x8': 'Gọn', 'compact-8x6': 'Gọn' };

function rememberResult(action) {
  if (action.type === 'START' || action.type === 'REPLAY') recordWriteStatus = null;
  if (action.type === 'END_RUN' || state.notice === 'abandoned' ||
      !['campaign-complete', 'lost-timeout', 'lost-stuck'].includes(state.phase)) return;
  const { layoutId, phase, score, stagesCleared } = state;
  recordWriteStatus = writeCampaignResult(browserStorage(), layoutId, { phase, score, stagesCleared }).writeStatus;
}

function formatRecord(result) {
  return result ? scoreFormatter.format(result.score) + ' điểm · ' + result.stagesCleared + '/' + STAGES.length + ' bàn' : 'Chưa có';
}

function displayRecords(layoutId) {
  const snapshot = readCampaignRecords(browserStorage(), layoutId);
  changeText(byId('best'), formatRecord(snapshot.completed));
  changeText(byId('unfinished-best'), formatRecord(snapshot.unfinished));
  changeText(byId('ledger-note'), snapshot.storageStatus === 'unavailable' || recordWriteStatus === 'unavailable'
    ? 'Không thể lưu trên trình duyệt này.'
    : snapshot.storageStatus === 'corrupt'
      ? 'Dữ liệu cũ không đọc được. Ván mới vẫn lưu bình thường.'
      : 'Chỉ lưu trên thiết bị này, riêng theo cỡ bàn.');
}
const SOUND_PROFILES = {
  select: 0.35,
  link: 0.45,
  miss: 0.4,
  clear: 0.5,
};

function playSound(name) {
  const src = NOI_CAP_SOUNDS[name];
  if (!soundOn || !src) return;
  try {
    const audio = new Audio(src);
    audio.volume = SOUND_PROFILES[name] ?? 0.45;
    void audio.play().catch(() => {});
  } catch {}
}

// CSS selects the initial geometry before JavaScript boots. Lock it once Start dispatches.
function chosenLayout() {
  const id = getComputedStyle(game).getPropertyValue('--nc-auto-layout').trim();
  return Object.hasOwn(LAYOUTS, id) ? id : 'full-16x9';
}
function refreshReadyLayout() {
  if (state.phase !== 'ready') return;
  const id = chosenLayout();
  if (board.dataset.layout !== id) render();
}

function setStatus(message) {
  if (message !== displayedStatus) {
    status.textContent = message;
    displayedStatus = message;
  }
}

function setClock() {
  const ms = state.phase === 'ready' ? ROUND_MS : remainingMs(state, performance.now());
  const formatted = formatClock(ms);
  if (byId('time').textContent !== formatted) byId('time').textContent = formatted;
  byId('time-bar').style.transform = 'scaleX(' + Math.max(0, Math.min(1, ms / ROUND_MS)) + ')';
  frame.dataset.urgent = String(state.phase === 'playing' && ms <= 30000);
}

function constructGrid(layoutId) {
  if (layoutId === drawnLayout) return;
  drawnLayout = layoutId;
  cells.length = 0;
  board.replaceChildren();
  focusIndex = -1;
  scroll.scrollTop = 0;
  scroll.scrollLeft = 0;
  const { rows, cols } = LAYOUTS[layoutId];
  board.style.setProperty('--nc-columns', cols);
  board.setAttribute('aria-rowcount', String(rows));
  board.setAttribute('aria-colcount', String(cols));
  board.setAttribute('aria-label', 'Bàn nối linh thú ' + cols + ' cột, ' + rows + ' hàng');
  const rowsNode = document.createDocumentFragment();
  for (let row = 0; row < rows; row += 1) {
    const rowNode = document.createElement('div');
    rowNode.className = 'nc-row';
    rowNode.setAttribute('role', 'row');
    for (let col = 0; col < cols; col += 1) {
      const cell = document.createElement('div');
      const button = document.createElement('button');
      const image = document.createElement('img');
      const fallback = document.createElement('span');
      cell.className = 'nc-cell';
      cell.setAttribute('role', 'gridcell');
      button.className = 'nc-tile';
      button.type = 'button';
      button.tabIndex = -1;
      button.dataset.index = String(row * cols + col);
      button.dataset.row = String(row);
      button.dataset.col = String(col);
      image.alt = '';
      image.draggable = false;
      image.decoding = 'async';
      fallback.className = 'nc-tile-fallback';
      fallback.setAttribute('aria-hidden', 'true');
      fallback.hidden = true;
      const syncArtwork = () => syncTileArtwork(image, fallback);
      image.addEventListener('error', syncArtwork);
      image.addEventListener('load', syncArtwork);
      button.append(image, fallback);
      cell.append(button);
      rowNode.append(cell);
      cells.push({ cell, button, image, fallback, kind: undefined });
    }
    rowsNode.append(rowNode);
  }
  board.append(rowsNode);
}

function moveFocusIndex(index) {
  if (index === focusIndex) return;
  if (cells[focusIndex]) cells[focusIndex].button.tabIndex = -1;
  focusIndex = index;
  if (cells[index]) cells[index].button.tabIndex = 0;
}

function visibleBottom() { return window.visualViewport?.height ?? window.innerHeight; }
function pageTop() {
  return document.fullscreenElement === frame ? 0 : Math.max(0, header.getBoundingClientRect().bottom);
}

function visibleWithin(element, region = null) {
  const rect = element.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return false;
  const clip = region?.getBoundingClientRect();
  return rect.bottom > Math.max(pageTop(), clip?.top ?? 0) + 8 &&
    rect.top < Math.min(visibleBottom(), clip?.bottom ?? Infinity) - 8 &&
    rect.right > Math.max(0, clip?.left ?? 0) + 8 && rect.left < Math.min(innerWidth, clip?.right ?? Infinity) - 8;
}

function revealPageElement(element) {
  const r = element.getBoundingClientRect();
  const top = pageTop() + 5;
  const bottom = visibleBottom() - 5;
  if (r.top < top) {
    (document.fullscreenElement === frame ? frame : window).scrollBy({ top: r.top - top, behavior: 'instant' });
  } else if (r.bottom > bottom) {
    (document.fullscreenElement === frame ? frame : window).scrollBy({ top: r.bottom - bottom, behavior: 'instant' });
  }
}

function revealTile(button) {
  // Use two explicit scroll owners; never pan the entire document sideways.
  const item = button.getBoundingClientRect();
  const own = scroll.getBoundingClientRect();
  if (item.left < own.left + 3) scroll.scrollLeft -= own.left + 3 - item.left;
  else if (item.right > own.left + scroll.clientWidth - 3) {
    scroll.scrollLeft += item.right - (own.left + scroll.clientWidth - 3);
  }
  if (item.top < own.top + 3) scroll.scrollTop -= own.top + 3 - item.top;
  else if (item.bottom > own.top + scroll.clientHeight - 3) {
    scroll.scrollTop += item.bottom - (own.top + scroll.clientHeight - 3);
  }
  revealPageElement(button);
}

function focusButton(button, { reveal = true } = {}) {
  if (!button || button.hidden || button.disabled) return;
  button.focus({ preventScroll: true });
  if (reveal) revealPageElement(button);
}

function focusTile(index, reveal) {
  if (!state.board?.length) return;
  const next = state.board[index] != null ? index : nearestTile(state.board, index);
  if (next < 0 || !cells[next]) return;
  moveFocusIndex(next);
  const button = cells[next].button;
  button.focus({ preventScroll: true });
  if (reveal) revealTile(button);
}

function nearestTile(tiles, old) {
  const { cols } = LAYOUTS[state.layoutId];
  if (old < 0) return tiles.findIndex((tile) => tile != null);
  const x = old % cols;
  const y = Math.floor(old / cols);
  let best = -1;
  let distance = Infinity;
  tiles.forEach((tile, index) => {
    if (tile == null) return;
    const d = Math.abs(index % cols - x) + Math.abs(Math.floor(index / cols) - y);
    if (d < distance) { best = index; distance = d; }
  });
  return best;
}

function syncTileArtwork(image, fallback) {
  // Browsers may continue painting the last decoded image while a new src loads.
  const ready = image.complete && image.naturalWidth > 0 && image.currentSrc === image.src;
  image.hidden = !ready;
  fallback.hidden = ready;
}

function renderTile(index, kind, selected, matched, hinted) {
  const slot = cells[index];
  if (slot.kind !== kind) {
    slot.kind = kind;
    if (kind == null) {
      slot.cell.setAttribute('aria-hidden', 'true');
      slot.button.hidden = true;
      delete slot.button.dataset.kind;
    } else {
      const { name, short, src } = getTileArt(kind + 1);
      slot.cell.removeAttribute('aria-hidden');
      slot.button.hidden = false;
      slot.button.dataset.kind = String(kind);
      slot.button.setAttribute('aria-label', name + ', hàng ' + (Number(slot.button.dataset.row) + 1) + ', cột ' + (Number(slot.button.dataset.col) + 1));
      slot.fallback.textContent = short ?? name;
      // A previously failed resource can retry on a later assignment, not on each render.
      if (slot.image.getAttribute('src') !== src || (slot.image.complete && !slot.image.naturalWidth)) {
        slot.image.src = src;
      }
      syncTileArtwork(slot.image, slot.fallback);
    }
  }
  const active = String(index === selected);
  const pair = String(Boolean(matched?.includes(index)));
  const clue = String(Boolean(hinted?.includes(index)));
  if (slot.button.dataset.selected !== active) {
    slot.button.dataset.selected = active;
    slot.button.setAttribute('aria-pressed', active);
  }
  if (slot.button.dataset.matched !== pair) slot.button.dataset.matched = pair;
  if (slot.button.dataset.hint !== clue) {
    slot.button.dataset.hint = clue;
    if (clue === 'true') slot.button.setAttribute('aria-description', 'Ô được gợi ý');
    else slot.button.removeAttribute('aria-description');
  }
}

function drawRoute() {
  if (!lastLine || scroll.hidden) {
    line.setAttribute('hidden', '');
    return;
  }
  const { cols, rows } = LAYOUTS[state.layoutId];
  const outer = field.getBoundingClientRect();
  const first = cells[0]?.cell.getBoundingClientRect();
  const second = cells[1]?.cell.getBoundingClientRect();
  const below = cells[cols]?.cell.getBoundingClientRect();
  if (!first || !second || !below || outer.width === 0) return;
  const dx = second.left - first.left;
  const dy = below.top - first.top;
  const x0 = first.left - outer.left + first.width / 2;
  const y0 = first.top - outer.top + first.height / 2;
  const edge = 3.75;
  const coords = lastLine.path.map(({ x, y }) => [
    x < 0 ? edge : x >= cols ? outer.width - edge : x0 + x * dx,
    y < 0 ? edge : y >= rows ? outer.height - edge : y0 + y * dy,
  ].join(',')).join(' ');
  line.querySelectorAll('polyline').forEach((poly) => poly.setAttribute('points', coords));
  // SVG elements do not reflect the HTML .hidden property.
  line.removeAttribute('hidden');
}

const MENU_VIEWS = {
  records: () => {
    const id = state.phase === 'ready' ? chosenLayout() : state.layoutId;
    const { cols, rows } = LAYOUTS[id];
    return {
      title: 'Bảng thành tích',
      detail: layoutNames[id] + ' · ' + cols + ' × ' + rows,
      ledgerId: id,
      first: 'Đóng',
      onFirst: closeMenu,
    };
  },
  help: () => ({
    title: 'Cách chơi',
    detail: 'Chọn hai ô cùng hình. Đường nối tối đa hai góc, kể cả vòng mép. Mũi tên trái/phải đi qua hàng kế tiếp. Enter hoặc Space để chọn. ' +
      `Có ${INITIAL_HINTS} gợi ý và ${INITIAL_SHUFFLES} lượt đổi khi bắt đầu. ` +
      'Nếu còn ô mà không nối được, đồng hồ dừng. Đổi ô rồi bấm Tiếp tục.',
    first: 'Đóng',
    onFirst: closeMenu,
  }),
  confirm: () => ({
    title: 'Chơi lại từ đầu?',
    detail: 'Ván hiện tại sẽ kết thúc. Thành tích đã lưu vẫn được giữ.',
    first: 'Chơi lại',
    onFirst: restart,
    other: 'Đóng',
    onOther: closeMenu,
  }),
};

const PHASE_VIEWS = {
  ready: () => ({
    title: 'Mở đường cho linh thú',
    detail: 'Nối hai linh thú giống nhau qua tối đa hai góc. Vượt đủ chín bàn.',
  }),
  paused: () => ({
    title: 'Tạm dừng',
    detail: state.pauseReason === 'shuffle'
      ? 'Đã đổi vị trí. Sẵn sàng thì bấm Tiếp tục.'
      : 'Đồng hồ đang dừng. Ván chơi vẫn ở đây.',
    first: 'Tiếp tục',
    onFirst: () => command({ type: 'RESUME' }, 'board'),
  }),
  stuck: () => ({
    title: state.shuffleRequest ? 'Đang đổi vị trí…' : 'Hết cặp để nối',
    detail: state.shuffleRequest ? 'Đang tìm cách sắp lại những quân còn trên bàn.'
      : 'Đồng hồ đang dừng. Đổi ô để tiếp tục; nếu dừng ván, kết quả sẽ không được lưu.',
    first: state.shuffleRequest ? null : 'Đổi ô',
    onFirst: requestShuffle,
    other: state.shuffleRequest ? 'Hủy đổi' : 'Dừng ván',
    onOther: state.shuffleRequest ? cancelShuffle : () => command({ type: 'END_RUN' }, 'panel'),
  }),
  'stage-clear': () => {
    const nextRule = STAGES[state.stageIndex]?.gravityId;
    return {
      title: 'Qua bàn ' + state.stageIndex + '!',
      detail: 'Thưởng +' + scoreFormatter.format(state.stageBonus) + ' điểm · Bàn tiếp: ' + (GRAVITY_TEXT[nextRule] ?? 'Dồn quân') + '.',
      first: 'Bàn tiếp theo',
      onFirst: () => command({ type: 'NEXT_STAGE' }, 'board'),
    };
  },
  'campaign-complete': () => resultView('Hoàn thành 9 bàn!'),
  'lost-timeout': () => resultView('Hết giờ'),
  'lost-stuck': () => state.notice === 'abandoned'
    ? resultView('Đã dừng ván', 'Kết quả này không được lưu.')
    : resultView('Hết lượt đổi', 'Không còn cặp để nối.'),
};

function viewFor() {
  return (MENU_VIEWS[menu] ?? PHASE_VIEWS[state.phase])?.() ?? null;
}

function resultView(title, reason = '') {
  return {
    title,
    detail: 'Ván này · ' + scoreFormatter.format(state.score) + ' điểm · Qua ' + state.stagesCleared + '/' + STAGES.length + ' bàn' + (reason ? '. ' + reason : ''),
    ledgerId: state.layoutId,
    first: 'Chơi lại',
    onFirst: restart,
    other: 'Về thư viện',
    onOther: () => { location.href = libraryReturn.href; },
  };
}

function changeText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

function renderPanel(view) {
  panel.hidden = !view;
  panel.toggleAttribute('data-paused', Boolean(view && !menu && state.phase === 'paused'));
  // These panels don't lock the page. Give them a name and keep dismissal
  // available after a player tabs outside, without trapping other page tools.
  const namedDialog = Boolean(view && (menu || state.phase === 'paused'));
  if (namedDialog) {
    panelContent.setAttribute('role', 'dialog');
    panelContent.setAttribute('aria-labelledby', 'panel-title');
    panelContent.setAttribute('aria-describedby', 'panel-detail');
  } else {
    panelContent.removeAttribute('role');
    panelContent.removeAttribute('aria-labelledby');
    panelContent.removeAttribute('aria-describedby');
  }
  if (!view) return;
  const opening = state.phase === 'ready' && !menu;
  changeText(byId('panel-title'), view.title);
  changeText(byId('panel-detail'), view.detail);
  ledger.hidden = !view.ledgerId;
  if (view.ledgerId) displayRecords(view.ledgerId);
  start.hidden = !opening;
  start.disabled = false;
  primary.hidden = opening || !view.first;
  secondary.hidden = opening || !view.other;
  if (view.first) changeText(primary, view.first);
  if (view.other) changeText(secondary, view.other);
  actionPrimary = view.onFirst;
  actionSecondary = view.onOther;
}

function render() {
  const ready = state.phase === 'ready';
  const view = state.transition && !menu ? null : viewFor();
  const displayed = state.transition?.beforeBoard ?? state.board;
  frame.dataset.phase = area.dataset.phase = board.dataset.phase = state.phase;
  board.dataset.stage = String(state.stageIndex ?? 1);
  const layoutId = ready ? chosenLayout() : state.layoutId;
  board.dataset.layout = layoutId;
  board.setAttribute('aria-busy', String(Boolean(state.transition || state.shuffleRequest)));
  byId('stage').textContent = (state.stageIndex ?? 1) + '/' + STAGES.length;
  byId('score').textContent = scoreFormatter.format(state.score ?? 0);
  byId('hints-left').textContent = String(state.hintsLeft);
  byId('shuffles-left').textContent = String(state.shufflesLeft);
  setClock();
  renderPanel(view);
  scroll.inert = Boolean(view);
  scroll.dataset.blocked = String(Boolean(view));
  const { cols, rows } = LAYOUTS[layoutId];
  constructGrid(layoutId);
  if (ready) {
    changeText(byId('gravity-label'), GRAVITY_TEXT[STAGES[0].gravityId]);
    changeText(byId('pairs-left'), (cols * rows / 2) + ' cặp');
    moveFocusIndex(-1);
    cells.forEach((_, index) => renderTile(index, null, null, null, null));
  } else {
    const currentRule = STAGES[state.stageIndex - 1].gravityId;
    changeText(byId('gravity-label'), GRAVITY_TEXT[currentRule]);
    changeText(byId('pairs-left'), state.board.filter((tile) => tile != null).length / 2 + ' cặp');
    displayed.forEach((kind, index) => renderTile(index, kind, state.selected, state.transition?.matched, state.hint));
    if (focusIndex < 0 || displayed[focusIndex] == null) moveFocusIndex(nearestTile(displayed, focusIndex));
  }
  const matchLocked = Boolean(state.transition);
  const playing = state.phase === 'playing' && !menu;
  const playable = playing && !state.shuffleRequest;
  // Keep the native input lock without flashing the toolbar for each match.
  const setControl = (button, unavailable) => {
    button.disabled = unavailable || matchLocked;
    button.toggleAttribute('data-match-locked', matchLocked && !unavailable);
  };
  setControl(hint, !playable || state.hintsLeft < 1);
  setControl(shuffle, !playing || state.shufflesLeft < 1);
  changeText(shuffle.querySelector('.nc-tool-text'), state.shuffleRequest ? 'Hủy đổi' : 'Đổi ô');
  setControl(pause, !playable);
  setControl(records, Boolean(state.shuffleRequest));
  setControl(help, Boolean(state.shuffleRequest));
  setControl(replay, ready);
  shuffle.setAttribute('aria-busy', String(Boolean(state.shuffleRequest)));
  const hintPosition = (index) => 'hàng ' + (Math.floor(index / cols) + 1) + ' cột ' + (index % cols + 1);
  const hintStatus = state.notice === 'hint' && state.hint
    ? (state.selected === null
      ? 'Gợi ý: ' + state.hint.map(hintPosition).join(' và ') + '.'
      : 'Nối với ' + hintPosition(state.hint.find((index) => index !== state.selected)) + '.')
    : '';
  setStatus(pendingStart ? 'Đang tải hình linh thú…' : hintStatus || NOTICE[state.notice] || '');
}

function settleRoute() {
  const effect = state.transition;
  if (!effect) {
    clearTimeout(lineTimer);
    lastLine = displayedLineToken = null;
    line.setAttribute('hidden', '');
    return;
  }
  if (displayedLineToken === effect.token) return;
  clearTimeout(lineTimer);
  lastLine = effect;
  displayedLineToken = effect.token;
  drawRoute();
  lineTimer = setTimeout(() => command({ type: 'TRANSITION_DONE', token: effect.token }), MATCH_LINE_MS);
}

function sameToken(a, b) {
  return Boolean(a && b && a.runId === b.runId && a.stageId === b.stageId &&
    a.revision === b.revision && a.transitionId === b.transitionId);
}

function finishShuffle(token, result) {
  if (!sameToken(workerJob?.token, token)) return;
  workerJob = null;
  command({ type: 'SHUFFLE_COMMIT', token, result }, 'return-panel');
}

function fallbackShuffle(request) {
  // Keep Cancel responsive before the bounded synchronous fallback begins.
  setTimeout(() => {
    if (!sameToken(workerJob?.token, request.token)) return;
    let result;
    try { result = buildShuffle(request); } catch {}
    finishShuffle(request.token, result);
  }, 0);
}

function startShuffle(request) {
  if (!request || sameToken(workerJob?.token, request.token)) return;
  workerJob = request;
  try {
    if (!worker) {
      const instance = new Worker(new URL('../features/noi-cap/shuffle-worker.js', import.meta.url), { type: 'module' });
      worker = instance;
      const recover = () => {
        if (worker !== instance) return;
        instance.terminate();
        worker = null;
        if (workerJob) fallbackShuffle(workerJob);
      };
      instance.addEventListener('message', ({ data }) => {
        if (worker === instance) finishShuffle(data?.token, data?.result);
      });
      instance.addEventListener('error', recover);
      instance.addEventListener('messageerror', recover);
    }
    worker.postMessage(request);
  } catch {
    worker?.terminate();
    worker = null;
    // Some browsers reject module workers before the load event.
    fallbackShuffle(request);
  }
}

function resolveFocusAction({ focus, showingPanel, scrollHidden, menu, priorOverlay, state, previous, oldIndex, ownedVisible, ownedVisibleTile }) {
  if (focus === 'board' && !showingPanel && !scrollHidden) return 'board';
  if (focus === 'start' && state.phase === 'ready') return 'start';
  if (showingPanel && (focus === 'panel' || (focus === 'return-panel' && ownedVisible))) return 'panel';
  if (showingPanel && !menu && (!priorOverlay || previous.transition) && ownedVisible) return 'panel';
  if (!showingPanel && oldIndex >= 0 && !state.transition && state.board[oldIndex] == null && ownedVisibleTile) return 'tile';
  return null;
}

function command(action, focus = null) {
  const previous = state;
  const active = document.activeElement;
  const oldIndex = active?.matches('#board button') ? +active.dataset.index : -1;
  const ownedVisibleTile = oldIndex >= 0 && visibleWithin(active, scroll);
  const ownedVisible = active && frame.contains(active) && visibleWithin(active, oldIndex >= 0 ? scroll : null);
  const priorOverlay = viewFor();
  const now = performance.now();
  state = reduceGame(state, action, now);
  if (state === previous && !focus) return;
  if (state.phase !== previous.phase) rememberResult(action);
  const linkedPair = action.type === 'SELECT' && state.transition && state.transition !== previous.transition;
  if (linkedPair) mascot.match(now);
  else if (state.phase !== previous.phase || state.stageIndex !== previous.stageIndex) mascot.reset();
  if (action.type === 'SELECT') {
    if (linkedPair) {
      playSound(state.phase === 'stage-clear' || state.phase === 'campaign-complete' ? 'clear' : 'link');
    } else if (state.notice === 'invalid-pair' && state.selected !== previous.selected) playSound('miss');
    else if (state.selected !== previous.selected && state.selected != null) playSound('select');
  }
  if (state.shuffleRequest == null && sameToken(workerJob?.token, previous.shuffleRequest?.token)) workerJob = null;
  render();
  settleRoute();
  if (state.shuffleRequest && state.shuffleRequest !== previous.shuffleRequest) startShuffle(state.shuffleRequest);
  const showingPanel = !panel.hidden;
  const focusTarget = resolveFocusAction({ focus, showingPanel, scrollHidden: scroll.hidden, menu, priorOverlay, state, previous, oldIndex, ownedVisible, ownedVisibleTile });
  if (focusTarget === 'board') focusTile(action.type === 'RESUME' ? focusIndex : -1, true);
  else if (focusTarget === 'start') focusButton(start);
  else if (focusTarget === 'panel') focusButton(primary.hidden ? secondary : primary);
  else if (focusTarget === 'tile') focusTile(oldIndex, true);
}

function closeMenu() {
  const origin = menuOrigin;
  menu = menuOrigin = null;
  render();
  if (state.phase === 'ready') focusButton(origin ?? start);
  else if (!panel.hidden) focusButton(primary.hidden ? secondary : primary);
  else focusButton(help);
}

function cancelPendingStart() {
  if (!pendingStart) return;
  pendingStart = null;
  start.removeAttribute('aria-disabled');
  setStatus('');
}

function openMenu(next, opener) {
  if (state.transition || state.shuffleRequest) return;
  cancelPendingStart();
  menu = next;
  menuOrigin = opener;
  if (state.phase === 'playing') command({ type: 'PAUSE', reason: next === 'help' ? 'guide' : 'manual' }, 'panel');
  else {
    render();
    focusButton(primary);
  }
}

function restart() {
  menu = menuOrigin = null;
  command({ type: 'REPLAY' }, 'start');
  scroll.scrollTop = 0;
  scroll.scrollLeft = 0;
}

function requestShuffle() {
  command({ type: 'SHUFFLE_REQUEST' });
  if (!panel.hidden && state.shuffleRequest) focusButton(secondary);
}

function cancelShuffle() {
  const token = state.shuffleRequest?.token;
  if (token != null) command({ type: 'SHUFFLE_CANCEL', token }, 'panel');
}

// The focused button may change from a tile to Next during one held key.
frame.addEventListener('keydown', (event) => {
  if (event.target.closest('button') && isRepeatedGameActivation(event)) event.preventDefault();
}, { capture: true });

board.addEventListener('click', (event) => {
  const button = event.target.closest('.nc-tile');
  if (!button || !board.contains(button) || state.phase !== 'playing' || state.transition || state.shuffleRequest) return;
  const index = +button.dataset.index;
  moveFocusIndex(index);
  command({ type: 'SELECT', index });
});
board.addEventListener('focusin', (event) => {
  if (event.target.matches('.nc-tile')) moveFocusIndex(+event.target.dataset.index);
});
board.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || state.phase !== 'playing') return;
  if (event.key === 'Escape') {
    event.preventDefault();
    command({ type: 'CLEAR_SELECTION' });
    return;
  }
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key) ||
      state.transition || state.shuffleRequest) return;
  event.preventDefault();
  const { cols } = LAYOUTS[state.layoutId];
  const index = nextOccupiedTile(state.board, cols, focusIndex, event.key);
  if (index !== -1) focusTile(index, true);
});

start.addEventListener('click', async () => {
  if (pendingStart || menu || state.phase !== 'ready') return;
  if (!artworkReady) {
    const request = {};
    pendingStart = request;
    start.setAttribute('aria-disabled', 'true');
    setStatus('Đang tải hình linh thú…');
    let timeout;
    await Promise.race([
      artworkSettled,
      new Promise(resolve => { timeout = setTimeout(resolve, ARTWORK_START_WAIT_MS); }),
    ]);
    clearTimeout(timeout);
    if (pendingStart !== request) return;
    pendingStart = null;
    start.removeAttribute('aria-disabled');
  }
  const seed = typeof crypto?.getRandomValues === 'function'
    ? crypto.getRandomValues(new Uint32Array(1))[0]
    : Math.floor(Math.random() * 0x100000000);
  const active = document.activeElement;
  const ownsFocus = (active === start || active === document.body) && visibleWithin(start);
  command({ type: 'START', layoutId: chosenLayout(), seed }, ownsFocus ? 'board' : null);
});
window.addEventListener('resize', refreshReadyLayout);
document.addEventListener('keydown', (event) => {
  if (!menu || event.defaultPrevented || event.key !== 'Escape' || event.altKey ||
      event.ctrlKey || event.metaKey || event.shiftKey) return;
  const openDialog = event.target.closest?.('dialog[open], [role="dialog"], [role="alertdialog"]');
  if (openDialog && openDialog !== panelContent) return;
  event.preventDefault();
  closeMenu();
});
primary.addEventListener('click', () => actionPrimary?.());
secondary.addEventListener('click', () => actionSecondary?.());
help.addEventListener('click', () => openMenu('help', help));
records.addEventListener('click', () => openMenu('records', records));
hint.addEventListener('click', () => command({ type: 'HINT' }));
shuffle.addEventListener('click', () => state.shuffleRequest ? cancelShuffle() : requestShuffle());
pause.addEventListener('click', () => command({ type: 'PAUSE', reason: 'manual' }, 'panel'));
replay.addEventListener('click', () => openMenu('confirm', replay));

sound.addEventListener('click', () => {
  soundOn = !soundOn;
  sound.setAttribute('aria-pressed', String(soundOn));
  sound.querySelector('use').setAttribute('href', soundOn ? '#nc-sound' : '#nc-muted');
});
fullscreen.hidden = !document.fullscreenEnabled || typeof frame.requestFullscreen !== 'function';
fullscreen.addEventListener('click', async () => {
  if (document.fullscreenElement === frame) {
    await document.exitFullscreen?.().catch(() => {});
    return;
  }
  fullscreenOrigin = { top: window.scrollY, buttonOwned: document.activeElement === fullscreen };
  await frame.requestFullscreen().catch(() => { fullscreenOrigin = null; });
});
document.addEventListener('fullscreenchange', () => {
  const active = document.fullscreenElement === frame;
  fullscreen.setAttribute('aria-pressed', String(active));
  fullscreen.setAttribute('aria-label', active ? 'Thoát toàn màn hình' : 'Toàn màn hình');
  if (!active && fullscreenOrigin) {
    if (fullscreenOrigin.buttonOwned && document.activeElement === fullscreen && !visibleWithin(fullscreen)) {
      window.scrollTo({ top: fullscreenOrigin.top, behavior: 'instant' });
    }
    fullscreenOrigin = null;
  }
  drawRoute();
});
function refreshClock() {
  if (state.phase === 'playing') command({ type: 'TICK' });
  setClock();
}

// A background tab can have its interval throttled, but the deadline still
// runs. Refresh on return rather than changing the player's pause state.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelPendingStart();
  else refreshClock();
});
window.addEventListener('pagehide', cancelPendingStart);
window.addEventListener('pageshow', refreshClock);
new ResizeObserver(drawRoute).observe(field);

frame.dataset.ruleset = RULESET_VERSION;
render();
setInterval(refreshClock, 150);
