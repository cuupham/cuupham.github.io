import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { beginRound, buy, closeRound, createClock, createRun, discard, drop, openRound, step, takeEvents, togglePause } from '../features/gold-miner/engine.js?v=mine3';
import { ITEMS, ROUND_TICKS, SHOP_ITEMS, TICKS, targetFor } from '../features/gold-miner/levels.js?v=mine3';
import { createRenderer } from '../features/gold-miner/renderer.js?v=mockmotion1';
import { BEST_CASH_KEY, BEST_LEVEL_KEY, LEGACY_CASH_KEY, SOUND_KEY, readScore, storeScore } from '../features/gold-miner/records.js?v=mine2';

initThemeToggle();
initReveal();

const $ = id => document.getElementById(id);
const elements = Object.fromEntries([
  'gold-canvas', 'play-area', 'gold-sound', 'level', 'score', 'target', 'time', 'dynamite-count', 'best', 'gold-legacy',
  'game-actions', 'game-status', 'game-summary', 'start', 'shop', 'shop-title', 'shop-cash', 'shop-goal', 'gold-shop-list',
  'shop-status', 'gold-top-shop', 'gold-shop-reopen', 'gold-shop-close', 'gold-phase', 'gold-help', 'gold-help-open', 'gold-help-close', 'gold-drop-label', 'gold-progress', 'gold-goal-score', 'gold-goal-target', 'gold-goal-note', 'next-level', 'drop-hook', 'use-dynamite', 'gold-pause', 'gold-close', 'gold-event',
].map(id => [id, $(id)]));
const canvas = elements['gold-canvas'];
const area = elements['play-area'];
const board = area.closest('[data-game-id]');
const overlay = area.querySelector('[data-game-overlay]');
const readStore = () => { try { return window.localStorage; } catch { return null; } };
const storage = readStore();
const currency = new Intl.NumberFormat('vi-VN');
const cash = value => '$' + currency.format(value);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const render = createRenderer(canvas, () => draw());
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
let run = createRun(seed());
const clock = createClock(() => step(run));

let sound;
let muted = true;
try { muted = storage?.getItem(SOUND_KEY) === 'off'; } catch {}
let best = readScore(storage, BEST_CASH_KEY);
let bestClear = readScore(storage, BEST_LEVEL_KEY);
let raf = 0;
let lastTime = 0;
let shownPhase = '';
let pointer;
const offersUI = new Map();

const setText = (el, value) => { if (el.textContent !== value) el.textContent = value; };
const text = (id, value) => setText(elements[id], String(value));

function enableAudio() {
  if (muted) return;
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  try {
    sound ??= new Audio();
    if (sound.state === 'suspended') void sound.resume().catch(() => {});
  } catch {}
}

function tone(from, to, type = 'sine') {
  if (muted || sound?.state !== 'running') return;
  const now = sound.currentTime;
  const oscillator = sound.createOscillator();
  const volume = sound.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + .15);
  volume.gain.setValueAtTime(.055, now);
  volume.gain.exponentialRampToValueAtTime(.001, now + .18);
  oscillator.connect(volume).connect(sound.destination);
  oscillator.start();
  oscillator.stop(now + .18);
  oscillator.addEventListener('ended', () => { oscillator.disconnect(); volume.disconnect(); }, { once: true });
}

function showSound() {
  elements['gold-sound'].setAttribute('aria-pressed', String(!muted));
  elements['gold-sound'].title = muted ? 'Bật âm thanh' : 'Tắt âm thanh';
}

function collectEvents() {
  for (const event of takeEvents(run)) {
    if (event.type === 'cashCommitted') {
      if (event.balance > best) best = Math.max(best, storeScore(storage, BEST_CASH_KEY, event.balance));
      const bonus = { strength: 'Túi bí ẩn: tăng sức kéo', dynamite: 'Túi bí ẩn: thêm thuốc nổ' }[event.bonus];
      text('gold-event', bonus ?? `Đã ghi +${cash(event.value)}`);
      tone(400, 720);
    } else if (event.type === 'blast') {
      text('gold-event', event.count ? `TNT nổ: mất ${event.count} vật trong vùng nổ.` : 'Đã bỏ vật đang kéo.');
      tone(145, 61, 'triangle');
    } else if (event.type === 'roundClosed') {
      if (event.passed) bestClear = Math.max(bestClear, storeScore(storage, BEST_LEVEL_KEY, event.level));
      tone(event.passed ? 480 : 360, event.passed ? 850 : 175);
    } else if (event.type === 'shopPurchase') {
      text('shop-status', `Đã mua ${SHOP_ITEMS[event.id].name}.`);
      tone(420, 640);
    }
  }
}

