import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:doan-mon-an:best';
const ROUND_COUNT = 10;
const ROUND_SECONDS = 15;
const FEEDBACK_MS = 1300;

const dishes = [
  { name: 'Phở bò', clues: ['Bánh phở sợi dẹt.', 'Nước dùng thơm mùi quế và hoa hồi.', 'Ăn cùng thịt bò tái hoặc chín.'] },
  { name: 'Bánh tráng cuốn thịt nướng', clues: ['Dùng bánh tráng làm vỏ.', 'Nhân có thịt nướng.', 'Cuốn cùng rau sống rồi chấm nước mắm.'] },
  { name: 'Bún chả', clues: ['Ăn cùng bún tươi và rau sống.', 'Có thịt ba chỉ nướng hoặc chả viên nướng.', 'Thịt được thả vào bát nước mắm chua ngọt.'] },
  { name: 'Bánh xèo', clues: ['Vỏ bột gạo tráng mỏng trên chảo.', 'Nhân thường có tôm, thịt và giá đỗ.', 'Vỏ vàng giòn được gập đôi khi chín.'] },
  { name: 'Gỏi cuốn', clues: ['Bọc bằng bánh tráng mềm, không chiên.', 'Thường cuốn bún, tôm luộc và rau thơm.', 'Có thể thấy màu tôm qua lớp bánh.'] },
  { name: 'Cơm tấm sườn nướng', clues: ['Cơm nấu từ hạt gạo vỡ.', 'Ăn cùng miếng sườn heo nướng.', 'Thường rưới mỡ hành và nước mắm pha.'] },
  { name: 'Bún bò Huế', clues: ['Sợi bún tròn và to.', 'Nước dùng thơm sả và mắm ruốc.', 'Thường có thịt bò và giò heo.'] },
  { name: 'Mì Quảng', clues: ['Sợi mì gạo bản rộng.', 'Nước dùng chỉ chan xâm xấp.', 'Rắc đậu phộng rang và ăn kèm bánh tráng nướng.'] },
  { name: 'Cao lầu', clues: ['Món ăn gắn với Hội An.', 'Sợi mì dày, dai, có màu nâu nhạt.', 'Thường ăn với thịt xá xíu, rau sống và miếng giòn.'] },
  { name: 'Bánh cuốn', clues: ['Bột gạo được tráng mỏng bằng hơi nước.', 'Cuộn khi lớp bánh còn mềm, thường có nhân mộc nhĩ và thịt băm.', 'Ăn với hành phi và nước mắm pha.'] },
  { name: 'Bánh bột lọc', clues: ['Vỏ làm từ bột năng.', 'Bánh chín có lớp vỏ trong và dai.', 'Thường có nhân tôm và thịt rim.'] },
  { name: 'Bánh bèo', clues: ['Bột gạo hấp trong chén nhỏ.', 'Giữa mặt bánh có chỗ lõm.', 'Rắc tôm chấy và chan nước mắm khi ăn.'] },
  { name: 'Bánh chưng', clues: ['Gói bằng lá dong thành khối vuông.', 'Có nếp, nhân đậu xanh và thịt heo.', 'Thường được luộc để ăn vào dịp Tết.'] },
  { name: 'Cháo lòng', clues: ['Gạo nấu nhừ thành cháo.', 'Dùng kèm lòng heo, gan hoặc dồi.', 'Thường thêm hành lá, tiêu và gừng.'] },
  { name: 'Bún riêu cua', clues: ['Dùng bún tươi làm phần sợi.', 'Nước dùng có vị chua dịu từ cà chua.', 'Có từng mảng thịt cua đồng nổi trên mặt.'] },
  { name: 'Bún đậu mắm tôm', clues: ['Bún lá cắt miếng vừa ăn.', 'Đậu phụ rán vàng là món ăn kèm chính.', 'Thường chấm với mắm tôm pha tắc.'] },
  { name: 'Chả cá Lã Vọng', clues: ['Món cá nổi tiếng ở Hà Nội.', 'Cá ướp nghệ rồi nướng trước khi đảo trên chảo.', 'Ăn nóng với thì là, hành lá và bún.'] },
  { name: 'Thịt kho trứng', clues: ['Thịt ba chỉ cắt miếng to.', 'Kho cùng trứng luộc đã bóc vỏ.', 'Phiên bản miền Nam thường dùng nước dừa để kho.'] },
  { name: 'Canh chua cá', clues: ['Nước canh có vị chua, thường từ me.', 'Nấu với cá, cà chua và dứa.', 'Thường có bạc hà, giá đỗ và rau ngổ.'] },
  { name: 'Chè trôi nước', clues: ['Vo bột nếp thành viên.', 'Viên lớn thường có nhân đậu xanh.', 'Ăn trong nước đường thơm mùi gừng.'] },
  { name: 'Xôi gấc', clues: ['Gạo nếp được đồ chín bằng hơi nước.', 'Màu đỏ cam đến từ phần thịt quả trộn với nếp.', 'Thường có mặt trong mâm cỗ cưới hoặc mâm cỗ Tết.'] },
  { name: 'Bò lá lốt', clues: ['Thịt bò băm được cuộn thành từng miếng nhỏ.', 'Dùng lá thơm hình tim bọc bên ngoài.', 'Nướng lên rồi ăn với bún hoặc cuốn bánh tráng.'] },
];

