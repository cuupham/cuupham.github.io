import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readGameScore, writeGameRecord } from '../features/shared/game-common.js';
import { QUESTIONS } from '../features/quiz-ladder/questions.js';
import { BEST_LADDER_KEY } from '../features/quiz-ladder/records.js';
import {
  LADDER, createQuestionHistory, createRun, startRun, selectAnswer, confirmAnswer, nextQuestion, walkAway, useAid,
} from '../features/quiz-ladder/engine.js?v=e5b1164cbb38';

initThemeToggle();
initReveal();

const format = new Intl.NumberFormat('vi-VN');
const tierLabels = { easy: 'Khởi động', medium: 'Thử thách', hard: 'Cao trào' };
const byId = id => document.getElementById(id);
const board = byId('board');
const question = byId('question');
const overlay = byId('game-overlay');
const playArea = overlay.parentElement;
const game = board.closest('[data-game-id]');
const stickyHeader = document.querySelector('.site-header');
const start = byId('restart');
const confirm = byId('confirm-answer');
const next = byId('next-question');
const stop = byId('walk-away');
const stopPanel = byId('walk-away-panel');
const confirmStop = byId('confirm-walk-away');
const cancelStop = byId('cancel-walk-away');
const answerResult = byId('answer-result');
const feedbackPanel = answerResult.parentElement;
const answerButtons = [...board.querySelectorAll('[data-answer]')];
const aidButtons = [...board.querySelectorAll('[data-aid]')];
const aidStatus = byId('aid-status');
const pollResult = byId('poll-result');
const hintResult = byId('hint-result');
const pollList = byId('poll-list');
const ladder = byId('quiz-ladder');
const desktop = matchMedia('(min-width: 74rem)');
const compactAid = matchMedia('(min-width: 35rem) and (max-width: 73.99rem) and (min-height: 19rem) and (max-height: 27rem) and (orientation: landscape)');
const aidDialog = byId('quiz-aid-dialog');
const aidTitle = byId('quiz-aid-title');
const aidContent = aidDialog?.querySelector('.quiz-aid-dialog-content');
const reviewAidButtons = [...board.querySelectorAll('[data-show-aid]')];
const aidOrigin = document.createComment('original quiz aid result position');
const aidPanels = { poll: pollResult, hint: hintResult };
const aidTitles = { poll: 'Thăm dò mô phỏng', hint: 'Gợi ý' };
pollResult.before(aidOrigin);
let aidReturn = null;
let aidDialogUsable = true;


const questionHistory = createQuestionHistory();
let run = createRun(QUESTIONS);
let best = readGameScore(BEST_LADDER_KEY);
let pendingStop = false;
let saving = false;
const levelRows = new Map();

function appendText(parent, text, className) {
  const span = document.createElement('span');
  span.textContent = text;
  if (className) span.className = className;
  parent.append(span);
  return span;
}

const pollRows = answerButtons.map((button, index) => {
  const row = document.createElement('li');
  appendText(row, `Phương án ${index + 1}`);
  const meter = document.createElement('progress');
  meter.max = 100;
  meter.setAttribute('aria-hidden', 'true');
  row.append(meter);
  const value = appendText(row, '0%');
  pollList.append(row);
  return { row, meter, value };
});

for (const { step, points, safe } of [...LADDER].reverse()) {
  const row = document.createElement('li');
  row.dataset.step = String(step);
  row.value = step;
  if (safe) row.setAttribute('data-safe', '');
  appendText(row, String(step));
  appendText(row, format.format(points));
  appendText(row, safe ? 'An toàn' : step === LADDER.length ? 'Đích' : '', 'quiz-ladder-label');
  levelRows.set(step, row);
  byId('ladder-list').append(row);
}

function adaptLadder(event) {
  ladder.open = event.matches;
}

adaptLadder(desktop);
desktop.addEventListener('change', adaptLadder);

