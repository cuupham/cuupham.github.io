import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

const WORD_LENGTH = 5;
const MAX_ATTEMPTS = 6;
const STORAGE_KEY = 'tobirift:doan-chu:best';
const WORDS = {
  NGOAN: 'Biết nghe lời và cư xử lễ phép.',
  KHOAI: 'Tên gọi chung của một số loại củ ăn được như khoai lang, khoai tây.',
  THANG: 'Vật có nhiều bậc dùng để trèo lên cao.',
  TRANG: 'Một mặt của tờ giấy trong sách hoặc vở.',
  CHIEU: 'Khoảng thời gian từ sau trưa đến trước tối.',
  CHUOT: 'Loài gặm nhấm nhỏ thường có đuôi dài.',
  THUOC: 'Chất dùng để phòng hoặc chữa bệnh.',
  TUYET: 'Tinh thể băng rơi từ mây khi trời đủ lạnh.',
  NHANH: 'Diễn ra với tốc độ cao hoặc trong thời gian ngắn.',
  MIENG: 'Bộ phận dùng để ăn, nói và phát âm.',
  XUONG: 'Phần cứng tạo thành bộ khung của cơ thể.',
  RUONG: 'Mảnh đất dùng để trồng lúa hoặc hoa màu.',
  NGHEO: 'Có ít tiền của, khó đáp ứng nhu cầu sinh hoạt.',
  SUONG: 'Những giọt nước li ti đọng trên bề mặt khi không khí ẩm lạnh.',
  BUONG: 'Gian nhỏ có vách ngăn trong nhà hoặc trên tàu.',
  CHANH: 'Quả vỏ xanh hoặc vàng, có vị chua.',
  CHANG: 'Một đoạn đường hoặc một phần của hành trình.',
  CHIEN: 'Làm chín thức ăn trong dầu hoặc mỡ nóng.',
  CHUNG: 'Cùng thuộc về hoặc cùng được dùng bởi nhiều người.',
  GIONG: 'Âm thanh riêng của một người khi nói hoặc hát.',
  HUONG: 'Phía mà người hoặc vật quay về hay di chuyển tới.',
  KHOAN: 'Dùng mũi nhọn quay để tạo lỗ trên vật liệu.',
  KHONG: 'Từ dùng để phủ định hoặc chỉ số 0.',
  KHUON: 'Vật dùng để tạo hình theo mẫu có sẵn.',
  KHUYA: 'Khoảng thời gian muộn trong đêm.',
  LUONG: 'Số tiền được trả định kỳ cho công việc.',
  NGACH: 'Lối nhỏ, thường rẽ ra từ một ngõ.',
  NGHEN: 'Bị tắc, khiến dòng chảy hay hơi thở khó đi qua.',
  NGUNG: 'Dừng một hoạt động đang diễn ra.',
  NHANG: 'Que thơm được thắp khi cúng hoặc tưởng niệm.',
  NHIEU: 'Có số lượng lớn.',
  NHUNG: 'Loại vải có lớp lông ngắn, mềm.',
  NUONG: 'Làm chín thức ăn bằng hơi nóng trực tiếp.',
  PHANG: 'Có bề mặt đều, ít lồi lõm.',
  PHONG: 'Gian riêng trong nhà hoặc trong một công trình.',
  QUANG: 'Dây đan dùng để treo thúng hoặc rổ vào đòn gánh.',
  QUANH: 'Ở các phía bao lấy một nơi hoặc vật.',
  QUYEN: 'Điều một người được phép làm hoặc được hưởng.',
  THACH: 'Món mềm đông lại, thường ăn mát.',
  THANH: 'Một vật dài và hẹp, như thanh gỗ.',
  THIEU: 'Chưa đủ số lượng hoặc mức cần thiết.',
  THONG: 'Cây có lá hình kim, thường cho quả hình nón.',
  THUNG: 'Vật có lòng sâu dùng để chứa đồ.',
  TIENG: 'Âm thanh phát ra mà tai có thể nghe thấy.',
  TOANG: 'Mở rộng hết cỡ, như cửa mở toang.',
  TRACH: 'Tỏ ý không hài lòng về việc người khác đã làm.',
  TRONG: 'Nhạc cụ phát âm khi gõ vào mặt căng.',
  TRUNG: 'Vật có vỏ do chim hoặc một số động vật khác đẻ ra.',
  TUONG: 'Kết cấu thẳng đứng dùng để ngăn hoặc bao quanh một nơi.',
};