function shopOffers() {
  offersUI.clear();
  const list = elements['gold-shop-list'];
  list.replaceChildren();
  text('shop-status', run.offers.length ? '' : 'Cửa hàng không có hàng. Bạn có thể xuống mỏ tiếp.');
  for (const offer of run.offers) {
    const product = SHOP_ITEMS[offer.id];
    const card = document.createElement('li');
    card.className = 'gold-shop-item';
    const title = document.createElement('strong');
    const note = document.createElement('p');
    const button = document.createElement('button');
    title.textContent = `${product.icon} ${product.name}`;
    note.id = `gold-item-${offer.id}`;
    note.textContent = product.note;
    button.type = 'button';
    button.className = 'button';
    button.dataset.buy = offer.id;
    button.setAttribute('aria-describedby', note.id);
    card.append(title, note, button);
    list.append(card);
    offersUI.set(offer.id, button);
  }
}

function updateShop() {
  text('shop-cash', `Tiền: ${cash(run.money)}`);
  text('shop-goal', `Chỉ tiêu màn ${run.level + 1}: ${cash(targetFor(run.level + 1))}. Có thể bỏ qua mua đồ.`);
  for (const offer of run.offers) {
    const button = offersUI.get(offer.id);
    const unavailable = offer.bought || offer.price > run.money;
    const label = offer.bought ? 'Đã mua' : unavailable ? `Thiếu tiền · ${cash(offer.price)}` : `Mua · ${cash(offer.price)}`;
    setText(button, label);
    button.setAttribute('aria-label', `${SHOP_ITEMS[offer.id].name}: ${label}`);
    button.setAttribute('aria-disabled', String(unavailable));
  }
}

function keepMineInView() {
  const alignPlayer = () => {
    if (run.phase !== 'playing') return;
    const bounds = area.getBoundingClientRect();
    const full = document.fullscreenElement;
    const safeTop = full ? 0 : Math.max(0, document.querySelector('.site-header').getBoundingClientRect().bottom);
    const dockBottom = board.querySelector('.gold-dock').getBoundingClientRect().bottom;
    const offset = bounds.top - safeTop - 4;
    if (offset < 0 || (dockBottom > innerHeight - 4 && dockBottom - offset <= innerHeight - 4)) {
      (full ?? window).scrollBy({ top: offset, behavior: 'instant' });
    }
  };
  // Wait for the overlay and dock to switch layout before measuring the board.
  requestAnimationFrame(alignPlayer);
}

function focusOverlayAction(reveal) {
  const button = elements.start;
  button.focus({ preventScroll: true });
  if (!reveal) return;
  const revealFocusedAction = () => {
    if (document.activeElement !== button || overlay.hidden) return;
    const top = document.fullscreenElement ? 0 : Math.max(0, document.querySelector('.site-header').getBoundingClientRect().bottom);
    const { top: begin, bottom: end } = button.getBoundingClientRect();
    if (begin < top + 4 || end > innerHeight - 4) {
      button.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    }
  };
  revealFocusedAction();
  // Shared result decoration adds links in a microtask and can move this row.
  requestAnimationFrame(revealFocusedAction);
}

