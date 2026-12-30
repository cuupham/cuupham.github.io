import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { readGameScore, recordGamePlay, writeStorageText } from '../features/shared/game-common.js';
import { getAudioContextConstructor } from '../features/shared/audio.js';

initThemeToggle();
initReveal();

const STORAGE_KEY = 'tobirift:keo-co:best';
const ROUND_COUNT = 3;
const WINS_NEEDED = 2;
const ROUND_MS = 10_000;
const RIVAL_PULL_MS = 250;
const PLAYER_FORCE = 300;
// Chế độ Theo nhịp: một đợt đủ 5 nhịp, rồi cần nghỉ trước đợt tiếp theo.
const PACE = { pulls: 5, spacingMs: 400, recoveryMs: 1400, force: 540, rivalScale: .6 };

const playArea = document.querySelector('#play-area');
const modeSelect = document.querySelector('#keo-co-mode');
const overlay = playArea.querySelector('[data-game-overlay]');
const ropePosition = document.querySelector('#rope-position');
const paceStatus = document.querySelector('#pace-status');
const game = playArea.closest('[data-game-id]');
const status = document.querySelector('#game-status');
const summary = document.querySelector('#game-summary');
const rig = document.querySelector('#rope');
const athletes = {
  player: [...rig.querySelectorAll('[data-pull-side="player"] i')],
  rival: [...rig.querySelectorAll('[data-pull-side="rival"] i')],
};
const motions = new Map();
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const portraits = Object.values(athletes).flat().flatMap(athlete => (
  ['ready', 'brace'].map(pose => athlete.querySelector(`img[data-tug-pose="${pose}"]`))
));
const pullButton = document.querySelector('#pull');
const restartButton = document.querySelector('#restart-match');
const roundOutput = document.querySelector('#round');
const scoreOutput = document.querySelector('#score');
const timeOutput = document.querySelector('#time');
const bestOutput = document.querySelector('#best');

let best = readBest();
let round = 0;
let playerWins = 0;
let rivalWins = 0;
let position = 0;
let deadline = 0;
let nextRivalPull = 0;
let clock;
let audio;
let paced = false;
let pendingPulls = 0;
let nextPacedPull = 0;
let recoverUntil = 0;
let pacePhase = '';

function readBest() {
  return readGameScore(STORAGE_KEY);
}

function unlockAudio() {
  const AudioContext = getAudioContextConstructor();
  if (!AudioContext) return;

  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {}
}

function beep(frequency, duration = .16) {
  if (audio?.state !== 'running') return;

  const now = audio.currentTime;
  const end = now + duration;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(.07, now);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(end);
}

function resetTugs() {
  for (const animation of motions.values()) animation.cancel();
  motions.clear();
  rig.removeAttribute('data-moving');
}

async function loadTugArt() {
  // Opt in only when one whole roster and the matching CSS are available.
  // Older cached markup/styles, or any missing portrait, keep the drawn silhouettes.
  if (!portraits.length || portraits.some(portrait => !portrait) ||
      typeof globalThis.CSS?.registerProperty !== 'function' ||
      getComputedStyle(rig).getPropertyValue('--keo-co-chibi').trim() !== '1') return;
  try {
    await Promise.all(portraits.map(portrait => portrait.decode()));
  } catch {
    return;
  }
  // Don't switch the artwork underneath a pull already in progress.
  for (let active = [...motions.values()].filter(animation => animation.playState === 'running');
    active.length;
    active = [...motions.values()].filter(animation => animation.playState === 'running')) {
    await Promise.allSettled(active.map(animation => animation.finished));
  }
  for (const animation of motions.values()) animation.cancel();
  motions.clear();
  rig.setAttribute('data-tug-art', '');
  for (const portrait of portraits) portrait.hidden = false;
}