function renderLadder() {
  const currentStep = run.index + 1;
  const entry = LADDER[run.index];
  byId('ladder-summary').textContent = run.stage === 'ready' ? `${LADDER.length} câu`
    : run.stage === 'finished' ? `${format.format(run.finalPoints)} điểm`
      : `Câu ${currentStep} · ${format.format(entry.points)} điểm`;
  for (const [step, row] of levelRows) {
    if (step === currentStep && (run.stage === 'question' || run.stage === 'feedback')) {
      row.setAttribute('aria-current', 'step');
    } else {
      row.removeAttribute('aria-current');
    }
    row.toggleAttribute('data-cleared', step <= run.answeredCorrectly);
  }
}

function renderHud() {
  byId('score').value = format.format(run.stage === 'finished' ? run.finalPoints : run.earnedPoints);
  byId('safe-score').value = format.format(run.safePoints);
  byId('best').value = format.format(best);
  renderLadder();
}

function showResult() {
  if (!saving) {
    // Merge with a record set in another tab rather than overwriting it.
    best = Math.max(best, readGameScore(BEST_LADDER_KEY), run.finalPoints);
    writeGameRecord(BEST_LADDER_KEY, best);
    saving = true;
    renderHud();
  }
  const labels = { 'won': 'Chinh phục thang điểm!', 'wrong': 'Ván chơi đã kết thúc', 'walk-away': 'Đã dừng và giữ điểm' };
  byId('game-status').textContent = labels[run.result];
  byId('game-summary').textContent =
    `Đúng ${run.answeredCorrectly}/${LADDER.length} câu · Giữ ${format.format(run.finalPoints)} điểm.`;
  start.textContent = 'Chơi lại';
  overlay.dataset.gameState = 'result';
}

function render() {
  renderHud();
  const { stage, current, feedback } = run;
  const asking = stage === 'question';
  const reviewing = stage === 'feedback';
  const boardVisible = asking || reviewing;
  playArea.dataset.phase = stage;
  board.inert = !boardVisible;
  overlay.hidden = boardVisible;
  if (stage === 'finished') showResult();
  if (!boardVisible) return;

  byId('question-count').value = `${run.index + 1}/${LADDER.length}`;
  byId('question-category').textContent = current.category;
  byId('question-tier').textContent = tierLabels[current.difficulty];
  question.textContent = current.prompt;
  for (let i = 0; i < answerButtons.length; i++) {
    const button = answerButtons[i];
    const eliminated = run.hiddenIndices.includes(i);
    button.toggleAttribute('data-eliminated', eliminated);
    button.disabled = !asking || eliminated;
    button.setAttribute('aria-pressed', String(asking && run.selectedIndex === i));
    button.lastElementChild.textContent = eliminated && !(reviewing && feedback.correctIndex === i)
      ? 'Đã loại'
      : current.options[i];
    if (reviewing && feedback.correctIndex === i) button.dataset.result = 'correct';
    else if (reviewing && !feedback.correct && feedback.selectedIndex === i) button.dataset.result = 'wrong';
    else delete button.dataset.result;
  }

  stop.hidden = confirm.hidden = !asking;
  confirm.disabled = run.selectedIndex === null || pendingStop;
  stop.disabled = pendingStop;
  stop.setAttribute('aria-expanded', String(pendingStop));
  stopPanel.hidden = !asking || !pendingStop;
  if (pendingStop) byId('walk-away-summary').textContent =
    `Dừng bây giờ và giữ ${format.format(run.earnedPoints)} điểm?`;
  next.hidden = !reviewing;
  next.textContent = run.result ? 'Xem kết quả' : 'Câu tiếp theo';
  feedbackPanel.hidden = !reviewing;
  if (reviewing) {
    const terminal = run.result === 'wrong';
    feedbackPanel.dataset.result = feedback.correct ? 'correct' : 'wrong';
    answerResult.textContent = terminal
      ? `Chưa đúng. Đáp án: ${current.options[feedback.correctIndex]}. Giữ ${format.format(run.finalPoints)} điểm.`
      : `Chính xác! ${format.format(run.earnedPoints)} điểm.`;
    byId('explanation').textContent = feedback.explanation;
  }

  for (const button of aidButtons) {
    const used = run.usedAids[button.dataset.aid];
    button.disabled = !asking || used || pendingStop;
    button.toggleAttribute('data-used', used);
  }
  pollResult.hidden = !asking || !run.poll;
  if (!pollResult.hidden) {
    pollRows.forEach(({ row, meter, value }, index) => {
      row.hidden = run.hiddenIndices.includes(index);
      meter.value = run.poll[index];
      value.textContent = `${run.poll[index]}%`;
    });
  }
  hintResult.hidden = !asking || !run.visibleHint;
  hintResult.textContent = hintResult.hidden ? '' : `Gợi ý: ${run.visibleHint}`;
  renderAidReviewButtons();
}

