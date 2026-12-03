import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:doan-quoc-gia:best';
const ROUND_COUNT = 10;
const ROUND_SECONDS = 15;
const FEEDBACK_MS = 1300;

const countries = [
  { name: 'Việt Nam', clues: ['Thủ đô Hà Nội.', 'Có vịnh Hạ Long.', 'Phở là món ăn quen thuộc.'] },
  { name: 'Nhật Bản', clues: ['Thủ đô Tokyo.', 'Có núi Phú Sĩ.', 'Nổi tiếng với món sushi.'] },
  { name: 'Hàn Quốc', clues: ['Thủ đô Seoul.', 'Có cung điện Gyeongbokgung.', 'Kim chi là món ăn quen thuộc.'] },
  { name: 'Trung Quốc', clues: ['Thủ đô Bắc Kinh.', 'Có Vạn Lý Trường Thành.', 'Gấu trúc lớn sống trong các rừng tre ở đây.'] },
  { name: 'Thái Lan', clues: ['Thủ đô Bangkok.', 'Có chùa Wat Arun bên sông Chao Phraya.', 'Nổi tiếng với món pad Thái.'] },
  { name: 'Campuchia', clues: ['Thủ đô Phnom Penh.', 'Có quần thể đền Angkor.', 'Tiếng Khmer là ngôn ngữ chính thức.'] },
  { name: 'Lào', clues: ['Thủ đô Viêng Chăn.', 'Có cố đô Luang Prabang.', 'Không giáp biển.'] },
  { name: 'Ấn Độ', clues: ['Thủ đô New Delhi.', 'Có lăng Taj Mahal.', 'Sông Hằng chảy qua miền bắc.'] },
  { name: 'Ai Cập', clues: ['Thủ đô Cairo.', 'Có các kim tự tháp Giza.', 'Sông Nile chảy ra Địa Trung Hải tại đây.'] },
  { name: 'Pháp', clues: ['Thủ đô Paris.', 'Có tháp Eiffel.', 'Tiếng Pháp là ngôn ngữ chính thức.'] },
  { name: 'Ý', clues: ['Thủ đô Rome.', 'Có đấu trường Colosseum.', 'Bán đảo chính có hình dáng giống chiếc ủng.'] },
  { name: 'Tây Ban Nha', clues: ['Thủ đô Madrid.', 'Có cung điện Alhambra ở Granada.', 'Nổi tiếng với điệu flamenco.'] },
  { name: 'Đức', clues: ['Thủ đô Berlin.', 'Có cổng Brandenburg.', 'Lễ hội Oktoberfest nổi tiếng diễn ra ở München.'] },
  { name: 'Hy Lạp', clues: ['Thủ đô Athens.', 'Có đền Parthenon.', 'Là quê hương của Thế vận hội cổ đại.'] },
  { name: 'Vương quốc Anh', clues: ['Thủ đô Luân Đôn.', 'Có tháp đồng hồ với chuông Big Ben.', 'Có di tích đá Stonehenge.'] },
  { name: 'Hoa Kỳ', clues: ['Thủ đô Washington, D.C.', 'Có tượng Nữ thần Tự do.', 'Quốc kỳ có 50 ngôi sao.'] },
  { name: 'Canada', clues: ['Thủ đô Ottawa.', 'Quốc kỳ có hình lá phong.', 'Có thành phố Montréal.'] },
  { name: 'Mexico', clues: ['Quốc kỳ có hình đại bàng ngậm rắn.', 'Có di tích Chichén Itzá của người Maya.', 'Nổi tiếng với món taco.'] },
  { name: 'Brazil', clues: ['Thủ đô Brasília.', 'Có tượng Chúa Cứu Thế ở Rio de Janeiro.', 'Tiếng Bồ Đào Nha là ngôn ngữ chính thức.'] },
  { name: 'Argentina', clues: ['Thủ đô Buenos Aires.', 'Nổi tiếng với điệu tango.', 'Có đỉnh Aconcagua thuộc dãy Andes.'] },
  { name: 'Úc', clues: ['Thủ đô Canberra.', 'Có Nhà hát Opera Sydney.', 'Chuột túi là một biểu tượng của đất nước.'] },
  { name: 'New Zealand', clues: ['Thủ đô Wellington.', 'Chim kiwi là một biểu tượng của đất nước.', 'Gồm hai đảo chính là đảo Bắc và đảo Nam.'] },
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
  const country = questions[roundIndex];
  const distractors = shuffled(countries.filter(other => other !== country)).slice(0, 3);
  const options = shuffled([country, ...distractors]);
  correctIndex = options.indexOf(country);
  roundOutput.value = `${roundIndex + 1}/${ROUND_COUNT}`;
  status.textContent = `Vòng ${roundIndex + 1} · Chọn quốc gia phù hợp`;

  clueItems.forEach((item, index) => { item.textContent = country.clues[index]; });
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
  questions = shuffled(countries).slice(0, ROUND_COUNT);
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
