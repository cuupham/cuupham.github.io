import { initReveal } from '../reveal/reveal.js';
import { initThemeToggle } from '../theme/theme-toggle.js';

const RULES = Object.freeze({ rounds: 10, seconds: 15, points: 10, feedbackMs: 1300, urgentSeconds: 5 });

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function initClueQuiz({ questions: questionPool, subject, emptyRecord = 0, optionImage, feedbackImage }) {
  initThemeToggle();
  initReveal();

  const game = document.querySelector('.clue-quiz-game');
  const find = selector => game.querySelector(selector);
  const playArea = find('#play-area');
  const overlay = find('[data-game-overlay]');
  const status = find('#game-status');
  const summary = find('#game-summary');
  const start = find('#start');
  const toolbarReplay = find('[data-game-restart="start"]');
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
  const timeChip = timeOutput.parentElement;
  const bestOutput = find('#best');
  const storageKey = `tobirift:${game.dataset.gameId}:best`;

  const phrases = { rounds: RULES.rounds, seconds: RULES.seconds, points: RULES.points };
  for (const token of game.querySelectorAll('[data-quiz-rule]')) {
    token.textContent = phrases[token.dataset.quizRule];
  }

  let best = readBest();
  let questions = [];
  let correctCount = 0;
  let roundIndex = 0;
  let correctIndex = 0;
  let stage = 'ready';
  let deadline = null;
  let clockFrame;
  let feedbackArt;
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
    best = Math.max(score, best ?? 0, readBest() ?? 0);
    try {
      localStorage.setItem(storageKey, String(best));
    } catch {
      // Keep the session's record visible even if it cannot be saved.
    }
    bestOutput.value = best;
    playArea.dataset.phase = 'finished';
    overlay.dataset.gameState = 'result';
    quiz.hidden = true;
    clearFeedbackArt();
    delete status.dataset.result;
    status.textContent = 'Kết thúc ván chơi';
    summary.textContent = `Đúng ${correctCount}/${RULES.rounds} câu · ${score} điểm. Kỷ lục: ${best} điểm.`;
    start.textContent = 'Chơi lại';
    start.hidden = false;
    start.focus({ preventScroll: true });
  }

  function advance() {
    if (stage !== 'feedback') return;
    roundIndex++;
    if (roundIndex === RULES.rounds) {
      finishGame();
      return;
    }
    beginRound();
  }

  function resolveRound(choice) {
    if (stage !== 'answering') return;
    stage = 'feedback';
    const expired = deadline !== null && performance.now() >= deadline;
    deadline = null;
    cancelAnimationFrame(clockFrame);
    const question = questions[roundIndex];
    const answer = question.name;
    showFeedbackArt(question);
    if (expired) {
      setClockSeconds(0);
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

    setTimeout(advance, RULES.feedbackMs);
  }

  function showFeedbackArt(question) {
    const src = feedbackImage?.(question);
    if (!src) return;
    const image = document.createElement('img');
    image.className = 'quiz-feedback-image';
    image.alt = ''; // The correct choice already contains its full written name.
    image.width = 32;
    image.height = 22;
    image.decoding = 'async';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = src;
    status.before(image);
    feedbackArt = image;
  }

  function clearFeedbackArt() {
    feedbackArt?.remove();
    feedbackArt = undefined;
  }

  function setClockSeconds(seconds) {
    const display = `${seconds} giây`;
    if (timeOutput.value !== display) timeOutput.value = display;
    timeChip.style.setProperty('--quiz-time-left', seconds / RULES.seconds);
    timeChip.toggleAttribute('data-quiz-urgent', seconds <= RULES.urgentSeconds);
  }

  function updateClock() {
    if (deadline === null) return;
    const remaining = deadline - performance.now();
    if (remaining <= 0) {
      resolveRound();
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    if (timeOutput.value !== `${seconds} giây`) setClockSeconds(seconds);
    clockFrame = requestAnimationFrame(updateClock);
  }

  function focusAndFitPlayArea() {
    answerButtons[0].focus({ preventScroll: true });
    const { top, bottom } = playArea.getBoundingClientRect();
    const fullscreen = Boolean(document.fullscreenElement);
    const headerBottom = fullscreen ? 0 : document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    if (top < headerBottom || bottom > viewportHeight) {
      if (fullscreen) playArea.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
      else window.scrollBy({ top: top - headerBottom - 8, behavior: 'instant' });
    }
  }

  function beginRound(fitPlayArea = false) {
    stage = 'answering';
    clearFeedbackArt();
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
    setClockSeconds(RULES.seconds);
    if (fitPlayArea) focusAndFitPlayArea();
    deadline = performance.now() + RULES.seconds * 1000;
    updateClock();
  }

  function beginGame() {
    if (stage === 'answering' || stage === 'feedback') return;
    unlockAudio();
    correctCount = 0;
    roundIndex = 0;
    questions = shuffled(questionPool).slice(0, RULES.rounds);
    scoreOutput.value = 0;
    summary.textContent = '';
    playArea.dataset.phase = 'playing';
    overlay.dataset.gameState = 'playing';
    start.hidden = true;
    quiz.hidden = false;
    beginRound(true);
  }

  start.addEventListener('click', beginGame);
  answerButtons.forEach((button, index) => {
    button.addEventListener('click', () => resolveRound(index));
  });

  game.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    // A held native Enter must not follow game focus into a new question or replay.
    if (event.key === 'Enter' && event.repeat
        && (event.target === start || event.target === toolbarReplay || answerButtons.includes(event.target))) {
      event.preventDefault();
      return;
    }
    if (stage !== 'answering' || event.target.matches('input, select, textarea, [contenteditable]')) return;
    const index = answerButtons.findIndex(button => button.getAttribute('aria-keyshortcuts') === event.key);
    if (index < 0) return;
    event.preventDefault();
    if (!event.repeat) resolveRound(index);
  });

  roundOutput.value = `1/${RULES.rounds}`;
  setClockSeconds(RULES.seconds);
  bestOutput.value = best ?? emptyRecord;
}
