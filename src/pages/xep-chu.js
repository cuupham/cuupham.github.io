import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { shuffle } from '../features/shared/shuffle.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:xep-chu:best';
const ROUND_MS = 60_000;
const LETTER_SETS = ['CHUYENA', 'THUONGA', 'TRANGSO', 'BANHGOI', 'TONGMAI', 'LUONGAI', 'DUONGAH', 'CHANHOG'];
const POINTS_BY_LENGTH = [0, 0, 20, 30, 50, 80];

function withoutAccents(word) {
  return word.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').toUpperCase();
}

// Các từ có cùng cách viết không dấu được tính là một đáp án.
const VIETNAMESE_WORDS = new Set(`
  ai áo ác ách âm an anh âu ba bài bàn bang bánh bao bia bình bò bôi bóng cá can căng
  cánh cao cau cây cha chán chàng chanh chảo cháy che chen cho chọn chồng chu chua
  chuyến cò cổng con cua da dao dân dang danh dâu do dọn dùng dư dưa đong đun đương gà
  gác gạch gai gan ganh gáo ghi gia gian giao giàu gìn gió giun giữ giữa gò gói gọn hạ
  hạc hai hạn hang hanh hao hay hè hẹn hí ho hoa hoạch hoài hoan hoang hoành hóc hoặc
  hỏi hòn hồng hú huấn hung huy huyền hương in ơi lá lai lăn lao lau lia lo loa loại
  loan loang lõi lon long lúa lui lún lung luồn luồng luân má mai man mang mào mát mì
  mía mìn mò mỏi món mong nai nam nga ngạc ngai ngao nghi nghía ngò ngoa ngoại ngoác
  ngoi ngu ngựa người nha nhạc nhai nháo nhau nhảy nhe nhói nhí nho nhoài nhú nhựa no
  nói nụ nửa núi nuôi ốc ông oan oai ơn ra răn rang rao rò rộn rong sa san sang sao sò
  son song ta tai tam tan tang tanh táo tàu tha than thang thao thau thò thoa thon thong
  thu thua thun thùng thương ti tia tim tin to toa toán toi tôn tong tra tràn trang trao
  tro tròn trong tu tua tung tường tuân ủng uống uốn yên yêu
`.trim().split(/\s+/).map(withoutAccents));

