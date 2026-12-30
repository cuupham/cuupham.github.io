import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readStorageText, recordGamePlay, writeStorageText } from '../features/shared/game-common.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:go-trong:best';
const NOTES_PER_ROUND = 6;
const ROUND_BREAK_MS = 650;
const COUNT_IN_BEATS = 3;
const COUNT_IN_BEAT_MS = 1000;
const ON_BEAT_POINTS = 10;
const NEAR_BEAT_POINTS = 5;
const FEEDBACK_MS = 620;

const CLASSIC = {
  label: 'Thử thách',
  rounds: 10,
  onBeatMs: 80,
  hitWindowMs: 170,
  tempo(round) {
    return { travelMs: 1600 - (round - 1) * 70, spacingMs: 670 - (round - 1) * 26 };
  },
};

function practiceMode(travelMs, spacingMs) {
  return {
    label: 'Luyện chậm',
    rounds: 3,
    onBeatMs: 125,
    hitWindowMs: 240,
    tempo: () => ({ travelMs, spacingMs }),
    practice: true,
  };
}

const PRACTICE = new Map([
  ['slow', practiceMode(2300, 1000)],
  ['very-slow', practiceMode(2800, 1350)],
]);

const game = document.querySelector('.go-trong-game');
const find = selector => game.querySelector(selector);
const deck = find('.drum-deck');
const siteHeader = document.querySelector('.site-header');
const playArea = find('#play-area');
const board = find('#drum-board');
const overlay = find('#game-overlay');
const gameStatus = find('#game-status');
const summary = find('#game-summary');
const start = find('#start');
const practice = find('#drum-practice');
const tempoSelect = find('#drum-tempo');
const countIn = find('#drum-count-in');
const pause = find('#drum-pause');
const pauseScreen = find('#drum-paused');
const resume = find('#drum-resume');
const restart = find('#drum-restart');
const sound = find('#drum-sound');
const status = find('#round-status');
const guide = find('#game-guide');
const guideLink = find('.drum-guide-link');
const guideDialog = find('#drum-help');
const scoreOutput = find('#score');
const roundOutput = find('#round');
const hitsOutput = find('#hits');
const bestOutput = find('#best');
const lanes = [...board.querySelectorAll('.go-trong-lane')].map(button => ({
  button,
  key: button.getAttribute('aria-keyshortcuts').toLowerCase(),
  track: button.querySelector('.go-trong-track'),
  feedback: button.querySelector('.go-trong-feedback'),
  feedbackUntil: 0,
}));

let best = loadBest();
let mode = CLASSIC;
let score = 0;
let hits = 0;
let round = 0;
let travelMs = 0;
let roundEndsAt = 0;
let notes = [];
let audio;
let soundEnabled = true;
let countInEndsAt = 0;
let lastCountInBeat = 0;
let frame = 0;
let pausedRun = null;

function loadBest() {
  try {
    const saved = Number(readStorageText(STORAGE_KEY));
    if (Number.isSafeInteger(saved) && saved >= 0) return saved;
  } catch {
    // Game remains available when local storage is blocked.
  }
  return 0;
}

function unlockAudio() {
  if (!soundEnabled) return;
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {
    // All timing information also has a visual cue.
  }
}

function playTone(pitch, level, type = 'sine') {
  if (!soundEnabled || audio?.state !== 'running') return;
  const now = audio.currentTime;
  const end = now + .13;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(pitch, now);
  oscillator.frequency.exponentialRampToValueAtTime(pitch / 3, end);
  gain.gain.setValueAtTime(level, now);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(end);
}

function startRound(now) {
  round++;
  const tempo = mode.tempo(round);
  travelMs = tempo.travelMs;
  notes = Array.from({ length: NOTES_PER_ROUND }, (_, index) => ({
    lane: Math.floor(Math.random() * lanes.length),
    hitAt: now + travelMs + index * tempo.spacingMs,
    element: null,
    resolved: false,
  }));
  roundEndsAt = notes.at(-1).hitAt + mode.hitWindowMs + ROUND_BREAK_MS;
  roundOutput.value = `${round}/${mode.rounds}`;
  status.textContent = `${mode.label} · Lượt nhịp ${round}/${mode.rounds}.`;
}

function resolveNote(note) {
  note.resolved = true;
  note.element?.remove();
}

function showFeedback(lane, points, text, now) {
  lane.button.dataset.hit = points ? 'yes' : 'no';
  lane.feedbackUntil = now + FEEDBACK_MS;
  lane.feedback.textContent = text;
}

function clearFeedback(lane) {
  lane.feedbackUntil = 0;
  delete lane.button.dataset.hit;
  lane.feedback.textContent = '';
}