const playArea = document.querySelector('#play-area');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const start = document.querySelector('#start');
const quiz = document.querySelector('#quiz');
const clueItems = [...document.querySelectorAll('#clues li')];
const answerButtons = [...document.querySelectorAll('#answers button')];
const answerLabels = [...document.querySelectorAll('#answers button span:last-child')];
const scoreOutput = document.querySelector('#score');
const roundOutput = document.querySelector('#round');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let best = readBest();
let correctCount = 0;
let questions = [];
let roundIndex = 0;
let correctIndex;
let deadline = null;
let clockFrame;
let audio;

function readBest() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const value = Number(stored);
    if (stored && Number.isInteger(value) && value >= 0 && value <= ROUND_COUNT * 10) return value;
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

function beep(frequency) {
  if (audio?.state !== 'running') return;

  const now = audio.currentTime;
  const end = now + .14;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(.08, now);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(end);
}

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function finishGame() {
  const score = correctCount * 10;
  best = Math.max(score, best ?? 0, readBest() ?? 0);
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {}

  bestOutput.value = best;
  playArea.dataset.phase = 'finished';
  quiz.hidden = true;
  status.textContent = 'Kết thúc ván chơi';
  summary.textContent = `Tổng điểm ${score} · Số vòng đúng ${correctCount}/${ROUND_COUNT} · Kỷ lục ${best} điểm`;
  start.textContent = 'Chơi lại';
  start.hidden = false;
  start.focus({ preventScroll: true });
}

function resolveRound(choice) {
  if (deadline === null) return;

  const expired = performance.now() >= deadline;
  deadline = null;
  cancelAnimationFrame(clockFrame);
  const answer = questions[roundIndex].name;

  if (expired) {
    timeOutput.value = '0 giây';
    status.textContent = `Hết giờ! Đáp án là ${answer}.`;
    beep(330);
  } else if (choice === correctIndex) {
    correctCount++;
    scoreOutput.value = correctCount * 10;
    status.textContent = 'Chính xác! +10 điểm';
    beep(880);
  } else {
    status.textContent = `Chưa đúng! Đáp án là ${answer}.`;
    beep(165);
  }

  answerButtons[correctIndex].dataset.correct = '';
  answerButtons.forEach(button => button.setAttribute('aria-disabled', 'true'));

  setTimeout(() => {
    roundIndex++;
    if (roundIndex === ROUND_COUNT) finishGame();
    else beginRound();
  }, FEEDBACK_MS);
}

function updateClock() {
  const remaining = deadline - performance.now();
  if (remaining <= 0) {
    resolveRound();
    return;
  }

  const display = `${Math.ceil(remaining / 1000)} giây`;
  if (timeOutput.value !== display) timeOutput.value = display;
  clockFrame = requestAnimationFrame(updateClock);
}

function beginRound() {
  const dish = questions[roundIndex];
  const distractors = shuffled(dishes.filter(other => other !== dish)).slice(0, 3);
  const options = shuffled([dish, ...distractors]);
  correctIndex = options.indexOf(dish);
  roundOutput.value = `${roundIndex + 1}/${ROUND_COUNT}`;
  status.textContent = `Vòng ${roundIndex + 1} · Chọn món ăn phù hợp`;

  clueItems.forEach((item, index) => { item.textContent = dish.clues[index]; });
  answerButtons.forEach((button, index) => {
    answerLabels[index].textContent = options[index].name;
    button.removeAttribute('aria-disabled');
    delete button.dataset.correct;
  });

  deadline = performance.now() + ROUND_SECONDS * 1000;
  updateClock();
}

function beginGame() {
  if (playArea.dataset.phase === 'playing') return;

  unlockAudio();
  correctCount = 0;
  roundIndex = 0;
  questions = shuffled(dishes).slice(0, ROUND_COUNT);
  scoreOutput.value = 0;
  summary.textContent = '';
  playArea.dataset.phase = 'playing';
  start.hidden = true;
  quiz.hidden = false;
  beginRound();
  answerButtons[0].focus({ preventScroll: true });
}

start.addEventListener('click', beginGame);
answerButtons.forEach((button, index) => {
  button.addEventListener('click', () => resolveRound(index));
});

const answerKeys = ['1', '2', '3', '4'];
document.addEventListener('keydown', event => {
  if (deadline === null || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
  const index = answerKeys.indexOf(event.key);
  if (index < 0) return;

  event.preventDefault();
  if (!event.repeat) resolveRound(index);
});

bestOutput.value = best ?? 0;
