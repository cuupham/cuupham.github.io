import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';
import { readStorageText, writeStorageText } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:tim-bi-nang:best';
const MAX_WEIGHINGS = 2;
const RESULTS = {
  left: 'Đĩa trái nặng hơn.',
  right: 'Đĩa phải nặng hơn.',
  level: 'Hai đĩa cân bằng.',
};

const playArea = document.querySelector('#play-area');
const board = document.querySelector('#board');
const scale = document.querySelector('#scale');
const scaleStatus = document.querySelector('#scale-status');
const leftPan = document.querySelector('#left-pan');
const rightPan = document.querySelector('#right-pan');
const sides = document.querySelector('#sides');
const leftRadio = sides.querySelector('[value="left"]');
const balls = [...board.querySelectorAll('.tim-bi-nang-ball')];
const weighButton = document.querySelector('#weigh');
const resetButton = document.querySelector('#reset-selection');
const answerButton = document.querySelector('#answer');
const cancelButton = document.querySelector('#cancel-answer');
const answerHint = document.querySelector('#answer-hint');
const history = document.querySelector('#history');
const scoreOutput = document.querySelector('#score');
const weighingsOutput = document.querySelector('#weighings');
const bestOutput = document.querySelector('#best');
const roundStatus = document.querySelector('#round-status');
const overlay = document.querySelector('#game-overlay');
const gameStatus = document.querySelector('#game-status');
const gameSummary = document.querySelector('#game-summary');
const startButton = document.querySelector('#start');
const restartButton = document.querySelector('#restart');

const placements = Array(balls.length).fill('');
const comparisons = new Set();
let heavyBall;
let guess = -1;
let answering = false;
let weighings = 0;
let result = '';
let best = loadBest();
let audio;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {}
  return 0;
}

function updateBest(score) {
  const saved = loadBest();
  best = Math.max(best, saved, score);
  bestOutput.value = String(best);
  if (best > saved) {
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
  }
}

async function beep(from, to, duration) {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') await audio.resume();
    if (audio.state !== 'running') return;

    const start = audio.currentTime;
    const end = start + duration;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, end);
    gain.gain.setValueAtTime(.055, start);
    gain.gain.exponentialRampToValueAtTime(.001, end);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(end);
  } catch {}
}

function isPlaying() {
  return playArea.dataset.phase === 'playing';
}

function panBalls(side) {
  return placements.flatMap((placement, index) => placement === side ? [index + 1] : []);
}

function render() {
  const left = panBalls('left');
  const right = panBalls('right');
  const canWeigh = weighings < MAX_WEIGHINGS;
  const panText = `Đĩa trái: ${left.join(', ') || 'trống'}. Đĩa phải: ${right.join(', ') || 'trống'}.`;

  leftPan.textContent = left.join(' · ');
  rightPan.textContent = right.join(' · ');
  scale.dataset.tilt = result || 'level';
  scaleStatus.textContent = result ? `${panText} ${RESULTS[result]}` : panText;
  weighingsOutput.value = `${weighings} / ${MAX_WEIGHINGS}`;
  sides.hidden = answering;
  sides.disabled = !canWeigh;
  answerHint.hidden = !answering;
  weighButton.disabled = answering || !canWeigh;
  resetButton.disabled = answering ? guess === -1 : !canWeigh || !left.length && !right.length;
  answerButton.disabled = weighings === 0;
  cancelButton.hidden = !answering || !canWeigh;

  balls.forEach((button, index) => {
    const placement = placements[index];
    const selected = answering ? index === guess : Boolean(placement);
    const label = `Bi ${index + 1}`;
    button.dataset.placement = answering ? '' : placement;
    button.disabled = !answering && !canWeigh;
    button.setAttribute('aria-pressed', String(selected));
    button.setAttribute('aria-label', answering || !placement ? label :
      `${label}, đĩa ${placement === 'left' ? 'trái' : 'phải'}`);
  });
}

function startRound() {
  heavyBall = Math.floor(Math.random() * balls.length);
  placements.fill('');
  comparisons.clear();
  guess = -1;
  answering = false;
  weighings = 0;
  result = '';
  leftRadio.checked = true;
  history.replaceChildren();
  history.hidden = true;
  scoreOutput.value = '0';
  updateBest(0);

  playArea.dataset.phase = 'playing';
  overlay.hidden = true;
  board.inert = false;
  roundStatus.textContent = 'Chọn bi cho hai đĩa để cân.';
  render();
  balls[0].focus({ preventScroll: true });
}