const game = document.querySelector('.xep-chu-game');
const deck = game.querySelector('.xep-chu-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const board = document.querySelector('#board');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');
const scoreOutput = document.querySelector('#score');
const wordCount = document.querySelector('#word-count');
const timerOutput = document.querySelector('#timer');
const bestOutput = document.querySelector('#best');
const currentWord = document.querySelector('#current-word');
const letterButtons = [...document.querySelectorAll('#letters button')];
const submitButton = document.querySelector('#submit-word');
const clearButton = document.querySelector('#clear-word');
const status = document.querySelector('#round-status');

let round;
let timerId;
let audio;
let best = loadBest();
bestOutput.value = best;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function unlockAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

function beep(from, to, duration) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
  const end = start + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.setValueAtTime(.065, start);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function updateHud() {
  scoreOutput.value = round.score;
  wordCount.value = round.accepted.size;
  bestOutput.value = best;
}

function renderWord() {
  const word = round.selected.map(index => round.letters[index]).join('');
  currentWord.value = word || '—';
  letterButtons.forEach((button, index) => {
    button.setAttribute('aria-disabled', String(round.selected.includes(index)));
  });
  submitButton.setAttribute('aria-disabled', String(!word));
  clearButton.setAttribute('aria-disabled', String(!word));
}

function renderTimer(seconds) {
  timerOutput.value = `${seconds} giây`;
  timerOutput.toggleAttribute('data-urgent', seconds <= 10);
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge - .25 && bottom <= window.innerHeight + .25) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function startRound() {
  if (playArea.dataset.phase === 'playing') return;
  unlockAudio();
  best = Math.max(best, loadBest());
  const available = LETTER_SETS.filter(letters => letters !== round?.letterSet);
  const letterSet = available[Math.floor(Math.random() * available.length)];
  round = {
    letterSet,
    letters: shuffle([...letterSet]),
    selected: [],
    accepted: new Set(),
    score: 0,
  };
  letterButtons.forEach((button, index) => {
    button.textContent = round.letters[index];
  });
  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  board.inert = false;
  status.textContent = 'Đang chơi. Hãy xếp từ đầu tiên!';
  updateHud();
  renderWord();
  board.focus({ preventScroll: true });
  showPlayDeck();
  round.deadline = performance.now() + ROUND_MS;
  tick();
}

function shouldRevealResult() {
  return document.fullscreenElement === game || deck.contains(document.activeElement);
}

function finishRound() {
  // Capture context before making the currently focused board inert.
  const revealResult = shouldRevealResult();
  clearTimeout(timerId);
  const saved = loadBest();
  best = Math.max(best, saved, round.score);
  if (best > saved) {
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
  }
  updateHud();
  renderTimer(0);
  beep(280, 100, .28);

  playArea.dataset.phase = 'finished';
  board.inert = true;
  gameStatus.textContent = 'Hết giờ!';
  summary.textContent = `Tổng điểm ${round.score}. Đã xếp ${round.accepted.size} từ. Kỷ lục ${best} điểm.`;
  status.textContent = `Hết giờ. ${round.score} điểm.`;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  if (revealResult) {
    restartButton.focus({ preventScroll: true });
    showPlayDeck();
  }
}

function tick() {
  const remaining = round.deadline - performance.now();
  if (remaining <= 0) {
    finishRound();
    return;
  }
  const seconds = Math.ceil(remaining / 1_000);
  renderTimer(seconds);
  timerId = setTimeout(tick, remaining - (seconds - 1) * 1_000);
}

function canPlay() {
  if (playArea.dataset.phase !== 'playing') return false;
  if (performance.now() < round.deadline) return true;
  finishRound();
  return false;
}

function selectLetter(index) {
  if (!canPlay() || index < 0 || round.selected.includes(index)) return;
  if (round.selected.length === 0) status.textContent = '';
  round.selected.push(index);
  renderWord();
}

function submitWord() {
  if (!canPlay() || round.selected.length === 0) return;
  const word = round.selected.map(index => round.letters[index]).join('');
  if (!VIETNAMESE_WORDS.has(word)) {
    status.textContent = `“${word}” không hợp lệ.`;
    beep(240, 165, .16);
  } else if (round.accepted.has(word)) {
    status.textContent = `Bạn đã gửi “${word}” trong ván này.`;
    beep(240, 165, .16);
  } else {
    const points = POINTS_BY_LENGTH[Math.min(word.length, 5)];
    round.accepted.add(word);
    round.score += points;
    updateHud();
    status.textContent = `“${word}” hợp lệ. +${points} điểm!`;
    beep(480, 760, .13);
  }
  round.selected.length = 0;
  renderWord();
}

startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
letterButtons.forEach((button, index) => button.addEventListener('click', () => selectLetter(index)));
submitButton.addEventListener('click', submitWord);
clearButton.addEventListener('click', () => {
  if (!canPlay() || round.selected.length === 0) return;
  round.selected.length = 0;
  renderWord();
});

board.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'playing' || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;

  if (event.key === 'Enter' && event.target === board && !event.shiftKey) {
    event.preventDefault();
    if (!event.repeat) submitWord();
  } else if (event.key === 'Backspace') {
    event.preventDefault();
    if (!canPlay()) return;
    round.selected.pop();
    renderWord();
  } else if (/^[a-z]$/i.test(event.key) && !event.repeat) {
    const letter = event.key.toUpperCase();
    const index = round.letters.findIndex((item, slot) => item === letter && !round.selected.includes(slot));
    selectLetter(index);
  }
});

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  const changed = fullscreen !== wasFullscreen;
  wasFullscreen = fullscreen;
  if (!changed) return;

  requestAnimationFrame(() => {
    const phase = playArea.dataset.phase;
    if (phase === 'playing' || (phase === 'finished' && shouldRevealResult())) showPlayDeck();
  });
});