function sync(revealOverlay = false) {
  collectEvents();
  const phase = run.phase;
  const inMine = phase === 'playing';
  text('level', String(run.level || 1).padStart(2, '0'));
  text('gold-goal-score', cash(run.money));
  text('gold-goal-target', '/ ' + cash(run.goal));
  text('gold-goal-note', run.money >= run.goal ? 'Đã đạt chỉ tiêu' : 'Còn thiếu ' + cash(run.goal - run.money));
  const progress = elements['gold-progress'];
  if (progress.max !== run.goal) progress.max = run.goal;
  if (progress.value !== Math.min(run.money, run.goal)) progress.value = Math.min(run.money, run.goal);
  text('score', cash(run.money));
  text('target', cash(run.goal));
  text('dynamite-count', run.dynamite);
  elements['use-dynamite'].hidden = !run.dynamite;
  const seconds = Math.max(0, Math.ceil((ROUND_TICKS - run.tick) / TICKS));
  text('time', `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`);
  elements.time.toggleAttribute('data-low', inMine && seconds <= 10);
  elements.time.setAttribute('aria-label', seconds + ' giây');
  text('best', best || bestClear ? `${cash(best)} · qua ${bestClear} màn` : '—');
  elements['use-dynamite'].setAttribute('aria-disabled', String(!(inMine && run.dynamite && run.hook.mode === 'in' && run.hook.held?.weight)));
  if (phase === 'shop' && phase === shownPhase) updateShop();
  if (shownPhase === phase) return;

  shownPhase = phase;
  area.dataset.phase = phase;
  text('gold-phase', { ready: 'Sẵn sàng', brief: 'Xuống mỏ', playing: 'Đang đào', paused: 'Tạm dừng', shop: 'Tiếp tế', failed: 'Kết thúc' }[phase]);
  overlay.hidden = inMine || phase === 'shop' || phase === 'ready';
  elements['gold-shop-reopen'].hidden = phase !== 'shop';
  text('gold-drop-label', phase === 'ready' ? 'Bắt đầu' : 'Thả móc');
  elements['drop-hook'].disabled = !inMine && phase !== 'ready';
  elements['gold-pause'].disabled = !inMine;
  elements['gold-close'].disabled = !inMine;
  if (phase !== 'shop' && elements.shop.open) elements.shop.close();
  pointer = null;

  if (phase === 'shop') {
    shopOffers();
    updateShop();
    text('gold-event', '');
    openShop();
  } else if (inMine) {
    overlay.dataset.gameState = 'playing';
    canvas.focus({ preventScroll: true });
    keepMineInView();
  } else {
    const screens = {
      ready: ['opening', 'Sẵn sàng xuống mỏ?', 'Gom đủ tiền trước khi hết 60 giây.', 'Bắt đầu'],
      brief: ['brief', `Màn ${run.level}`, `Mục tiêu: ${cash(run.goal)} · Đang có: ${cash(run.money)}`, 'Xuống mỏ'],
      paused: ['paused', 'Đã tạm dừng', 'Đồng hồ chỉ chạy lại khi bạn tiếp tục.', 'Tiếp tục'],
      failed: ['result', run.result?.reason === 'time' ? 'Hết giờ' : 'Đã chốt màn',
        `Bạn kiếm được ${cash(run.money)}. Cần ${cash(run.goal)} để sang màn tiếp.`, 'Chơi lại'],
    };
    const [state, title, summary, label] = screens[phase];
    overlay.dataset.gameState = state;
    text('game-status', title);
    text('game-summary', summary);
    text('start', label);
    if (phase !== 'ready') focusOverlayAction(revealOverlay);
    if (phase === 'brief' || phase === 'failed') text('gold-event', '');
  }
}

function draw() { if (!area.hidden) render(run, reduced.matches); }

function refresh(revealOverlay = false) {
  sync(revealOverlay);
  draw();
}

function advance(now) {
  clock.advance(Math.max(0, now - lastTime));
  lastTime = Math.max(lastTime, now);
}

function frame(now) {
  raf = 0;
  if (run.phase === 'playing') advance(now);
  refresh();
  if (run.phase === 'playing' || (run.phase === 'ready' && !document.hidden && !reduced.matches)) raf = requestAnimationFrame(frame);
}

function startClock() {
  if (raf) cancelAnimationFrame(raf);
  clock.reset();
  lastTime = performance.now();
  raf = requestAnimationFrame(frame);
}

function act(action) {
  if (run.phase !== 'playing') return;
  advance(performance.now());
  if (run.phase === 'playing') action(run);
  refresh(action === togglePause || action === closeRound);
}

function startOrResume() {
  enableAudio();
  if (run.phase === 'ready' || run.phase === 'failed') {
    if (run.phase === 'failed') run = createRun(seed());
    openRound(run);
  } else if (run.phase === 'brief') {
    beginRound(run);
    startClock();
  } else if (run.phase === 'paused') {
    togglePause(run);
    startClock();
  }
  refresh();
}

