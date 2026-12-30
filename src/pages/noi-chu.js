import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:noi-chu:best';
const TURN_MS = 20_000;
const TURN_COUNT = 10;
const HINT_COUNT = 3;
const WORDS = [
  'áo', 'ăn', 'anh', 'ấm áp', 'an toàn',
  'bàn', 'bánh', 'bạn bè', 'bút', 'bơi', 'bếp', 'bí đỏ',
  'cá', 'cây', 'cơm', 'cửa', 'chim', 'chó', 'chạy', 'cốc', 'cầu vồng',
  'đá', 'đèn', 'đọc', 'đi', 'đào', 'đường', 'dừa', 'dép', 'dạy',
  'em', 'êm ấm', 'ếch',
  'gà', 'gạo', 'gió', 'ghế', 'gương', 'gấu', 'gặp',
  'hoa', 'học', 'hát', 'hươu', 'hồng', 'hồ', 'hay',
  'in', 'ít', 'im lặng',
  'kẹo', 'kính', 'khăn', 'khế',
  'lá', 'lúa', 'lạnh', 'lợn',
  'mèo', 'mưa', 'mây', 'mũ', 'mắm', 'màu', 'mực', 'mặt trời',
  'nắng', 'núi', 'ngựa', 'nhà', 'nho', 'nước', 'nồi', 'nằm',
  'ong', 'ổi', 'ốc', 'ô tô', 'ô mai', 'ốc sên', 'ong mật', 'ống hút',
  'phở', 'phim', 'pin', 'phấn',
  'quạt', 'quả', 'quần',
  'rau', 'rồng', 'rừng',
  'sách', 'sông', 'sen', 'sữa', 'sao', 'sóc',
  'táo', 'tôm', 'tre', 'trăng', 'trứng', 'trà', 'thỏ', 'thuyền', 'tím',
  'ủng', 'uống', 'ước mơ', 'ưu tiên', 'ùn tắc',
  'voi', 'vịt', 'vui',
  'xe', 'xanh', 'xoài',
  'yến', 'yên tâm', 'yêu thương', 'y tá',
];

function normalize(word) {
  return word.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

const wordByKey = new Map();
const wordsByFirstLetter = new Map();
for (const word of WORDS) {
  const key = normalize(word);
  wordByKey.set(key, word);
  const letter = key[0];
  if (!wordsByFirstLetter.has(letter)) wordsByFirstLetter.set(letter, []);
  wordsByFirstLetter.get(letter).push(word);
}

const board = document.querySelector('#board');
const round = document.querySelector('#round');
const scoreOutput = document.querySelector('#score');
const turnsOutput = document.querySelector('#turns-left');
const longestOutput = document.querySelector('#longest-chain');
const bestOutput = document.querySelector('#best-score');
const timeOutput = document.querySelector('#time-left');
const currentOutput = document.querySelector('#current-word');
const letterOutput = document.querySelector('#next-letter');
const form = document.querySelector('#word-form');
const input = document.querySelector('#word-input');
const hintButton = document.querySelector('#hint');
const hintsOutput = document.querySelector('#hints-left');
const hintState = document.querySelector('#hint-state');
const feedback = document.querySelector('#round-status');
const history = document.querySelector('#word-history');
const emptyHistory = document.querySelector('#empty-history');
const overlay = document.querySelector('#game-overlay');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');

let best = loadBest();
let score, turns, streak, longest, hints, used, nextLetter, turnHints, hintsShown, deadline, timer;
let audio;

function loadBest() {
  try {
    const saved = readStorageText(STORAGE_KEY);
    if (saved !== null && Number.isSafeInteger(Number(saved))) return Number(saved);
  } catch {}
  return null;
}

function updateHud() {
  scoreOutput.value = score;
  turnsOutput.value = turns;
  longestOutput.value = longest;
  bestOutput.value = best ?? 0;
  hintsOutput.textContent = hints;
  const playing = board.dataset.phase === 'playing';
  const turnExhausted = hintsShown >= turnHints.length;
  hintButton.disabled = !playing || hints === 0 || turnExhausted;
  hintState.textContent = playing && hints > 0 && turnExhausted ? ' · Hết ở lượt này' : '';
}

function openAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {}
}