function strike(laneIndex) {
  if (playArea.dataset.phase !== 'playing') return;
  const now = performance.now();
  const note = notes.find(candidate =>
    !candidate.resolved && candidate.lane === laneIndex && Math.abs(candidate.hitAt - now) <= mode.hitWindowMs,
  );
  let points = 0;
  let feedback = 'Ngoài nhịp';
  if (note) {
    const delta = now - note.hitAt;
    const onBeat = Math.abs(delta) <= mode.onBeatMs;
    points = onBeat ? ON_BEAT_POINTS : NEAR_BEAT_POINTS;
    feedback = `${onBeat ? 'Đúng nhịp' : delta < 0 ? 'Hơi sớm' : 'Hơi trễ'} +${points}`;
    resolveNote(note);
    score += points;
    hits++;
    scoreOutput.value = score;
    hitsOutput.value = hits;
  } else if (notes.some(candidate => !candidate.resolved && Math.abs(candidate.hitAt - now) <= mode.hitWindowMs)) {
    feedback = 'Sai làn';
  }
  showFeedback(lanes[laneIndex], points, feedback, now);
  playTone(points ? 155 + 35 * laneIndex : 100, points ? .25 : .12, points ? 'sine' : 'triangle');
}

function finishGame() {
  playArea.dataset.phase = 'finished';
  board.inert = true;
  pause.disabled = true;
  if (!mode.practice) {
    best = Math.max(best, loadBest(), score);
    bestOutput.value = best;
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {
      // Keep the current session's record visible even if it cannot be saved.
    }
  }

  gameStatus.textContent = mode.practice ? 'Hoàn thành lượt luyện!' : `Đã hết ${mode.rounds} lượt nhịp!`;
  summary.textContent = `${score} điểm · ${hits}/${mode.rounds * NOTES_PER_ROUND} nốt đúng.${mode.practice
    ? ' Điểm luyện không ghi vào kỷ lục.'
    : ''}`;
  status.textContent = `Đã xong · ${score} điểm · ${hits} nốt đúng.`;
  start.textContent = mode.practice ? 'Chơi thử thách' : 'Chơi lại';
  practice.textContent = mode.practice ? 'Luyện lại' : 'Luyện chậm';
  overlay.dataset.gameState = 'result';
  overlay.hidden = false;
  if (mode.practice) practice.focus({ preventScroll: true });
  else start.focus({ preventScroll: true });
}

function pauseGame() {
  const phase = playArea.dataset.phase;
  if (phase !== 'playing' && phase !== 'count-in') return;
  pausedRun = {
    phase,
    at: performance.now(),
    focus: lanes.find(lane => lane.button === document.activeElement)?.button ?? lanes[0].button,
  };
  cancelAnimationFrame(frame);
  playArea.dataset.phase = 'paused';
  pause.disabled = true;
  board.inert = true;
  countIn.hidden = true;
  pauseScreen.hidden = false;
  status.textContent = 'Ván đang tạm dừng. Chọn Tiếp tục khi sẵn sàng.';
  if (!document.hidden) resume.focus({ preventScroll: true });
}

function resumeGame() {
  if (!pausedRun || document.hidden) return;
  const { phase, at, focus } = pausedRun;
  pausedRun = null;
  pauseScreen.hidden = true;
  pause.disabled = false;
  board.inert = false;
  playArea.dataset.phase = phase;
  countIn.hidden = phase !== 'count-in';
  status.textContent = phase === 'count-in'
    ? `${mode.label} · Chuẩn bị.`
    : `${mode.label} · Lượt nhịp ${round}/${mode.rounds}.`;
  focus.focus({ preventScroll: true });
  showPlayDeck();
  const elapsed = performance.now() - at;
  // Freeze the game clock, not just the animation. Preserve the remaining
  // count-in, time to each strike, between-round wait, and feedback expiry.
  if (phase === 'count-in') {
    countInEndsAt += elapsed;
  } else {
    for (const note of notes) note.hitAt += elapsed;
    for (const lane of lanes) {
      if (lane.feedbackUntil) lane.feedbackUntil += elapsed;
    }
    roundEndsAt += elapsed;
  }
  unlockAudio();
  tick();
}

function tick() {
  if (document.hidden) {
    pauseGame();
    return;
  }
  const now = performance.now();
  if (playArea.dataset.phase === 'count-in') {
    const beat = Math.ceil((countInEndsAt - now) / COUNT_IN_BEAT_MS);
    if (beat <= 0) {
      countIn.hidden = true;
      playArea.dataset.phase = 'playing';
      startRound(now);
    } else {
      if (beat !== lastCountInBeat) {
        lastCountInBeat = beat;
        countIn.textContent = `Đếm vào: ${beat}`;
        playTone(210, .12);
      }
      frame = requestAnimationFrame(tick);
      return;
    }
  }

  for (const lane of lanes) {
    if (lane.feedbackUntil && now >= lane.feedbackUntil) clearFeedback(lane);
  }
  for (const note of notes) {
    if (note.resolved) continue;
    const remaining = note.hitAt - now;
    if (remaining < -mode.hitWindowMs) {
      resolveNote(note);
      const lane = lanes[note.lane];
      if (!lane.feedbackUntil) showFeedback(lane, 0, 'Bỏ lỡ', now);
    } else if (remaining <= travelMs) {
      if (!note.element) {
        note.element = document.createElement('span');
        note.element.className = 'go-trong-note';
        lanes[note.lane].track.append(note.element);
      }
      note.element.style.top = `${(1 - remaining / travelMs) * 100}%`;
    }
  }
  if (now >= roundEndsAt) {
    if (round === mode.rounds) {
      finishGame();
      return;
    }
    startRound(now);
  }
  frame = requestAnimationFrame(tick);
}

