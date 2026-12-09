import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import {
  createGame, startGame, resetGame, advanceLevel, pauseGame, resumeGame,
  stepGame, dropHook, useDynamite, buyItem, canBuyItem, ITEM_TYPES, SHOP_ITEMS,
} from '../features/gold-miner/engine.js?v=b5df5fb489e2';
import { renderMine } from '../features/gold-miner/renderer.js?v=d5c988078580';
import { BEST_CASH_KEY, BEST_LEVEL_KEY } from '../features/gold-miner/records.js';

initThemeToggle();
initReveal();

const SOUND_KEY = 'tobirift:dao-vang:classic:sound';
const numbers = new Intl.NumberFormat('vi-VN');
const shortNumbers = new Intl.NumberFormat('vi-VN', {
  notation: 'compact', maximumFractionDigits: 1,
});
const cash = value => `${numbers.format(value)} $`;
const cashSmall = value => `${(value < 100_000 ? numbers : shortNumbers).format(value)} $`;
const $ = id => document.getElementById(id);

const canvas = $('gold-canvas');
const playArea = $('play-area');
const actions = $('game-actions');
const siteHeader = document.querySelector('.site-header');
const hud = $('gold-mine-hud');
const overlay = playArea.querySelector('[data-game-overlay]');
const start = $('start');
const resume = $('gold-resume');
const reset = $('gold-reset');
const drop = $('drop-hook');
const dynamite = $('use-dynamite');
const pause = $('gold-pause');
const sound = $('gold-sound');
const shop = $('shop');
const shopTitle = $('shop-title');
const shopList = $('gold-shop-list');
const next = $('next-level');
const eventText = $('gold-event');
const state = createGame();

let best = readNumber(BEST_CASH_KEY);
let bestLevel = readNumber(BEST_LEVEL_KEY);
let muted = readStorage(SOUND_KEY) === 'off';
let frame = null;
let previousTime;
let shownPhase;
let shownEvent;
let audio;

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function readNumber(key) {
  const value = Number(readStorage(key));
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, String(value)); } catch { /* The game works without storage. */ }
}

function saveRecords(event) {
  // Another open tab may already have saved a better run.
  best = Math.max(best, readNumber(BEST_CASH_KEY));
  bestLevel = Math.max(bestLevel, readNumber(BEST_LEVEL_KEY));
  if (state.cash > best) {
    best = state.cash;
    writeStorage(BEST_CASH_KEY, best);
  }
  if (event.type === 'round-pass' && state.level > bestLevel) {
    bestLevel = state.level;
    writeStorage(BEST_LEVEL_KEY, bestLevel);
  }
}

function updateOutput(id, display, title = display) {
  const element = $(id);
  if (element.value !== display) element.value = display;
  if (element.title !== title) element.title = title;
}

function updateScores() {
  updateOutput('score', cashSmall(state.cash), cash(state.cash));
  updateOutput('target', cashSmall(state.target), cash(state.target));
  const seconds = Math.ceil(state.timeLeft);
  updateOutput('time', `${seconds} giây`);
  $('time').toggleAttribute('data-time-low', seconds > 0 && seconds <= 10);
  updateOutput('level', numbers.format(state.level));
  updateOutput('dynamite-count', numbers.format(state.dynamite));
  updateOutput('best', best ? cashSmall(best) : '—',
    best ? `${cash(best)} · Ải cao nhất đã vượt: ${bestLevel}` : 'Chưa có kỷ lục');
}

function unlockAudio() {
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio || muted) return;
  try {
    audio ??= new Audio();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch { /* Sound is optional. */ }
}

const tones = Object.freeze({
  drop: [440, 250], catch: [300, 440], collect: [620, 1050],
  blast: [140, 55], 'round-pass': [440, 880], 'round-fail': [390, 190], purchase: [480, 670],
});