function beep(correct) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
  const stop = start + .15;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(correct ? 520 : 240, start);
  oscillator.frequency.exponentialRampToValueAtTime(correct ? 780 : 140, stop);
  gain.gain.setValueAtTime(.055, start);
  gain.gain.exponentialRampToValueAtTime(.001, stop);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(stop);
}

function availableWords(letter) {
  return (wordsByFirstLetter.get(letter) ?? []).filter(word => !used.has(word));
}

function lastLetter(word) {
  return normalize(word).at(-1);
}

function machineWord() {
  const starters = WORDS.filter(word => !used.has(word) &&
    availableWords(lastLetter(word)).some(answer => answer !== word));
  return starters[Math.floor(Math.random() * starters.length)];
}

function beginTurn(word) {
  used.add(word);
  nextLetter = lastLetter(word);
  currentOutput.textContent = word;
  letterOutput.textContent = nextLetter.toUpperCase();
  input.value = '';
  turnHints = availableWords(nextLetter);
  hintsShown = 0;
  deadline = performance.now() + TURN_MS;
  timeOutput.value = '20 giây';
}

function finish(message) {
  const focus = document.activeElement;
  const ownedFocus = round.contains(focus) || focus === hintButton;
  clearInterval(timer);
  best = Math.max(best ?? -Infinity, loadBest() ?? -Infinity, score);
  try {
    writeStorageText(STORAGE_KEY, best);
  } catch {}
  board.dataset.phase = 'ended';
  updateHud();
  status.textContent = 'Kết thúc ván!';
  summary.textContent = message;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  round.hidden = true;
  if (!ownedFocus) return;

  restartButton.focus({ preventScroll: true });
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const bottom = top + (viewport?.height ?? window.innerHeight);
  const header = document.fullscreenElement ? 0 : (document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0);
  const rect = restartButton.getBoundingClientRect();
  if (rect.top < Math.max(top, header) || rect.bottom > bottom) {
    restartButton.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  }
}

function endTurn(word, message) {
  turns -= 1;
  if (word) {
    score += 10;
    streak += 1;
    longest = Math.max(longest, streak);
    used.add(word);
    const entry = document.createElement('li');
    entry.textContent = word;
    history.append(entry);
    emptyHistory.hidden = true;
  } else {
    streak = 0;
  }

  beep(Boolean(word));
  if (turns === 0) {
    finish(message);
    return;
  }

  if (word && availableWords(lastLetter(word)).length) {
    beginTurn(word);
  } else {
    beginTurn(machineWord());
    if (word) message += ' Máy ra từ mới vì đã hết từ có thể nối tiếp.';
  }

  feedback.textContent = message;
  updateHud();
}

function secondsRemaining() {
  return Math.ceil((deadline - performance.now()) / 1000);
}

function expireTurn() {
  endTurn(null, 'Hết giờ! Bạn mất lượt này.');
}

function tick() {
  const remaining = secondsRemaining();
  if (remaining <= 0) {
    expireTurn();
    return;
  }
  const label = `${remaining} giây`;
  if (timeOutput.value !== label) timeOutput.value = label;
}

function start() {
  openAudio();
  score = streak = longest = 0;
  turns = TURN_COUNT;
  hints = HINT_COUNT;
  used = new Set();
  history.replaceChildren();
  emptyHistory.hidden = false;
  feedback.textContent = '';
  beginTurn(machineWord());
  board.dataset.phase = 'playing';
  updateHud();
  round.hidden = false;
  overlay.hidden = true;
  input.focus();
  timer = setInterval(tick, 100);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (board.dataset.phase !== 'playing') return;
  if (secondsRemaining() <= 0) {
    expireTurn();
    return;
  }

  const entry = input.value.trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' ');
  if (!entry) {
    feedback.textContent = 'Hãy nhập một từ để nối.';
    input.focus();
    return;
  }

  const key = normalize(entry);
  const word = wordByKey.get(key);
  if (key[0] !== nextLetter) {
    endTurn(null, `Từ phải bắt đầu bằng chữ ${nextLetter.toUpperCase()}. Bạn mất lượt này.`);
  } else if (!word || (entry !== word && entry !== key)) {
    feedback.textContent = `Chưa có từ này trong kho. Thử từ khác bắt đầu bằng ${nextLetter.toUpperCase()}.`;
    input.focus();
    const { top, bottom } = feedback.getBoundingClientRect();
    const visibleTop = window.visualViewport?.offsetTop ?? 0;
    const visibleBottom = visibleTop + (window.visualViewport?.height ?? window.innerHeight);
    if (top < visibleTop || bottom > visibleBottom) {
      feedback.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
    return;
  } else if (used.has(word)) {
    endTurn(null, 'Từ này đã được dùng. Bạn mất lượt này.');
  } else {
    endTurn(word, 'Nối đúng! +10 điểm.');
  }

  if (board.dataset.phase === 'playing') input.focus();
});

