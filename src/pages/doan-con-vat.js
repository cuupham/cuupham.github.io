import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:doan-con-vat:best';
const ROUND_COUNT = 10;
const ROUND_SECONDS = 15;
const FEEDBACK_MS = 1300;

const animals = [
  { name: 'Voi', clues: ['Có vòi dài.', 'Tai to như chiếc quạt.', 'Dùng vòi để hút nước rồi đưa lên miệng.'] },
  { name: 'Hươu cao cổ', clues: ['Có cổ rất dài.', 'Thân có nhiều đốm nâu.', 'Thường ăn lá ở những cành cây cao.'] },
  { name: 'Ngựa vằn', clues: ['Lông có sọc đen trắng.', 'Có bờm ngắn và bốn móng guốc.', 'Thường sống thành đàn trên đồng cỏ châu Phi.'] },
  { name: 'Gấu trúc', clues: ['Có hai mảng lông đen quanh mắt.', 'Món ăn chính là tre trúc.', 'Sống trong rừng núi ở Trung Quốc.'] },
  { name: 'Chim cánh cụt', clues: ['Có cánh nhưng không bay được.', 'Nhiều loài có bụng trắng và lưng đen.', 'Dùng cánh như mái chèo khi bơi.'] },
  { name: 'Bạch tuộc', clues: ['Có tám tay.', 'Các tay có nhiều giác hút.', 'Có thể phun mực để trốn kẻ săn mồi.'] },
  { name: 'Cá heo', clues: ['Sống dưới nước nhưng thở bằng phổi.', 'Dùng tiếng lách cách để dò đường.', 'Thường nhảy lên khỏi mặt nước khi bơi theo đàn.'] },
  { name: 'Cá sấu', clues: ['Có mõm dài với nhiều răng nhọn.', 'Mắt và lỗ mũi nằm gần đỉnh đầu.', 'Có thể nằm phục gần như chìm hẳn dưới nước.'] },
  { name: 'Rùa', clues: ['Mang một chiếc mai cứng trên lưng.', 'Nhiều loài có thể rụt đầu vào mai.', 'Con cái đẻ trứng trên cạn.'] },
  { name: 'Ếch', clues: ['Con non thường được gọi là nòng nọc.', 'Có hai chân sau dài để bật nhảy.', 'Nhiều loài đực kêu ộp ộp để gọi bạn tình.'] },
  { name: 'Dơi', clues: ['Là động vật có vú biết bay.', 'Đôi cánh có màng da.', 'Thường treo ngược mình khi nghỉ.'] },
  { name: 'Cú mèo', clues: ['Có đôi mắt lớn hướng về trước.', 'Thường đi săn vào ban đêm.', 'Có thể xoay đầu rất xa mà không cần xoay thân.'] },
  { name: 'Hải ly', clues: ['Có đuôi bẹt và rộng.', 'Dùng răng cửa để gặm thân cây.', 'Dùng cành cây và bùn để đắp đập.'] },
  { name: 'Sóc', clues: ['Thường chuyền nhanh trên cành cây.', 'Nhiều loài có đuôi dài và xù.', 'Thường cất hạt ở nhiều nơi để dành.'] },
  { name: 'Nhím', clues: ['Lưng có nhiều gai dài và cứng.', 'Là loài gặm nhấm có răng cửa khỏe.', 'Có thể dựng gai lên để tự vệ.'] },
  { name: 'Đà điểu', clues: ['Là loài chim lớn nhất còn sống.', 'Chạy nhanh bằng đôi chân dài.', 'Mỗi bàn chân chỉ có hai ngón.'] },
  { name: 'Chuột túi', clues: ['Di chuyển bằng những cú nhảy với hai chân sau.', 'Con cái nuôi con non trong túi trước bụng.', 'Dùng chiếc đuôi khỏe để giữ thăng bằng.'] },
  { name: 'Tắc kè hoa', clues: ['Hai mắt có thể nhìn về hai hướng cùng lúc.', 'Phóng chiếc lưỡi dài để bắt mồi.', 'Có thể đổi màu da.'] },
  { name: 'Ong mật', clues: ['Sống thành đàn có một con chúa.', 'Thu mật hoa để làm mật.', 'Dùng sáp tạo các ô tổ hình lục giác.'] },
  { name: 'Bướm', clues: ['Trải qua giai đoạn sâu rồi thành nhộng.', 'Hai đôi cánh được phủ nhiều vảy nhỏ.', 'Thường dùng vòi cuộn để hút mật hoa.'] },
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
  const animal = questions[roundIndex];
  const distractors = shuffled(animals.filter(other => other !== animal)).slice(0, 3);
  const options = shuffled([animal, ...distractors]);
  correctIndex = options.indexOf(animal);
  roundOutput.value = `${roundIndex + 1}/${ROUND_COUNT}`;
  status.textContent = `Vòng ${roundIndex + 1} · Chọn con vật phù hợp`;

  clueItems.forEach((item, index) => { item.textContent = animal.clues[index]; });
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
  questions = shuffled(animals).slice(0, ROUND_COUNT);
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

bestOutput.value = best ?? '—';
