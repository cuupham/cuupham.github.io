import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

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

const playArea = document.querySelector('#play-area');
const status = document.querySelector('#game-status');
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
    const stored = localStorage.getItem(STORAGE_KEY);
    const value = Number(stored);
    if (stored !== null && Number.isInteger(value) && value >= 0 &&
        value <= TOTAL_ROUNDS * POINTS_PER_CORRECT && value % POINTS_PER_CORRECT === 0) {
      return value;
    }
  } catch {}
  return null;
}

function unlockAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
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

function beginRound() {
  const question = questions[round - 1];
  const distractors = shuffle(occupations.filter(occupation => occupation !== question)).slice(0, 3);
  const options = shuffle([question, ...distractors]);
  correctIndex = options.indexOf(question);

  clueItems.forEach((item, index) => { item.textContent = question.clues[index]; });
  answers.forEach((button, index) => {
    answerLabels[index].textContent = options[index].name;
    delete button.dataset.result;
    button.disabled = false;
  });

  playArea.dataset.phase = 'playing';
  status.textContent = `Vòng ${round}`;
  summary.textContent = '';
  updateHud();
  timeOutput.value = `${ROUND_SECONDS} giây`;
  deadline = performance.now() + ROUND_SECONDS * 1000;
  timer = window.setInterval(updateTimer, 100);
  if (document.activeElement === document.body) answers[0].focus({ preventScroll: true });
}

function beginGame() {
  unlockAudio();
  questions = shuffle(occupations).slice(0, TOTAL_ROUNDS);
  round = 1;
  correct = 0;
  const storedBest = readBest();
  if (storedBest !== null && (best === null || storedBest > best)) best = storedBest;
  start.hidden = true;
  clues.hidden = false;
  actions.hidden = false;
  beginRound();
}

function finishGame() {
  const score = correct * POINTS_PER_CORRECT;
  best = Math.max(score, best ?? 0, readBest() ?? 0);
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}
  updateHud();
  playArea.dataset.phase = 'finished';
  clues.hidden = true;
  actions.hidden = true;
  status.textContent = 'Kết thúc ván chơi';
  summary.textContent = `Tổng điểm ${score}, đoán đúng ${correct}/${TOTAL_ROUNDS} vòng, kỷ lục ${best} điểm.`;
  start.textContent = 'Chơi lại';
  start.hidden = false;
  start.focus({ preventScroll: true });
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
    summary.textContent = `Hết giờ! Đáp án là ${occupation}.`;
    beep(420, 170, .3);
  } else if (won) {
    summary.textContent = 'Đoán đúng! +10 điểm.';
    beep(520, 780, .2);
  } else {
    answers[selectedIndex].dataset.result = 'wrong';
    summary.textContent = `Đoán sai. Đáp án là ${occupation}.`;
    beep(280, 150, .2);
  }
  answers.forEach(button => { button.disabled = true; });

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

document.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'playing' ||
      event.altKey || event.ctrlKey || event.metaKey || event.repeat ||
      !/^[1-4]$/.test(event.key)) return;
  event.preventDefault();
  resolveRound(Number(event.key) - 1);
});

updateHud();