hintButton.addEventListener('click', () => {
  if (board.dataset.phase !== 'playing' || hints === 0) return;
  if (secondsRemaining() <= 0) {
    expireTurn();
    return;
  }

  const hint = turnHints[hintsShown];
  if (!hint) return;

  hintsShown += 1;
  hints -= 1;
  score -= 2;
  const exhausted = hints > 0 && hintsShown === turnHints.length;
  feedback.textContent = `Gợi ý: ${hint} (−2 điểm).${exhausted ? ' Không còn gợi ý mới ở lượt này.' : ''}`;
  updateHud();
  input.focus();
});

startButton.addEventListener('click', start);
restartButton.addEventListener('click', start);
bestOutput.value = best ?? 0;

function setupGuide() {
  const game = document.querySelector('.noi-chu-game');
  const link = game?.querySelector('.noi-chu-guide-link');
  const guide = game?.querySelector('#game-guide');
  const dialog = game?.querySelector('.noi-chu-guide-dialog');
  if (!link || !guide || typeof dialog?.showModal !== 'function') return;

  const scroll = dialog.querySelector('.noi-chu-guide-scroll');
  const close = dialog.querySelector('button');
  const placeholder = document.createElement('div');
  placeholder.hidden = true;
  placeholder.setAttribute('aria-hidden', 'true');
  guide.before(placeholder);

  function containBackdrop(event) {
    if (event.target !== dialog || event.ctrlKey || event.metaKey || event.touches?.length > 1) return;
    const { clientX, clientY } = event.touches?.[0] ?? event;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) event.preventDefault();
  }

  function restoreGuide() {
    if (dialog.open) return;
    document.removeEventListener('wheel', containBackdrop, true);
    placeholder.after(guide);
    placeholder.hidden = true;
  }

  dialog.addEventListener('close', restoreGuide);
  dialog.addEventListener('touchmove', containBackdrop, { passive: false });
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    // Native close is asynchronous; handle a rapid reopen before its event arrives.
    if (dialog.contains(guide)) restoreGuide();
    const rect = guide.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const left = viewport?.offsetLeft ?? 0;
    const bottom = top + (viewport?.height ?? innerHeight);
    const right = left + (viewport?.width ?? innerWidth);
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
    if (rect.width > 0 && rect.height > 0 &&
        rect.top >= Math.max(top, header) && rect.bottom <= bottom + .5 &&
        rect.left >= left && rect.right <= right + .5) {
      event.preventDefault();
      guide.focus({ preventScroll: true });
      return;
    }

    const style = getComputedStyle(guide);
    placeholder.style.blockSize = rect.height + 'px';
    placeholder.style.marginBlock = style.marginBlock;
    placeholder.hidden = false;
    scroll.append(guide);
    // Return focus to the trigger, not the text field, after closing on touch.
    link.focus({ preventScroll: true });
    try {
      dialog.showModal();
    } catch {
      restoreGuide();
      return; // Keep the ordinary fragment link as a fallback.
    }
    event.preventDefault();
    document.addEventListener('wheel', containBackdrop, { capture: true, passive: false });
    if (scroll.scrollHeight > scroll.clientHeight + 1) guide.focus({ preventScroll: true });
    else close.focus({ preventScroll: true });
    scroll.scrollTop = 0;
  });
}

document.addEventListener('DOMContentLoaded', setupGuide, { once: true });