function pulseTeam(side) {
  rig.setAttribute('data-moving', '');
  if (motionPreference.matches) return;

  athletes[side].forEach((athlete, index) => {
    const duration = index === 0 ? 178 : 216;
    const crest = duration * .28;
    const active = motions.get(athlete);
    if (active?.playState === 'running') {
      // Don't reset a forming tug on rapid input. A new tug during rest
      // refreshes the brace on the same compositor animation.
      if (active.currentTime > crest) active.currentTime = crest;
      return;
    }
    if (!athlete.animate) return;
    // Both hand-drawn poses share the same hand/boot anchors. Animate their
    // visibility, never skew the chibi itself; the rig still carries actual travel.
    const keyframes = rig.hasAttribute('data-tug-art') ? [
      { '--keo-co-brace': '0' },
      { '--keo-co-brace': '1', offset: .28 },
      { '--keo-co-brace': '1', offset: .68 },
      { '--keo-co-brace': '0' },
    ] : [
      { transform: 'skewX(7deg)' },
      { transform: `skewX(${index === 0 ? 23 : 26}deg)`, offset: .28 },
      { transform: 'skewX(11deg)', offset: .68 },
      { transform: 'skewX(7deg)' },
    ];
    motions.set(athlete, athlete.animate(keyframes, { duration, easing: 'ease-out' }));
  });
}

function renderRope() {
  const shift = 16 * position / (Math.abs(position) + 1200);
  rig.style.setProperty('--rope-shift', `${shift}%`);
  const lead = position < 0 ? 'Đội bạn đang dẫn' : position > 0 ? 'Đội máy đang dẫn' : 'Dây ở giữa sân';
  if (ropePosition.textContent !== lead) ropePosition.textContent = lead;
}

function renderPace(now) {
  if (!paced || playArea.dataset.phase !== 'playing') {
    paceStatus.hidden = true;
    pullButton.removeAttribute('aria-disabled');
    pullButton.setAttribute('aria-describedby', 'rope-position');
    pacePhase = '';
    return;
  }
  const phase = pendingPulls ? 'pulling' : now < recoverUntil ? 'recovering' : 'ready';
  if (pacePhase === phase) return;
  const message = {
    pulling: 'Đang kéo tự động…',
    recovering: 'Đang hồi sức…',
    ready: 'Sẵn sàng kéo.',
  }[phase];
  pacePhase = phase;
  paceStatus.hidden = false;
  paceStatus.textContent = message;
  pullButton.setAttribute('aria-disabled', String(phase !== 'ready'));
  pullButton.setAttribute('aria-describedby', 'rope-position pace-status');
}

function advancePace(now) {
  let pulled = false;
  while (pendingPulls && nextPacedPull <= now && nextPacedPull < deadline) {
    position -= PACE.force;
    pulled = true;
    pendingPulls--;
    if (pendingPulls) nextPacedPull += PACE.spacingMs;
    else recoverUntil = nextPacedPull + PACE.recoveryMs;
  }
  if (pulled) {
    renderRope();
    pulseTeam('player');
  }
  renderPace(now);
}

function stopClock() {
  clearInterval(clock);
  clock = undefined;
}

function finishRound() {
  stopClock();
  resetTugs();

  let result = 'Hai đội hòa hiệp này.';
  if (position < 0) {
    playerWins++;
    result = 'Bạn thắng hiệp này!';
    beep(740);
  } else if (position > 0) {
    rivalWins++;
    result = 'Đội máy thắng hiệp này.';
    beep(220);
  } else {
    beep(390);
  }
  scoreOutput.value = playerWins;

  if (playerWins < WINS_NEEDED && rivalWins < WINS_NEEDED && round < ROUND_COUNT) {
    playArea.dataset.phase = 'between';
    overlay.dataset.gameState = 'interstitial';
    renderPace(0);
    status.textContent = result;
    summary.textContent = `Tỉ số ${playerWins}–${rivalWins}`;
    pullButton.textContent = 'Hiệp tiếp theo';
    return;
  }

  if (!paced && playerWins === WINS_NEEDED) {
    best = Math.max(best, readBest()) + 1;
    try {
      writeStorageText(STORAGE_KEY, String(best));
    } catch {}
    bestOutput.value = `${best} trận`;
  }

  playArea.dataset.phase = 'finished';
  overlay.dataset.gameState = 'result';
  modeSelect.disabled = false;
  renderPace(0);
  status.textContent = playerWins === WINS_NEEDED
    ? 'Bạn thắng trận!'
    : rivalWins === WINS_NEEDED ? 'Đội máy thắng trận.' : 'Trận đấu hòa.';
  const record = paced ? ' · Không ghi kỷ lục' : '';
  summary.textContent = `Tỉ số ${playerWins}–${rivalWins}${record}`;
  pullButton.textContent = 'Chơi lại';
}

