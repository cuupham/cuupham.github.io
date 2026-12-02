import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { taoGameOverlay } from '../features/overlay/game-overlay.js';
import { shuffle } from '../features/shared/shuffle.js';

const ROUND_SIZE = 10;
const QUESTION_SECONDS = 15;
const BEST_KEY = 'tobirift:do-vui:best';

// Đáp án đúng đứng đầu mỗi nhóm và được xáo vị trí khi bắt đầu ván.
const QUESTIONS = [
  // Địa lý Việt Nam
  ['Thủ đô của Việt Nam là thành phố nào?',
    ['Hà Nội', 'Huế', 'Đà Nẵng', 'Hải Phòng'],
    'Hà Nội là thủ đô của Việt Nam, nằm ở vùng đồng bằng sông Hồng.'],
  ['Sông nào chảy qua trung tâm thành phố Huế?',
    ['Sông Hương', 'Sông Hàn', 'Sông Hồng', 'Sông Lam'],
    'Sông Hương chảy qua Huế và nhiều công trình nổi tiếng của cố đô nằm dọc hai bờ.'],
  ['Đà Lạt nằm trên cao nguyên nào?',
    ['Lâm Viên', 'Mộc Châu', 'Đồng Văn', 'Di Linh'],
    'Đà Lạt nằm trên cao nguyên Lâm Viên, còn gọi là cao nguyên Lang Biang.'],
  ['Đỉnh Fansipan thuộc dãy núi nào?',
    ['Hoàng Liên Sơn', 'Tam Đảo', 'Trường Sơn', 'Bạch Mã'],
    'Fansipan là đỉnh cao nhất của dãy Hoàng Liên Sơn.'],
  ['Dòng sông nào chảy dưới cầu Long Biên?',
    ['Sông Hồng', 'Sông Đà', 'Sông Đuống', 'Sông Cầu'],
    'Cầu Long Biên bắc qua sông Hồng ở Hà Nội.'],
  ['Quần đảo Cát Bà nằm trong vịnh nào?',
    ['Vịnh Bắc Bộ', 'Vịnh Thái Lan', 'Vịnh Vân Phong', 'Vịnh Cam Ranh'],
    'Quần đảo Cát Bà nằm trong vịnh Bắc Bộ, ở phía nam vịnh Hạ Long.'],

  // Động vật
  ['Bạch tuộc có bao nhiêu tim?',
    ['3', '1', '2', '4'],
    'Hai tim bơm máu đến mang, còn tim thứ ba bơm máu đi khắp cơ thể.'],
  ['Con vật nào dưới đây là động vật có vú?',
    ['Cá heo', 'Cá mập', 'Cá ngựa', 'Cá đuối'],
    'Cá heo thở bằng phổi và nuôi con bằng sữa.'],
  ['Hươu cao cổ dùng chiếc lưỡi dài chủ yếu để làm gì khi ăn?',
    ['Quấn và kéo lá', 'Đào củ', 'Bắt côn trùng đang bay', 'Đập vỡ hạt cứng'],
    'Hươu cao cổ có thể quấn lưỡi quanh cành để tuốt lá.'],
  ['Con vật nào dưới đây trải qua giai đoạn nòng nọc?',
    ['Ếch', 'Thằn lằn', 'Rùa', 'Cá sấu'],
    'Nòng nọc là ấu trùng của ếch và biến thái thành ếch non.'],
  ['Bướm hút mật hoa bằng bộ phận nào?',
    ['Vòi cuộn', 'Râu', 'Chân trước', 'Cánh'],
    'Bướm duỗi chiếc vòi thường cuộn dưới đầu để hút mật hoa.'],
  ['Nhóm động vật nào có bộ lông vũ?',
    ['Chim', 'Thú', 'Lưỡng cư', 'Cá'],
    'Lông vũ là đặc điểm của các loài chim, kể cả loài không bay như chim cánh cụt.'],

  // Khoa học thường thức
  ['Khi nước đá tan, nó chuyển từ thể rắn sang thể nào?',
    ['Thể lỏng', 'Thể khí', 'Thể plasma', 'Vẫn ở thể rắn'],
    'Sự nóng chảy biến nước ở thể rắn thành nước ở thể lỏng.'],
  ['Hành tinh nào gần Mặt Trời nhất?',
    ['Sao Thủy', 'Sao Kim', 'Trái Đất', 'Sao Hỏa'],
    'Quỹ đạo của Sao Thủy nằm gần Mặt Trời nhất trong số tám hành tinh.'],
  ['Trong quá trình quang hợp, cây lấy khí nào từ không khí để tạo đường?',
    ['Cacbon đioxit', 'Oxi', 'Nitơ', 'Heli'],
    'Cây dùng ánh sáng để tạo đường từ nước và cacbon đioxit.'],
  ['Cầu vồng thường xuất hiện khi ánh sáng Mặt Trời gặp gì?',
    ['Những giọt nước trong không khí', 'Hạt bụi khô', 'Lớp khói dày', 'Luồng gió nóng'],
    'Các giọt nước làm ánh sáng Mặt Trời tách thành những màu khác nhau.'],
  ['Nam châm thông thường hút mạnh vật nào dưới đây?',
    ['Đinh sắt', 'Dây đồng', 'Thìa nhựa', 'Cốc thủy tinh'],
    'Sắt là vật liệu sắt từ nên bị nam châm hút mạnh.'],
  ['Trong các đơn vị sau, đơn vị nào dùng để đo lực?',
    ['Niutơn', 'Mét', 'Giây', 'Lít'],
    'Niutơn, ký hiệu N, là đơn vị đo lực trong hệ SI.'],

  // Văn hóa
  ['Tết Trung thu được tổ chức vào ngày rằm tháng mấy âm lịch?',
    ['Tháng Tám', 'Tháng Giêng', 'Tháng Năm', 'Tháng Mười'],
    'Tết Trung thu diễn ra vào ngày 15 tháng Tám âm lịch.'],
  ['Bánh chưng truyền thống thường có hình gì?',
    ['Hình vuông', 'Hình tròn', 'Hình tam giác', 'Hình bầu dục'],
    'Bánh chưng truyền thống được gói thành khối vuông dẹt.'],
  ['Nhạc cụ truyền thống nào chỉ có một dây?',
    ['Đàn bầu', 'Đàn tranh', 'Đàn nguyệt', 'Đàn nhị'],
    'Đàn bầu còn gọi là đàn độc huyền vì chỉ có một dây.'],
  ['Trong truyện dân gian, ai cưỡi ngựa sắt đi đánh giặc?',
    ['Thánh Gióng', 'Sơn Tinh', 'Thạch Sanh', 'Chử Đồng Tử'],
    'Thánh Gióng cưỡi ngựa sắt và dùng roi sắt ra trận.'],
  ['Trong trò múa rối nước, phần mặt sân khấu là gì?',
    ['Mặt nước', 'Thảm cỏ', 'Sàn tre', 'Nền cát'],
    'Nghệ nhân đứng sau màn và điều khiển con rối trên mặt nước.'],
  ['Ngày Giỗ Tổ Hùng Vương là ngày nào theo lịch âm?',
    ['Mùng 10 tháng Ba', 'Mùng 5 tháng Năm', 'Rằm tháng Bảy', 'Rằm tháng Tám'],
    'Giỗ Tổ Hùng Vương diễn ra vào mùng 10 tháng Ba âm lịch.'],

  // Toán mẹo
  ['Trong cuộc đua, bạn vừa vượt người đang đứng thứ hai. Bạn đứng thứ mấy?',
    ['Thứ hai', 'Thứ nhất', 'Thứ ba', 'Thứ tư'],
    'Bạn chiếm vị trí thứ hai của người vừa bị vượt.'],
  ['Một năm có bao nhiêu tháng có ít nhất 28 ngày?',
    ['12', '1', '2', '11'],
    'Cả 12 tháng đều có ít nhất 28 ngày.'],
  ['Dùng một sợi dây dài 20 cm làm chu vi hình vuông, mỗi cạnh dài bao nhiêu?',
    ['5 cm', '4 cm', '10 cm', '20 cm'],
    'Chia chu vi 20 cm thành bốn cạnh bằng nhau, mỗi cạnh dài 5 cm.'],
  ['Từ 1 đến 20, có bao nhiêu số chứa chữ số 1?',
    ['11', '10', '12', '9'],
    'Đó là số 1 và mười số liên tiếp từ 10 đến 19.'],
  ['Một tá bút có 12 chiếc. Lấy đi một nửa rồi lấy thêm 2 chiếc, còn lại mấy chiếc?',
    ['4', '6', '8', '10'],
    'Sau khi lấy đi 6 chiếc rồi lấy tiếp 2 chiếc, còn lại 12 − 6 − 2 = 4 chiếc.'],
  ['Giữa 1 kg bông và 1 kg sắt, bên nào nặng hơn?',
    ['Hai bên bằng nhau', 'Bông', 'Sắt', 'Tùy kích thước'],
    'Cả bông lẫn sắt đều có khối lượng 1 kg.'],
];

