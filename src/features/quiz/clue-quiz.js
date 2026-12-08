import { initReveal } from '../reveal/reveal.js';
import { recordGamePlay } from '../shared/game-common.js';
import { initThemeToggle } from '../theme/theme-toggle.js';

const RULES = Object.freeze({ rounds: 10, seconds: 15, points: 10, feedbackMs: 1300 });
const MODES = Object.freeze({
  classic: Object.freeze({ name: 'Thử thách', roundSeconds: RULES.seconds }),
  practice: Object.freeze({ name: 'Luyện tập', roundSeconds: null }),
});

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function initClueQuiz({ questions: questionPool, subject, emptyRecord = 0, optionImage }) {
  initThemeToggle();
  initReveal();

  const game = document.querySelector('.clue-quiz-game');
  const find = selector => game.querySelector(selector);
  const playArea = find('#play-area');
  const overlay = find('[data-game-overlay]');
  const status = find('#game-status');
  const summary = find('#game-summary');
  const start = find('#start');
  const practice = find('#practice');
  const next = find('#quiz-next');
  const quiz = find('#quiz');
  const clueItems = [...game.querySelectorAll('#clues li')];
  const answerButtons = [...game.querySelectorAll('#answers button')];
  const answerLabels = answerButtons.map(button => button.lastElementChild);
  answerLabels.forEach(label => label.classList.add('quiz-answer-label'));
  const answerImages = optionImage ? answerButtons.map((button, index) => {
    const image = document.createElement('img');
    image.className = 'quiz-answer-image';
    image.alt = ''; // The associated answer label supplies the button name.
    image.width = 240;
    image.height = 144;
    image.decoding = 'async';
    button.insertBefore(image, answerLabels[index]);
    return image;
  }) : [];
  if (answerImages.length) game.dataset.quizImagery = 'options';

  function updateOptionImage(index, option) {
    const current = answerImages[index];
    if (!current) return;
    const url = optionImage(option);
    if (url === current.getAttribute('src')) return;
    // Replacing the image prevents the prior dish from being shown alongside
    // the new answer while its SVG downloads. CSS reserves the same footprint.
    const image = current.cloneNode(false);
    image.src = url;
    current.replaceWith(image);
    answerImages[index] = image;
  }
  const scoreOutput = find('#score');
  const roundOutput = find('#round');
  const timeOutput = find('#time');
  const timeLabel = find('#quiz-time-label');
  const bestOutput = find('#best');
  const storageKey = `tobirift:${game.dataset.gameId}:best`;

  const phrases = { rounds: RULES.rounds, seconds: RULES.seconds, points: RULES.points };
  for (const token of game.querySelectorAll('[data-quiz-rule]')) {
    token.textContent = phrases[token.dataset.quizRule];
  }

  let best = readBest();
  let mode = MODES.classic;
  let questions = [];
  let correctCount = 0;
  let roundIndex = 0;
  let correctIndex = 0;
  let stage = 'ready';
  let deadline = null;
  let clockFrame;
  let audio;

  function readBest() {
    try {
      const stored = localStorage.getItem(storageKey);
      const score = Number(stored);
      if (stored && Number.isInteger(score) && score >= 0 && score <= RULES.rounds * RULES.points) return score;
    } catch {
      // A blocked browser storage policy should not prevent play.
    }
    return null;
  }

  function unlockAudio() {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state !== 'running') void audio.resume().catch(() => {});
    } catch {
      // Feedback is also displayed in the live status region.
    }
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

  function finishGame() {
    stage = 'finished';
    const score = correctCount * RULES.points;
    if (mode === MODES.classic) {
      best = Math.max(score, best ?? 0, readBest() ?? 0);
      try {
        localStorage.setItem(storageKey, String(best));
      } catch {
        // Keep the session's record visible even if it cannot be saved.
      }
      bestOutput.value = best;
    }
    playArea.dataset.phase = 'finished';
    overlay.dataset.gameState = 'result';
    quiz.hidden = true;
    delete status.dataset.result;
    status.textContent = mode === MODES.practice ? 'Hoàn thành lượt luyện tập' : 'Kết thúc ván chơi';
    summary.textContent = `Đúng ${correctCount}/${RULES.rounds} câu · ${score} điểm. ${mode === MODES.practice
      ? 'Điểm luyện tập không lưu vào kỷ lục.'
      : `Kỷ lục: ${best} điểm.`}`;
    start.textContent = mode === MODES.practice ? 'Chơi thử thách' : 'Chơi lại';
    start.setAttribute('aria-label', mode === MODES.practice ? 'Chơi thử thách' : 'Chơi lại thử thách');
    practice.textContent = mode === MODES.practice ? 'Luyện lại' : 'Luyện tập';
    start.hidden = false;
    practice.hidden = false;
    if (mode === MODES.practice) practice.focus({ preventScroll: true });
    else start.focus({ preventScroll: true });
  }

  function advance() {
    if (stage !== 'feedback') return;
    roundIndex++;
    if (roundIndex === RULES.rounds) {
      finishGame();
      return;
    }
    beginRound();
    if (mode === MODES.practice) answerButtons[0].focus({ preventScroll: true });
  }

  function resolveRound(choice) {
    if (stage !== 'answering') return;
    stage = 'feedback';
    const expired = deadline !== null && performance.now() >= deadline;
    deadline = null;
    cancelAnimationFrame(clockFrame);
    const answer = questions[roundIndex].name;
    if (expired) {
      timeOutput.value = '0 giây';
      status.textContent = `Hết giờ. Đáp án: ${answer}.`;
      status.dataset.result = 'wrong';
      beep(330);
    } else if (choice === correctIndex) {
      correctCount++;
      scoreOutput.value = correctCount * RULES.points;
      status.textContent = `Chính xác! +${RULES.points} điểm.`;
      status.dataset.result = 'right';
      beep(880);
    } else {
      status.textContent = `Chưa đúng. Đáp án: ${answer}.`;
      status.dataset.result = 'wrong';
      answerButtons[choice].dataset.wrong = '';
      beep(165);
    }
    answerButtons[correctIndex].dataset.correct = '';
    answerButtons.forEach(button => button.setAttribute('aria-disabled', 'true'));

    if (mode === MODES.practice) {
      next.textContent = roundIndex + 1 === RULES.rounds ? 'Xem kết quả' : 'Câu tiếp theo';
      next.hidden = false;
      next.focus({ preventScroll: true });
    } else {
      setTimeout(advance, RULES.feedbackMs);
    }
  }

  function updateClock() {
    if (deadline === null) return;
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
    stage = 'answering';
    const question = questions[roundIndex];
    const distractors = shuffled(questionPool.filter(other => other !== question)).slice(0, answerButtons.length - 1);
    const options = shuffled([question, ...distractors]);
    correctIndex = options.indexOf(question);

    roundOutput.value = `${roundIndex + 1}/${RULES.rounds}`;
    status.textContent = `Câu ${roundIndex + 1} · Chọn ${subject} phù hợp`;
    delete status.dataset.result;
    clueItems.forEach((item, index) => { item.textContent = question.clues[index]; });
    answerButtons.forEach((button, index) => {
      answerLabels[index].textContent = options[index].name;
      updateOptionImage(index, options[index]);
      button.removeAttribute('aria-disabled');
      delete button.dataset.correct;
      delete button.dataset.wrong;
    });
    next.hidden = true;
    if (mode.roundSeconds === null) return;
    deadline = performance.now() + mode.roundSeconds * 1000;
    updateClock();
  }

  function beginGame(selectedMode) {
    if (stage === 'answering' || stage === 'feedback') return;
    unlockAudio();
    mode = selectedMode;
    correctCount = 0;
    roundIndex = 0;
    questions = shuffled(questionPool).slice(0, RULES.rounds);
    scoreOutput.value = 0;
    timeLabel.textContent = mode === MODES.practice ? 'Chế độ' : 'Thời gian còn lại';
    timeOutput.value = mode === MODES.practice ? mode.name : `${mode.roundSeconds} giây`;
    summary.textContent = '';
    playArea.dataset.phase = 'playing';
    overlay.dataset.gameState = 'playing';
    start.hidden = true;
    practice.hidden = true;
    quiz.hidden = false;
    beginRound();
    answerButtons[0].focus({ preventScroll: true });
    if (mode === MODES.practice) recordGamePlay(game);
  }

  start.addEventListener('click', () => beginGame(MODES.classic));
  practice.addEventListener('click', () => beginGame(MODES.practice));
  next.addEventListener('click', advance);
  answerButtons.forEach((button, index) => {
    button.addEventListener('click', () => resolveRound(index));
  });

  game.addEventListener('keydown', event => {
    if (stage !== 'answering' || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented
        || event.target.matches('input, select, textarea, [contenteditable]')) return;
    const index = answerButtons.findIndex(button => button.getAttribute('aria-keyshortcuts') === event.key);
    if (index < 0) return;
    event.preventDefault();
    if (!event.repeat) resolveRound(index);
  });

  roundOutput.value = `1/${RULES.rounds}`;
  timeOutput.value = `${MODES.classic.roundSeconds} giây`;
  bestOutput.value = best ?? emptyRecord;
}