function aidPresentationEnabled() {
  return aidDialogUsable && compactAid.matches && typeof aidDialog?.showModal === 'function' && !!aidContent;
}

function renderAidReviewButtons() {
  const enabled = aidPresentationEnabled();
  game.toggleAttribute('data-compact-aid-dialog', enabled);
  for (const button of reviewAidButtons) {
    const result = aidPanels[button.dataset.showAid];
    button.hidden = !enabled || run.stage !== 'question' || pendingStop || !result || result.hidden;
  }
}

function containAidBackdrop(event) {
  if (event.target !== aidDialog || event.ctrlKey || event.metaKey || event.touches?.length > 1) return;
  const { clientX, clientY } = event.touches?.[0] ?? event;
  const { left, top, right, bottom } = aidDialog.getBoundingClientRect();
  if (clientX < left || clientX > right || clientY < top || clientY > bottom) event.preventDefault();
}

function closeAidResult() {
  if (aidDialog?.open) return;
  document.removeEventListener('wheel', containAidBackdrop, true);
  aidOrigin.after(pollResult, hintResult);
  const returnTarget = aidReturn;
  aidReturn = null;
  renderAidReviewButtons();
  const focusTarget = returnTarget && !returnTarget.hidden && !returnTarget.disabled
    ? returnTarget : answerButtons[run.selectedIndex] ?? question;
  focusTarget.focus({ preventScroll: true });
}

function openAidResult(id, returnTarget) {
  const panel = aidPanels[id];
  if (!aidPresentationEnabled() || !panel || panel.hidden || aidDialog.open) return false;
  aidReturn = returnTarget;
  aidTitle.textContent = aidTitles[id];
  aidContent.append(panel);
  try {
    aidDialog.showModal();
  } catch {
    aidOrigin.after(pollResult, hintResult);
    aidReturn = null;
    aidDialogUsable = false;
    renderAidReviewButtons();
    return false;
  }
  document.addEventListener('wheel', containAidBackdrop, { capture: true, passive: false });
  aidDialog.scrollTop = 0;
  return true;
}

aidDialog?.addEventListener('close', closeAidResult);
aidDialog?.addEventListener('touchmove', containAidBackdrop, { passive: false });
compactAid.addEventListener('change', () => {
  if (aidDialog?.open && !compactAid.matches) {
    aidDialog.close();
    return;
  }
  const focusedReview = reviewAidButtons.includes(document.activeElement);
  renderAidReviewButtons();
  if (focusedReview && !aidPresentationEnabled()) {
    (answerButtons[run.selectedIndex] ?? question).focus({ preventScroll: true });
  }
});
for (const button of reviewAidButtons) {
  button.addEventListener('click', () => openAidResult(button.dataset.showAid, button));
}