elements.start.addEventListener('click', startOrResume);
let shopReturn;
function openShop() {
  const dialog = elements.shop;
  if (dialog.open) return;
  shopReturn = document.activeElement;
  const supply = run.phase === 'shop';
  elements['next-level'].hidden = !supply;
  if (!supply) {
    text('shop-cash', 'Tiền: ' + cash(run.money));
    text('shop-goal', 'Vật phẩm dùng cho lượt tiếp theo.');
    text('shop-status', 'Đạt chỉ tiêu để mua vật phẩm.');
    elements['gold-shop-list'].replaceChildren();
  }
  dialog.showModal();
  elements['shop-title'].focus({ preventScroll: true });
}
elements['gold-top-shop'].addEventListener('click', () => {
  if (run.phase === 'playing') act(togglePause);
  openShop();
});
elements['gold-shop-reopen'].addEventListener('click', openShop);
elements['gold-shop-close'].addEventListener('click', () => elements.shop.close());
elements.shop.addEventListener('close', () => {
  if (run.phase === 'shop' || shopReturn === elements['gold-top-shop']) {
    elements[run.phase === 'shop' ? 'gold-shop-reopen' : 'gold-top-shop'].focus({ preventScroll: true });
  }
});
elements['gold-help-open'].addEventListener('click', () => {
  if (run.phase === 'playing') act(togglePause);
  elements['gold-help'].showModal();
});
elements['gold-help-close'].addEventListener('click', () => elements['gold-help'].close());
elements['next-level'].addEventListener('click', () => { openRound(run); refresh(); });
elements['gold-shop-list'].addEventListener('click', event => {
  const button = event.target.closest('button[data-buy]');
  if (button && buy(run, button.dataset.buy)) sync();
});
elements['drop-hook'].addEventListener('click', () => {
  if (run.phase === 'ready') startOrResume();
  else act(drop);
});
elements['use-dynamite'].addEventListener('click', () => act(discard));
elements['gold-close'].addEventListener('click', () => act(closeRound));
elements['gold-pause'].addEventListener('click', () => act(togglePause));
elements['gold-sound'].addEventListener('click', () => {
  muted = !muted;
  try { storage?.setItem(SOUND_KEY, muted ? 'off' : 'on'); } catch {}
  showSound();
  enableAudio();
  tone(420, 640);
});

board.addEventListener('keydown', event => {
  if (run.phase !== 'playing' || event.altKey || event.ctrlKey || event.metaKey) return;
  const keys = { ArrowDown: drop, ArrowUp: discard, d: discard, D: discard, p: togglePause, P: togglePause, Escape: togglePause };
  const key = event.key;
  const action = key === ' ' && event.target === canvas ? drop : Object.hasOwn(keys, key) ? keys[key] : null;
  if (typeof action !== 'function') return;
  event.preventDefault();
  if (!event.repeat) act(action);
});

canvas.addEventListener('pointerdown', event => {
  if (run.phase !== 'playing' || !event.isPrimary || event.button !== 0) return;
  canvas.focus({ preventScroll: true });
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointerup', event => {
  if (pointer?.id !== event.pointerId) return;
  const x = Math.abs(event.clientX - pointer.x);
  const y = event.clientY - pointer.y;
  pointer = null;
  if (y <= -24 && -y > x) act(discard);
  else if (x < 24 && Math.abs(y) < 24) act(drop);
});
const clearPointer = () => { pointer = null; };
canvas.addEventListener('pointercancel', clearPointer);
canvas.addEventListener('lostpointercapture', clearPointer);
document.addEventListener('visibilitychange', () => {
  if (run.phase === 'ready') animateReady();
  if (document.hidden && run.phase === 'playing') {
    togglePause(run);
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    refresh();
  }
});
window.addEventListener('resize', draw);
function animateReady() {
  if (!raf && run.phase === 'ready' && !document.hidden && !reduced.matches) raf = requestAnimationFrame(frame);
}
reduced.addEventListener('change', () => { draw(); animateReady(); });
showSound();
for (const output of board.querySelectorAll('[data-loot]')) {
  const kind = output.dataset.loot;
  const range = { gold: ['fleck', 'boulder'], rock: ['stone', 'rock'], diamond: ['diamond'] }[kind];
  output.textContent = range.length === 1 ? '+' + cash(ITEMS[range[0]].value)
    : '+' + cash(ITEMS[range[0]].value) + '–' + cash(ITEMS[range[1]].value);
}
const legacy = readScore(storage, LEGACY_CASH_KEY);
if (legacy) {
  text('gold-legacy', `Kỷ lục bản trước: ${cash(legacy)}`);
  elements['gold-legacy'].hidden = false;
}
refresh();
animateReady();
