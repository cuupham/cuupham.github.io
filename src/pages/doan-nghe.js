import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:doan-nghe:best';
const TOTAL_ROUNDS = 10;
const ROUND_SECONDS = 15;
const POINTS_PER_CORRECT = 10;
const FEEDBACK_DURATION = 1200;
const occupations = [
  { name: 'Thợ cắt tóc', clues: ['Cầm kéo và lược', 'Tỉa tóc theo yêu cầu', 'Tạo kiểu tóc cho khách'] },
  { name: 'Thợ làm bánh', clues: ['Nhào bột', 'Canh nhiệt độ lò', 'Nướng bánh mì và bánh ngọt'] },
  { name: 'Bác sĩ', clues: ['Dùng ống nghe', 'Khám cho người bệnh', 'Chẩn đoán và kê đơn thuốc'] },
  { name: 'Giáo viên', clues: ['Soạn giáo án', 'Giảng bài trên lớp', 'Chấm bài cho học sinh'] },
  { name: 'Đầu bếp', clues: ['Sơ chế nguyên liệu', 'Nêm nếm món ăn', 'Đứng bếp ở nhà hàng'] },
  { name: 'Lính cứu hỏa', clues: ['Mặc đồ chống cháy', 'Kéo vòi phun nước', 'Dập lửa và cứu người'] },
  { name: 'Phi công', clues: ['Làm việc trong buồng lái', 'Liên lạc với đài kiểm soát', 'Điều khiển máy bay cất cánh và hạ cánh'] },
  { name: 'Thợ mộc', clues: ['Dùng cưa và bào', 'Ghép các tấm gỗ', 'Đóng bàn ghế và tủ'] },
  { name: 'Thợ may', clues: ['Đo số đo cơ thể', 'Cắt vải theo rập', 'Dùng máy may ráp áo quần'] },
  { name: 'Nhiếp ảnh gia', clues: ['Chọn góc chụp', 'Điều chỉnh khẩu độ và ánh sáng', 'Chụp và chỉnh sửa ảnh'] },
  { name: 'Kiến trúc sư', clues: ['Tìm cách bố trí không gian', 'Vẽ mặt bằng', 'Thiết kế hình dáng và công năng của tòa nhà'] },
  { name: 'Thợ điện', clues: ['Dùng đồng hồ đo điện', 'Lắp dây và ổ cắm', 'Sửa mạch điện bị hỏng'] },
  { name: 'Nông dân', clues: ['Gieo hạt trên đồng', 'Tưới nước và làm cỏ', 'Thu hoạch nông sản'] },
  { name: 'Ngư dân', clues: ['Ra khơi bằng thuyền', 'Thả lưới xuống biển', 'Đưa cá đánh bắt được về bờ'] },
  { name: 'Thủ thư', clues: ['Làm việc giữa các kệ sách', 'Phân loại và lập danh mục sách', 'Quản lý việc mượn và trả sách'] },
  { name: 'Bác sĩ thú y', clues: ['Khám cho động vật', 'Tiêm phòng cho chó mèo', 'Chữa bệnh cho thú cưng'] },
  { name: 'Tài xế xe buýt', clues: ['Lái xe theo tuyến cố định', 'Dừng ở các trạm đón khách', 'Chở nhiều hành khách trên một chuyến'] },
  { name: 'Thợ sửa xe', clues: ['Dùng cờ lê và kích nâng', 'Tìm nguyên nhân động cơ trục trặc', 'Thay dầu và sửa phanh'] },
];