function advanceRound(now) {
  if (nextRivalPull <= now && nextRivalPull < deadline) {
    while (nextRivalPull <= now && nextRivalPull < deadline) {
      const force = 100 + Math.floor(Math.random() * 401);
      position += paced ? Math.round(force * PACE.rivalScale) : force;
      nextRivalPull += RIVAL_PULL_MS;
    }
    renderRope();
    pulseTeam('rival');
  }

  if (paced) advancePace(now);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const display = `${seconds} giây`;
  if (timeOutput.value !== display) timeOutput.value = display;
  if (now >= deadline) finishRound();
}

function beginRound() {
  resetTugs();
  round++;
  position = 0;
  pendingPulls = 0;
  recoverUntil = 0;
  renderRope();
  roundOutput.value = `${round}/${ROUND_COUNT}`;
  timeOutput.value = `${ROUND_MS / 1000} giây`;
  status.textContent = `Hiệp ${round} đang diễn ra`;
  summary.textContent = '';
  pullButton.textContent = paced ? 'Kéo theo nhịp' : 'Kéo';
  pullButton.setAttribute('aria-keyshortcuts', 'Space Enter');
  playArea.dataset.phase = 'playing';
  overlay.dataset.gameState = 'interstitial';

  const now = performance.now();
  deadline = now + ROUND_MS;
  nextRivalPull = now + RIVAL_PULL_MS;
  renderPace(now);
  clock = setInterval(() => advanceRound(performance.now()), 50);
}

function pullRope() {
  const now = performance.now();
  advanceRound(now);
  if (playArea.dataset.phase !== 'playing') return;
  if (paced) {
    if (pendingPulls || now < recoverUntil) return;
    pendingPulls = PACE.pulls;
    nextPacedPull = now;
    advancePace(now);
    beep(460, .12);
    return;
  }

  position -= PLAYER_FORCE;
  renderRope();
  pulseTeam('player');
  beep(460, .06);
}

function startMatch() {
  stopClock();
  recordGamePlay(game);
  unlockAudio();
  round = 0;
  paced = modeSelect.value === 'paced';
  modeSelect.disabled = true;
  playerWins = 0;
  rivalWins = 0;
  scoreOutput.value = 0;
  beginRound();
}

function handlePull() {
  const phase = playArea.dataset.phase;
  if (phase === 'playing') pullRope();
  else if (phase === 'between') beginRound();
  else startMatch();
}

pullButton.addEventListener('click', handlePull);
restartButton.addEventListener('click', () => {
  startMatch();
  pullButton.focus({ preventScroll: true });
});

document.addEventListener('keydown', event => {
  if (event.key !== ' ' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

  // Nút thật tự xử lý Space/Enter; phím tắt chỉ thêm cho vùng chơi không có điều khiển.
  if (event.target instanceof Element &&
      event.target.closest('button, a, input, textarea, select, [contenteditable]')) return;
  if (event.target !== document.body && !game.contains(event.target)) return;

  event.preventDefault();
  if (!event.repeat) handlePull();
});

motionPreference.addEventListener('change', resetTugs);
bestOutput.value = `${best} trận`;

void loadTugArt();