function focusQuestionInView() {
  question.focus({ preventScroll: true });

  const fullscreen = document.fullscreenElement === game;
  const viewport = window.visualViewport;
  const viewportTop = viewport?.offsetTop ?? 0;
  const top = Math.max(viewportTop, fullscreen ? 0 : stickyHeader?.getBoundingClientRect().bottom ?? 0);
  const bottom = viewportTop + (viewport?.height ?? window.innerHeight);
  const room = bottom - top;
  if (room <= 0) return;

  const first = question.getBoundingClientRect().top;
  const answers = answerButtons.map(button => button.getBoundingClientRect());
  const decisionEnd = Math.max(confirm.getBoundingClientRect().bottom, ...answers.map(rect => rect.bottom));
  // On a very short or enlarged-text viewport, reveal the prompt and first answer
  // rather than scrolling the prompt back underneath the header to fit the CTA.
  const last = decisionEnd - first <= room ? decisionEnd : answers[0].bottom;
  if (first >= top && last <= bottom) return;

  const height = last - first;
  const inset = Math.min(8, Math.max(0, (room - height) / 2));
  const upper = Math.floor(first - top - inset);
  const lower = Math.ceil(last - bottom + inset);
  // If both bounds cannot fit in the visual viewport, prefer the focused prompt.
  const delta = Math.min(upper, Math.max(0, lower));
  (fullscreen ? game : window).scrollBy({ top: delta, behavior: 'instant' });
}

function startGame() {
  run = createRun(QUESTIONS, { history: questionHistory });
  pendingStop = saving = false;
  aidStatus.textContent = '';
  if (!startRun(run)) return;
  render();
  focusQuestionInView();
}

function choose(index) {
  if (!selectAnswer(run, index)) return;
  pendingStop = false;
  render();
  answerButtons[index].focus({ preventScroll: true });
}

function submit() {
  if (pendingStop || !confirmAnswer(run)) return;
  render();
  next.focus({ preventScroll: true });
}

function closeStop() {
  if (!pendingStop) return;
  pendingStop = false;
  render();
  stop.focus();
}

start.addEventListener('click', startGame);
answerButtons.forEach((button, index) => button.addEventListener('click', () => choose(index)));
confirm.addEventListener('click', submit);
next.addEventListener('click', () => {
  if (!nextQuestion(run)) return;
  aidStatus.textContent = '';
  render();
  if (run.stage === 'finished') start.focus();
  else focusQuestionInView();
});
stop.addEventListener('click', () => {
  if (run.stage !== 'question') return;
  pendingStop = true;
  render();
  confirmStop.focus();
});
cancelStop.addEventListener('click', closeStop);
confirmStop.addEventListener('click', () => {
  if (!pendingStop || !walkAway(run)) return;
  pendingStop = false;
  render();
  start.focus();
});
for (const button of aidButtons) {
  button.addEventListener('click', () => {
    const id = button.dataset.aid;
    if (!useAid(run, id)) return;
    render();
    if (openAidResult(id, answerButtons[run.selectedIndex] ?? question)) {
      aidStatus.textContent = id === 'poll' ? 'Đã dùng quyền thăm dò mô phỏng.' : 'Đã dùng quyền gợi ý.';
      return;
    }
    if (id === 'fifty') {
      aidStatus.textContent = `Đã loại hai phương án sai: ${run.hiddenIndices.map(i => i + 1).join(', ')}.`;
    } else if (button.dataset.aid === 'poll') {
      aidStatus.textContent = 'Kết quả thăm dò mô phỏng hiện sau các nút trợ giúp.';
    }
    (answerButtons[run.selectedIndex] ?? question).focus({ preventScroll: true });
  });
}

document.addEventListener('keydown', event => {
  if (aidDialog?.open || run.stage !== 'question' || event.altKey || event.ctrlKey || event.metaKey
      || event.repeat || event.target.closest('input, select, textarea, [contenteditable]')) return;
  if (event.key === 'Escape' && pendingStop) {
    event.preventDefault();
    closeStop();
    return;
  }
  if (pendingStop) return;
  if (/^[1-4]$/.test(event.key)) {
    event.preventDefault();
    choose(Number(event.key) - 1);
  } else if (event.key === 'Enter' && run.selectedIndex !== null
      && (event.target === question || answerButtons[run.selectedIndex] === event.target)) {
    event.preventDefault();
    submit();
  }
});

render();