const MARKS = {
  correct: { label: 'đúng vị trí', rank: 3 },
  present: { label: 'sai vị trí', rank: 2 },
  absent: { label: 'không có', rank: 1 },
};
const KEY_ROWS = [
  [...'QWERTYUIOP'],
  [...'ASDFGHJKL'],
  ['Enter', ...'ZXCVBNM', 'Backspace'],
];

initThemeToggle();
initReveal();

const game = document.querySelector('.doan-chu');
const area = game.querySelector('.doan-chu-area');
const siteHeader = document.querySelector('.site-header');
const board = document.querySelector('#board');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const answer = document.querySelector('#answer');
const meaning = document.querySelector('#meaning');
const message = document.querySelector('#message');
const startButton = document.querySelector('#start');
const hintButton = document.querySelector('#hint');
const keyboard = document.querySelector('#keyboard');
const attempts = document.querySelector('#attempts');
const best = document.querySelector('#best');
const streak = document.querySelector('#streak');
const AudioContext = getAudioContextConstructor();

const wordList = Object.keys(WORDS);
const submittedGuesses = new Map();
let audioContext;
let solution;
let record = readRecord();
let guess = '';
let used = 0;

const cells = Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
  const row = document.createElement('div');
  row.className = 'doan-chu-row';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', `Lượt ${index + 1}`);

  const tiles = Array.from({ length: WORD_LENGTH }, () => {
    const tile = document.createElement('span');
    tile.className = 'doan-chu-tile';
    tile.setAttribute('role', 'img');
    tile.setAttribute('aria-label', 'Ô trống');
    return tile;
  });
  row.append(...tiles);
  board.append(row);
  return tiles;
});

const keys = new Map();
for (const letters of KEY_ROWS) {
  const row = document.createElement('div');
  row.className = 'doan-chu-key-row';
  for (const key of letters) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.key = key;
    button.textContent = key === 'Backspace' ? 'Xóa' : key;
    button.disabled = true;
    keys.set(key, button);
    row.append(button);
  }
  keyboard.append(row);
}

function readRecord() {
  try {
    const saved = JSON.parse(readStorageText(STORAGE_KEY));
    return {
      best: Number.isInteger(saved?.best) && saved.best >= 1 && saved.best <= MAX_ATTEMPTS ? saved.best : null,
      streak: Number.isSafeInteger(saved?.streak) && saved.streak >= 0 ? saved.streak : 0,
    };
  } catch {
    return { best: null, streak: 0 };
  }
}

function renderHud() {
  attempts.value = `${used}/${MAX_ATTEMPTS}`;
  best.value = record.best ?? '—';
  streak.value = record.streak;
}

function beep(frequency, duration = 0.08) {
  if (!AudioContext) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  } catch {}
}

function scoreGuess(word, target) {
  const marks = Array(WORD_LENGTH).fill('absent');
  const remaining = new Map();
  // Mark exact matches first so repeated letters only use unmatched copies.
  for (let index = 0; index < WORD_LENGTH; index++) {
    const letter = target[index];
    if (word[index] === letter) marks[index] = 'correct';
    else remaining.set(letter, (remaining.get(letter) ?? 0) + 1);
  }
  for (let index = 0; index < WORD_LENGTH; index++) {
    if (marks[index] === 'correct') continue;
    const letter = word[index];
    const count = remaining.get(letter);
    if (!count) continue;
    marks[index] = 'present';
    remaining.set(letter, count - 1);
  }
  return marks;
}

function showPlayArea() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = area.getBoundingClientRect();
  if (top >= topEdge - .25 && bottom <= window.innerHeight + .25) return;
  const options = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(options);
  else window.scrollBy(options);
}

function startRound() {
  const choices = wordList.filter(word => word !== solution);
  solution = choices[Math.floor(Math.random() * choices.length)];
  guess = '';
  used = 0;
  submittedGuesses.clear();
  renderHud();

  for (const row of cells) {
    for (const tile of row) {
      tile.textContent = '';
      tile.setAttribute('aria-label', 'Ô trống');
      delete tile.dataset.mark;
    }
  }
  for (const button of keys.values()) {
    delete button.dataset.mark;
    button.removeAttribute('aria-label');
    button.disabled = false;
  }

  overlay.hidden = true;
  area.dataset.phase = 'playing';
  hintButton.hidden = true;
  hintButton.setAttribute('aria-expanded', 'false');
  hintButton.textContent = 'Gợi ý nghĩa';
  meaning.hidden = true;
  meaning.textContent = '';
  answer.textContent = '';
  message.textContent = 'Lượt 1. Nhập 5 chữ cái.';
  board.focus({ preventScroll: true });
  showPlayArea();
}