initThemeToggle();
initReveal();

const board = document.querySelector('#board');
const question = document.querySelector('#question');
const answerButtons = [...document.querySelectorAll('[data-answer]')];
const answerResult = document.querySelector('#answer-result');
const explanation = document.querySelector('#explanation');
const nextButton = document.querySelector('#next-question');
const restart = document.querySelector('#restart');
const questionCount = document.querySelector('#question-count');
const scoreDisplay = document.querySelector('#score');
const streakDisplay = document.querySelector('#streak');
const bestDisplay = document.querySelector('#best');
const timer = document.querySelector('#timer');
const timerBar = document.querySelector('#timer-bar');
const overlay = taoGameOverlay({
  overlay: document.querySelector('#game-overlay'),
  title: document.querySelector('#game-status'),
  sub: document.querySelector('#game-summary'),
  action: restart,
});

let round;
let deadline = 0;
let timerId;
let audio;
let best = 0;
try {
  const saved = Number(localStorage.getItem(BEST_KEY));
  if (Number.isSafeInteger(saved) && saved >= 0) best = saved;
} catch {
  // Kỷ lục chỉ lưu trong phiên chơi nếu không truy cập được bộ nhớ.
}
bestDisplay.value = best;

async function enableAudio() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') await audio.resume();
  } catch {
    // Có thể chơi khi trình duyệt không cho phát âm thanh.
  }
}