const game = document.querySelector('.doan-nghe-game');
const deck = game.querySelector('.doan-nghe-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = document.querySelector('#play-area');
const gameStatus = document.querySelector('#game-status');
const status = document.querySelector('#round-status');
const overlay = document.querySelector('#game-overlay');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const clues = document.querySelector('#clues');
const clueItems = [...clues.children];
const actions = document.querySelector('#game-actions');
const answers = [...actions.querySelectorAll('button')];
const answerLabels = answers.map(button => button.querySelector('.doan-nghe-answer'));
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let best = readBest();
let questions = [];
let round = 1;
let correct = 0;
let correctIndex = 0;
let deadline;
let timer;
let audio;

function readBest() {
  try {
    const stored = readStorageText(STORAGE_KEY);
    const value = Number(stored);
    if (stored !== null && Number.isInteger(value) && value >= 0 &&
        value <= TOTAL_ROUNDS * POINTS_PER_CORRECT && value % POINTS_PER_CORRECT === 0) {
      return value;
    }
  } catch {}
  return null;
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
  const begins = audio.currentTime;
  const ends = begins + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(from, begins);
  oscillator.frequency.exponentialRampToValueAtTime(to, ends);
  gain.gain.setValueAtTime(.09, begins);
  gain.gain.exponentialRampToValueAtTime(.001, ends);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(begins);
  oscillator.stop(ends);
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function updateHud() {
  scoreOutput.value = correct * POINTS_PER_CORRECT;
  roundOutput.value = `${round}/${TOTAL_ROUNDS}`;
  bestOutput.value = best ?? '—';
}

function updateTimer() {
  const remaining = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  const display = `${remaining} giây`;
  if (timeOutput.value !== display) timeOutput.value = display;
  if (remaining === 0) resolveRound();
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

function ownsGameFocus() {
  return document.fullscreenElement === game || deck.contains(document.activeElement);
}

function beginRound(initial = false) {
  const question = questions[round - 1];
  const distractors = shuffle(occupations.filter(occupation => occupation !== question)).slice(0, 3);
  const options = shuffle([question, ...distractors]);
  correctIndex = options.indexOf(question);

  clueItems.forEach((item, index) => { item.textContent = question.clues[index]; });
  answers.forEach((button, index) => {
    answerLabels[index].textContent = options[index].name;
    delete button.dataset.result;
    button.removeAttribute('aria-disabled');
  });

  playArea.dataset.phase = 'playing';
  status.textContent = 'Chọn nghề phù hợp.';
  updateHud();
  timeOutput.value = `${ROUND_SECONDS} giây`;
  if (initial) answers[0].focus({ preventScroll: true });
  if (initial || ownsGameFocus()) showPlayDeck();
  deadline = performance.now() + ROUND_SECONDS * 1000;
  timer = window.setInterval(updateTimer, 100);
}

function beginGame() {
  unlockAudio();
  questions = shuffle(occupations).slice(0, TOTAL_ROUNDS);
  round = 1;
  correct = 0;
  const storedBest = readBest();
  if (storedBest !== null && (best === null || storedBest > best)) best = storedBest;
  start.hidden = true;
  overlay.hidden = true;
  clues.inert = false;
  actions.inert = false;
  beginRound(true);
}

function finishGame() {
  const revealResult = ownsGameFocus();
  const score = correct * POINTS_PER_CORRECT;
  best = Math.max(score, best ?? 0, readBest() ?? 0);
  try {
    writeStorageText(STORAGE_KEY, String(best));
  } catch {}
  updateHud();
  playArea.dataset.phase = 'finished';
  clues.inert = true;
  actions.inert = true;
  gameStatus.textContent = 'Kết thúc ván chơi';
  status.textContent = `Kết thúc! ${score} điểm.`;
  summary.textContent = `Tổng điểm ${score}, đoán đúng ${correct}/${TOTAL_ROUNDS} vòng, kỷ lục ${best} điểm.`;
  start.textContent = 'Chơi lại';
  start.hidden = false;
  overlay.hidden = false;
  if (revealResult) {
    start.focus({ preventScroll: true });
    showPlayDeck();
  }
}

function resolveRound(selectedIndex) {
  if (playArea.dataset.phase !== 'playing') return;

  window.clearInterval(timer);
  playArea.dataset.phase = 'feedback';
  const timedOut = selectedIndex === undefined || performance.now() >= deadline;
  const won = !timedOut && selectedIndex === correctIndex;
  const occupation = questions[round - 1].name;
  if (won) correct++;
  updateHud();

  answers[correctIndex].dataset.result = 'correct';
  if (timedOut) {
    timeOutput.value = '0 giây';
    status.textContent = `Hết giờ! Đáp án là ${occupation}.`;
    beep(420, 170, .3);
  } else if (won) {
    status.textContent = 'Đoán đúng! +10 điểm.';
    beep(520, 780, .2);
  } else {
    answers[selectedIndex].dataset.result = 'wrong';
    status.textContent = `Đoán sai. Đáp án là ${occupation}.`;
    beep(280, 150, .2);
  }
  // Keep focus on the chosen answer while preventing all input during feedback.
  answers.forEach(button => button.setAttribute('aria-disabled', 'true'));

  window.setTimeout(() => {
    if (round === TOTAL_ROUNDS) {
      finishGame();
      return;
    }
    round++;
    beginRound();
  }, FEEDBACK_DURATION);
}

start.addEventListener('click', beginGame);
answers.forEach((button, index) => {
  button.addEventListener('click', () => resolveRound(index));
});

deck.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'playing' || !actions.contains(event.target) ||
      event.altKey || event.ctrlKey || event.metaKey || event.repeat ||
      !/^[1-4]$/.test(event.key)) return;
  event.preventDefault();
  resolveRound(Number(event.key) - 1);
});

let wasFullscreen = false;
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === game;
  const changed = fullscreen !== wasFullscreen;
  wasFullscreen = fullscreen;
  if (!changed) return;

  requestAnimationFrame(() => {
    const phase = playArea.dataset.phase;
    if (phase === 'playing' || phase === 'feedback' ||
        (phase === 'finished' && ownsGameFocus())) showPlayDeck();
  });
});

updateHud();