function selectBall(index) {
  if (!isPlaying() || balls[index].disabled) return;

  if (answering) {
    guess = guess === index ? -1 : index;
    roundStatus.textContent = guess === -1 ? 'Đã bỏ chọn đáp án.' :
      `Đã chọn bi ${guess + 1}. Bấm Trả lời để chốt.`;
  } else {
    const side = sides.querySelector('input:checked').value;
    placements[index] = placements[index] === side ? '' : side;
    result = '';
    roundStatus.textContent = placements[index] ?
      `Đã đặt bi ${index + 1} lên đĩa ${side === 'left' ? 'trái' : 'phải'}.` :
      `Đã lấy bi ${index + 1} khỏi cân.`;
  }
  render();
  balls[index].focus({ preventScroll: true });
}

function weigh() {
  if (!isPlaying() || weighButton.disabled) return;

  const left = panBalls('left');
  const right = panBalls('right');
  if (!left.length || left.length !== right.length) {
    roundStatus.textContent = 'Hãy đặt ít nhất một viên bi lên mỗi đĩa và chọn cùng số bi cho hai đĩa.';
    return;
  }

  // panBalls returns each group in numeric order. Ignore which pan held it.
  const comparison = [left.join(','), right.join(',')].sort().join('|');
  if (comparisons.has(comparison)) {
    roundStatus.textContent = 'Hai nhóm này đã cân. Đổi nhóm bi hoặc chọn Trả lời.';
    return;
  }

  comparisons.add(comparison);
  result = placements[heavyBall] || 'level';
  weighings += 1;
  const entry = document.createElement('li');
  entry.textContent = `Trái: ${left.join(', ')}. Phải: ${right.join(', ')}. ${RESULTS[result]}`;
  history.append(entry);
  history.hidden = false;
  roundStatus.textContent = weighings === MAX_WEIGHINGS ?
    `${RESULTS[result]} Đã dùng cả hai lần cân. Hãy chọn Trả lời.` : RESULTS[result];
  render();
  if (weighings === MAX_WEIGHINGS) answerButton.focus({ preventScroll: true });
  else if (document.activeElement === weighButton) balls[0].focus({ preventScroll: true });
  void beep(340, 520, .15);
}

function resetSelection() {
  if (!isPlaying() || resetButton.disabled) return;

  if (answering) {
    guess = -1;
    roundStatus.textContent = 'Đã bỏ chọn đáp án.';
  } else {
    placements.fill('');
    result = '';
    roundStatus.textContent = 'Đã lấy toàn bộ bi khỏi cân.';
  }
  render();
  balls[0].focus({ preventScroll: true });
}

function answer() {
  if (!isPlaying() || answerButton.disabled) return;

  if (!answering) {
    answering = true;
    roundStatus.textContent = answerHint.textContent;
    render();
    balls[0].focus({ preventScroll: true });
    return;
  }
  if (guess === -1) {
    roundStatus.textContent = 'Hãy chọn một viên bi để trả lời.';
    balls[0].focus({ preventScroll: true });
    return;
  }

  const correct = guess === heavyBall;
  const score = correct ? 400 - 100 * weighings : 0;
  scoreOutput.value = String(score);
  updateBest(score);
  gameStatus.textContent = correct ? 'Chính xác!' : 'Bạn chọn sai rồi!';
  gameSummary.textContent = `Bi ${heavyBall + 1} là viên nặng nhất. Bạn ghi được ${score} điểm.`;
  roundStatus.textContent = `${gameStatus.textContent} ${gameSummary.textContent}`;
  playArea.dataset.phase = 'finished';
  board.inert = true;
  startButton.hidden = true;
  restartButton.hidden = false;
  overlay.hidden = false;
  restartButton.focus({ preventScroll: true });
  if (correct) void beep(660, 990, .24);
  else void beep(330, 145, .32);
}

function cancelAnswer() {
  answering = false;
  guess = -1;
  roundStatus.textContent = 'Bạn còn một lần cân.';
  render();
  balls[0].focus({ preventScroll: true });
}

balls.forEach((button, index) => button.addEventListener('click', () => selectBall(index)));
startButton.addEventListener('click', startRound);
restartButton.addEventListener('click', startRound);
weighButton.addEventListener('click', weigh);
resetButton.addEventListener('click', resetSelection);
answerButton.addEventListener('click', answer);
cancelButton.addEventListener('click', cancelAnswer);

document.addEventListener('keydown', event => {
  if (!isPlaying() || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const { target, key } = event;
  if (target !== document.body && !board.contains(target)) return;

  if (/^[1-9]$/.test(key)) {
    event.preventDefault();
    if (!event.repeat) selectBall(Number(key) - 1);
  } else if ((target === document.body || balls.includes(target)) && (key === 'Enter' || key === ' ')) {
    event.preventDefault();
    if (!event.repeat) {
      if (key === 'Enter') weigh();
      else answer();
    }
  }
});

bestOutput.value = String(best);