function finishRound(won) {
  const active = document.activeElement;
  const revealResult = board.contains(active) || keyboard.contains(active);
  if (won) record.best = Math.min(record.best ?? used, used);
  record.streak = won ? record.streak + 1 : 0;
  try {
    writeStorageText(STORAGE_KEY, JSON.stringify(record));
  } catch {}
  renderHud();

  gameStatus.textContent = won ? `Bạn thắng sau ${used} lượt!` : 'Bạn đã hết 6 lượt.';
  answer.textContent = `Đáp án là ${solution}.`;
  meaning.textContent = WORDS[solution];
  hintButton.hidden = false;
  startButton.textContent = 'Chơi lại';
  area.dataset.phase = 'finished';
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (revealResult) {
    startButton.focus({ preventScroll: true });
    showPlayArea();
  }
  for (const button of keys.values()) button.disabled = true;
}

function renderGuess() {
  for (const [index, tile] of cells[used].entries()) {
    const letter = guess[index] ?? '';
    tile.textContent = letter;
    tile.setAttribute('aria-label', letter || 'Ô trống');
  }
}

function submitGuess() {
  if (guess.length !== WORD_LENGTH) {
    message.textContent = 'Hãy nhập đủ 5 chữ cái.';
    return;
  }
  const previousTurn = submittedGuesses.get(guess);
  if (previousTurn !== undefined) {
    message.textContent = `Đã đoán ${guess} ở lượt ${previousTurn}. Không mất lượt.`;
    return;
  }

  const marks = scoreGuess(guess, solution);
  for (const [index, mark] of marks.entries()) {
    const letter = guess[index];
    const tile = cells[used][index];
    tile.dataset.mark = mark;
    tile.setAttribute('aria-label', `${letter}, ${MARKS[mark].label}`);

    const button = keys.get(letter);
    const previous = MARKS[button.dataset.mark]?.rank ?? 0;
    if (MARKS[mark].rank > previous) {
      button.dataset.mark = mark;
      button.setAttribute('aria-label', `${letter}, ${MARKS[mark].label}`);
    }
  }

  const won = guess === solution;
  used++;
  submittedGuesses.set(guess, used);
  guess = '';
  beep(won ? 784 : 220, won || used === MAX_ATTEMPTS ? 0.3 : 0.13);
  if (won || used === MAX_ATTEMPTS) {
    message.textContent = '';
    finishRound(won);
    return;
  }

  renderHud();
  const feedback = cells[used - 1].map(tile => tile.getAttribute('aria-label')).join('; ');
  message.textContent = `Lượt ${used}. ${feedback}. Còn ${MAX_ATTEMPTS - used} lượt.`;
}

function handleKey(key) {
  if (!overlay.hidden) return;
  if (key === 'Enter') {
    submitGuess();
    return;
  }
  if (key === 'Backspace') {
    if (!guess) return;
    guess = guess.slice(0, -1);
  } else {
    if (guess.length === WORD_LENGTH) return;
    guess += key;
    beep(440);
  }
  message.textContent = '';
  renderGuess();
}

startButton.addEventListener('click', startRound);
hintButton.addEventListener('click', () => {
  meaning.hidden = !meaning.hidden;
  hintButton.setAttribute('aria-expanded', String(!meaning.hidden));
  hintButton.textContent = meaning.hidden ? 'Gợi ý nghĩa' : 'Ẩn nghĩa';
});

keyboard.addEventListener('click', event => {
  const button = event.target.closest('button[data-key]');
  if (!button) return;
  handleKey(button.dataset.key);
  if (event.detail && overlay.hidden) board.focus({ preventScroll: true });
});

area.addEventListener('keydown', event => {
  if (!overlay.hidden || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  if (!board.contains(event.target) && !keyboard.contains(event.target)) return;
  if (event.key === 'Enter' && event.target.closest('button')) return;
  const key = /^[a-z]$/i.test(event.key) ? event.key.toUpperCase() : event.key;
  if (!keys.has(key)) return;
  event.preventDefault();
  if (!event.repeat || key === 'Backspace') handleKey(key);
});

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  if (fullscreen === wasFullscreen) return;
  wasFullscreen = fullscreen;
  requestAnimationFrame(() => {
    if (fullscreen || area.contains(document.activeElement)) showPlayArea();
  });
});

renderHud();