function beep(frequency, duration) {
  if (audio?.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const now = audio.currentTime;
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(.08, now + .01);
  volume.gain.linearRampToValueAtTime(0, now + duration);
  oscillator.connect(volume);
  volume.connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
  oscillator.onended = () => {
    oscillator.disconnect();
    volume.disconnect();
  };
}

function renderStats() {
  questionCount.value = `${round.index + 1}/${ROUND_SIZE}`;
  scoreDisplay.value = round.score;
  streakDisplay.value = round.streak;
}

function renderTimer(remaining) {
  const label = `${Math.ceil(remaining)} giây`;
  if (timer.textContent !== label) timer.textContent = label;
  timerBar.value = remaining;
}

function settleAnswer(selected) {
  clearInterval(timerId);
  deadline = 0;
  const { choices, correct, reason } = round.questions[round.index];
  let message;

  if (selected === correct) {
    round.correct++;
    round.streak++;
    const multiplier = round.streak >= 5 ? 3 : round.streak >= 3 ? 2 : 1;
    const points = 10 * multiplier;
    round.score += points;
    message = `Chính xác! +${points} điểm`;
    if (multiplier > 1) message += ` (×${multiplier})`;
    beep(660, .13);
  } else {
    round.streak = 0;
    message = `${selected === null ? 'Hết giờ!' : 'Chưa đúng.'} Đáp án đúng là ${choices[correct]}.`;
    beep(selected === null ? 130 : 220, .22);
  }

  answerButtons.forEach((button, index) => {
    button.disabled = true;
    if (index === correct) button.dataset.result = 'correct';
    else if (index === selected) button.dataset.result = 'wrong';
  });
  renderStats();
  answerResult.textContent = message;
  explanation.textContent = reason;
  nextButton.textContent = round.index === ROUND_SIZE - 1 ? 'Xem kết quả' : 'Câu tiếp theo';
  nextButton.hidden = false;
  nextButton.focus();
}

function updateTimer() {
  const remaining = Math.max(0, (deadline - performance.now()) / 1000);
  renderTimer(remaining);
  if (remaining === 0) {
    settleAnswer(null);
    return false;
  }
  return true;
}

function showQuestion() {
  const { prompt, choices } = round.questions[round.index];
  question.textContent = prompt;
  answerButtons.forEach((button, index) => {
    button.lastElementChild.textContent = choices[index];
    button.disabled = false;
    delete button.dataset.result;
  });
  answerResult.textContent = '';
  explanation.textContent = '';
  nextButton.hidden = true;
  renderStats();
  renderTimer(QUESTION_SECONDS);
  deadline = performance.now() + QUESTION_SECONDS * 1000;
  timerId = setInterval(updateTimer, 100);
  question.focus();
}

function startRound() {
  enableAudio();
  const questions = shuffle([...QUESTIONS]).slice(0, ROUND_SIZE).map(([prompt, answers, reason]) => {
    const choices = shuffle([...answers]);
    return { prompt, choices, correct: choices.indexOf(answers[0]), reason };
  });
  round = { questions, index: 0, score: 0, streak: 0, correct: 0 };
  overlay.hide();
  board.inert = false;
  showQuestion();
}

function finishRound() {
  if (round.score > best) {
    best = round.score;
    bestDisplay.value = best;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch {}
  }

  board.inert = true;
  overlay.show('Hoàn thành ván chơi!',
    `${round.score} điểm · Đúng ${round.correct}/${ROUND_SIZE} câu · Kỷ lục ${best} điểm`,
    'Chơi lại');
}

function chooseAnswer(index) {
  if (deadline && updateTimer()) settleAnswer(index);
}

answerButtons.forEach((button, index) => {
  button.addEventListener('click', () => chooseAnswer(index));
});
nextButton.addEventListener('click', () => {
  if (round.index === ROUND_SIZE - 1) finishRound();
  else {
    round.index++;
    showQuestion();
  }
});
restart.addEventListener('click', startRound);
document.addEventListener('keydown', event => {
  if (!deadline || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  const index = answerButtons.findIndex(button => button.dataset.answer === event.key);
  if (index < 0) return;
  event.preventDefault();
  chooseAnswer(index);
});