function playSound(type) {
  if (!tones[type] || muted || audio?.state !== 'running') return;
  const now = audio.currentTime;
  const duration = type === 'blast' ? .21 : .12;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type === 'blast' ? 'triangle' : 'sine';
  oscillator.frequency.setValueAtTime(tones[type][0], now);
  oscillator.frequency.exponentialRampToValueAtTime(tones[type][1], now + duration);
  gain.gain.setValueAtTime(.045, now);
  gain.gain.exponentialRampToValueAtTime(.001, now + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function updateSound() {
  sound.setAttribute('aria-pressed', String(!muted));
  sound.title = muted ? 'Bật âm thanh' : 'Tắt âm thanh';
}

function announceEvent(event) {
  if (!event || shownEvent === event.id) return;
  shownEvent = event.id;
  saveRecords(event);
  playSound(event.type);
  const itemName = ITEM_TYPES[event.itemType]?.name ?? 'vật phẩm';
  switch (event.type) {
    case 'round-start':
      eventText.textContent = `Ải ${state.level} · Kiếm đủ ${cash(state.target)}.`;
      break;
    case 'catch':
      eventText.textContent = `Đang kéo ${itemName.toLowerCase()}.`;
      break;
    case 'miss':
      eventText.textContent = 'Móc hụt. Canh lại hướng.';
      break;
    case 'blast':
      eventText.textContent = 'Đã bỏ vật đang kéo. Móc sẽ quay về.';
      break;
    case 'collect':
      if (event.reward === 'dynamite') eventText.textContent = 'Túi bí ẩn: thêm một thuốc nổ!';
      else if (event.reward === 'strength') eventText.textContent = 'Túi bí ẩn: kéo nhanh hơn trong ải này!';
      else eventText.textContent = `Kéo được ${itemName.toLowerCase()} · +${cash(event.amount)}`;
      break;
    case 'round-pass':
      eventText.textContent = `Đã vượt ải ${state.level}.`;
      break;
    case 'round-fail':
      eventText.textContent = `Chưa đủ chỉ tiêu của ải ${state.level}.`;
      break;
    case 'resume':
      eventText.textContent = 'Tiếp tục đào.';
      break;
    default:
      break;
  }
}

function rebuildShop() {
  const rows = state.shop.map(offer => {
    const card = document.createElement('li');
    card.className = 'gold-shop-card';
    const copy = document.createElement('div');
    const name = document.createElement('h3');
    name.textContent = offer.name;
    const desc = document.createElement('p');
    desc.id = `shop-desc-${offer.id}`;
    desc.textContent = offer.description;
    copy.append(name, desc);
    const buy = document.createElement('button');
    buy.type = 'button';
    buy.className = 'button';
    buy.dataset.buyItem = offer.id;
    buy.setAttribute('aria-describedby', desc.id);
    card.append(copy, buy);
    return card;
  });
  shopList.replaceChildren(...rows);
  shopTitle.textContent = `Vượt ải ${state.level} · Cửa hàng`;
  $('shop-status').textContent = '';
  updateOffers();
}

function updateOffers() {
  $('shop-cash').textContent = `Tiền của bạn: ${cash(state.cash)}`;
  const reserve = $('shop-reserve');
  reserve.hidden = state.minCashAfterShop <= 0;
  if (!reserve.hidden) {
    reserve.textContent = `Giữ ít nhất ${cash(state.minCashAfterShop)} để còn đủ cơ hội qua ải sau.`;
  }
  for (const offer of state.shop) {
    const buy = shopList.querySelector(`[data-buy-item="${offer.id}"]`);
    if (!buy) continue;
    buy.disabled = !canBuyItem(state, offer.id);
    const why = state.cash < offer.price ? 'Thiếu tiền' : 'Cần giữ tiền';
    buy.textContent = offer.sold ? 'Đã mua' : cash(offer.price);
    buy.title = !offer.sold && buy.disabled ? why : '';
    buy.setAttribute('aria-label', offer.sold ? `Đã mua ${offer.name}` :
      `Mua ${offer.name} với ${cash(offer.price)}${buy.disabled ? `, ${why.toLowerCase()}` : ''}`);
  }
}

function displayPhase(phase, focus) {
  const playing = phase === 'playing';
  const shopping = phase === 'shop';
  const paused = phase === 'paused';
  const over = phase === 'over';
  shop.hidden = !shopping;
  hud.hidden = !playing && !paused;
  overlay.hidden = playing || shopping;
  overlay.dataset.gameState = over ? 'result' : paused ? 'paused' : 'opening';
  start.hidden = phase !== 'ready' && !over;
  resume.hidden = !paused;
  start.textContent = over ? 'Chơi lại' : 'Bắt đầu';
  if (paused) {
    $('game-status').textContent = 'Đã tạm dừng';
    $('game-summary').textContent = 'Bấm Tiếp tục, P hoặc Esc để đào tiếp.';
  } else if (over) {
    $('game-status').textContent = `Chưa qua ải ${state.level}`;
    const shortfall = Math.max(0, state.target - state.cash);
    $('game-summary').textContent =
      `${cash(state.cash)} / ${cash(state.target)} · Thiếu ${cash(shortfall)}. `
      + `Kéo trúng ${numbers.format(state.totalHits)} lần. Qua ải để mở cửa hàng.`;
  } else if (phase === 'ready') {
    $('game-status').textContent = 'Đến giờ xuống mỏ!';
    $('game-summary').textContent = 'Thả móc, kéo vàng và đạt chỉ tiêu trước khi hết giờ.';
    eventText.textContent = '';
  }
  if (shopping) rebuildShop();
  if (focus && !document.hidden) {
    const target = shopping ? shopTitle : paused ? resume : playing ? drop : start;
    target.focus({ preventScroll: true });
    if (shopping) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function setDisabled(button, disabled) {
  if (button.disabled !== disabled) button.disabled = disabled;
}

function sync({ focus = false } = {}) {
  const phase = state.paused ? 'paused' : state.phase;
  const changed = shownPhase !== phase;
  if (changed) playArea.dataset.phase = phase;
  const playing = phase === 'playing';
  const reeling = playing && state.hook.mode !== 'swing';
  // Keep the focused drop button in the tab order while a rope moves.
  setDisabled(drop, !playing);
  if (drop.hasAttribute('data-reeling') !== reeling) {
    drop.toggleAttribute('data-reeling', reeling);
    if (reeling) drop.setAttribute('aria-disabled', 'true');
    else drop.removeAttribute('aria-disabled');
  }
  setDisabled(dynamite, !playing || !state.dynamite || state.hook.cargoId === null);
  const dynamiteHint = !playing ? 'Dùng trong khi chơi' : !state.dynamite ? 'Chưa có thuốc nổ' :
    state.hook.cargoId === null ? 'Chờ móc kéo được vật' : 'Bỏ vật đang kéo';
  if (dynamite.title !== dynamiteHint) dynamite.title = dynamiteHint;
  setDisabled(pause, !playing);
  setDisabled(reset, phase === 'ready');

  announceEvent(state.event);
  updateScores();
  if (changed) {
    shownPhase = phase;
    displayPhase(phase, focus || phase === 'shop' || phase === 'over');
  }
  if (state.phase !== 'shop') renderMine(canvas, state);
}

function tick(now) {
  frame = null;
  if (state.phase !== 'playing' || state.paused) return;
  const elapsed = Math.max(0, (now - previousTime) / 1000);
  previousTime = now;
  stepGame(state, elapsed);
  sync();
  if (state.phase === 'playing' && !state.paused) frame = requestAnimationFrame(tick);
}

function run() {
  if (frame !== null) return;
  previousTime = performance.now();
  frame = requestAnimationFrame(tick);
}

function stop() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
}

// A player can start or resume while the menu is partly scrolled.
// Put the active HUD, mine and controls in view before the game clock runs.
function keepPlayInView() {
  const top = playArea.getBoundingClientRect().top;
  const bottom = actions.getBoundingClientRect().bottom;
  const stickyBottom = document.fullscreenElement ? 0 : (siteHeader?.getBoundingClientRect().bottom ?? 0);
  if (top < stickyBottom || bottom > window.innerHeight) {
    playArea.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
  }
}

function begin() {
  unlockAudio();
  if (!startGame(state)) return;
  sync({ focus: true });
  keepPlayInView();
  run();
}

function requestDrop() {
  if (!dropHook(state)) return;
  sync();
}

function requestDynamite() {
  if (!useDynamite(state)) return;
  sync();
  drop.focus({ preventScroll: true });
}

function requestPause() {
  if (!pauseGame(state)) return;
  stop();
  sync({ focus: true });
}

function requestResume() {
  if (!resumeGame(state)) return;
  unlockAudio();
  sync({ focus: true });
  keepPlayInView();
  run();
}

start.addEventListener('click', begin);
drop.addEventListener('click', requestDrop);
canvas.addEventListener('click', requestDrop);
dynamite.addEventListener('click', requestDynamite);
pause.addEventListener('click', requestPause);
resume.addEventListener('click', requestResume);
reset.addEventListener('click', () => {
  stop();
  resetGame(state);
  sync({ focus: true });
});
sound.addEventListener('click', () => {
  muted = !muted;
  writeStorage(SOUND_KEY, muted ? 'off' : 'on');
  if (!muted) { unlockAudio(); playSound('collect'); }
  updateSound();
});
shopList.addEventListener('click', event => {
  const button = event.target.closest('[data-buy-item]');
  if (!button || !buyItem(state, button.dataset.buyItem)) return;
  $('shop-status').textContent = `Đã mua ${SHOP_ITEMS[button.dataset.buyItem].name}.`;
  updateOffers();
  next.focus({ preventScroll: true });
  sync();
});
next.addEventListener('click', () => {
  if (!advanceLevel(state)) return;
  sync({ focus: true });
  keepPlayInView();
  run();
});

document.addEventListener('keydown', event => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented ||
      event.target.closest('input, select, textarea, [contenteditable]') || state.phase !== 'playing') return;
  const key = event.key.toLowerCase();
  if (key === 'p' || (key === 'escape' && !document.fullscreenElement)) {
    event.preventDefault();
    if (state.paused) requestResume();
    else requestPause();
  } else if (!state.paused && (key === 'arrowdown' || (
    key === ' ' && !event.target.closest('button, a')
  ))) {
    event.preventDefault();
    requestDrop();
  } else if (!state.paused && (key === 'arrowup' || key === 'd')) {
    event.preventDefault();
    requestDynamite();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) requestPause();
});
new ResizeObserver(() => {
  if (state.phase !== 'shop') renderMine(canvas, state);
}).observe(playArea);

updateSound();
sync();