function showPlayDeck() {
  const fullscreen = document.fullscreenElement === game;
  const topEdge = fullscreen ? 0 : siteHeader.getBoundingClientRect().bottom;
  const { top, bottom } = deck.getBoundingClientRect();
  if (top >= topEdge && bottom <= window.innerHeight) return;
  const scroll = {
    top: Math.min(top - topEdge - 4, Math.max(0, bottom - window.innerHeight + 4)),
    behavior: 'instant',
  };
  if (fullscreen) game.scrollBy(scroll);
  else window.scrollBy(scroll);
}

function beginGame(selectedMode) {
  cancelAnimationFrame(frame);
  pausedRun = null;
  pauseScreen.hidden = true;
  pause.disabled = false;
  notes.forEach(resolveNote);
  notes = [];
  lanes.forEach(clearFeedback);
  unlockAudio();
  mode = selectedMode;
  score = 0;
  hits = 0;
  round = 0;
  scoreOutput.value = score;
  hitsOutput.value = hits;
  roundOutput.value = `1/${mode.rounds}`;
  best = Math.max(best, loadBest());
  bestOutput.value = best;

  playArea.dataset.phase = 'count-in';
  board.inert = false;
  overlay.hidden = true;
  countIn.hidden = false;
  lastCountInBeat = 0;
  status.textContent = `${mode.label} · Chuẩn bị.`;
  lanes[0].button.focus({ preventScroll: true });
  showPlayDeck();
  countInEndsAt = performance.now() + COUNT_IN_BEATS * COUNT_IN_BEAT_MS;
  tick();
}

start.addEventListener('click', () => beginGame(CLASSIC));
practice.addEventListener('click', () => {
  recordGamePlay(game);
  beginGame(PRACTICE.get(tempoSelect.value) ?? PRACTICE.get('slow'));
});
restart.addEventListener('click', () => {
  recordGamePlay(game);
  beginGame(mode);
});
pause.addEventListener('click', pauseGame);
resume.addEventListener('click', resumeGame);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame();
  else if (pausedRun) resume.focus({ preventScroll: true });
});
document.addEventListener('fullscreenchange', () => {
  if (playArea.dataset.phase !== 'ready') requestAnimationFrame(showPlayDeck);
});
if (guide && guideLink && typeof guideDialog?.showModal === 'function') {
  const inlineSlot = document.createComment('Gõ trống: vị trí hướng dẫn');
  guide.before(inlineSlot);
  guideLink.setAttribute('aria-haspopup', 'dialog');
  guideLink.setAttribute('aria-controls', guideDialog.id);

  function containGuideBackdrop(event) {
    if (event.target !== guideDialog || event.ctrlKey || event.metaKey || event.touches?.length > 1) return;
    const { clientX, clientY } = event.touches?.[0] ?? event;
    const { left, top, right, bottom } = guideDialog.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) event.preventDefault();
  }
  guideDialog.addEventListener('touchmove', containGuideBackdrop, { passive: false });
  guideDialog.addEventListener('close', () => {
    if (guideDialog.open) return;
    inlineSlot.after(guide);
    document.removeEventListener('wheel', containGuideBackdrop, true);
    // A resize can hide the short-landscape opener while the guide is open.
    const active = document.activeElement;
    if (!guideLink.getClientRects().length && (active === document.body || guideDialog.contains(active))) {
      const primary = mode.practice && playArea.dataset.phase === 'finished' ? practice : start;
      (pausedRun ? resume : primary).focus({ preventScroll: true });
    }
  });
  guideLink.addEventListener('click', event => {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (guideDialog.open) return;
    // The dialog makes the pads inert; pause the existing clock until explicit resume.
    pauseGame();
    guideLink.focus({ preventScroll: true });
    guideDialog.append(guide);
    guideDialog.showModal();
    document.addEventListener('wheel', containGuideBackdrop, { capture: true, passive: false });
    guideDialog.scrollTop = 0;
  });
}

sound.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  sound.setAttribute('aria-pressed', String(soundEnabled));
  if (soundEnabled) unlockAudio();
});

board.addEventListener('keydown', event => {
  if (playArea.dataset.phase !== 'playing' || event.defaultPrevented || event.repeat
      || event.altKey || event.ctrlKey || event.metaKey) return;
  const lane = lanes.findIndex(entry => entry.key === event.key.toLowerCase());
  if (lane < 0) return;
  event.preventDefault();
  strike(lane);
});

lanes.forEach(({ button }, index) => {
  button.addEventListener('pointerdown', event => {
    if (event.button === 0) strike(index);
  });
  button.addEventListener('click', event => {
    if (event.detail === 0) strike(index);
  });
});

bestOutput.value = best;
