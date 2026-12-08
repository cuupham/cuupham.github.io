// Hằng dùng chung giữa các game — mỗi giá trị chỉ định nghĩa ở đây.

// Ngưỡng vuốt tối thiểu (px) để nhận một lần vuốt đổi hướng/trượt ô.
// Cả ba game chạm (rắn, Tetris, 2048) dùng cùng độ nhạy.
export const SWIPE_MIN_PX = 24;

// Key localStorage lưu kỷ lục của một game: 'tobirift-<game>-best'.
export const bestKey = (gameId) => `tobirift-${gameId}-best`;
export const lastPlayedKey = (gameId) => `tobirift-${gameId}-last-played`;

export function readGameRecord(key, parse = JSON.parse) {
  try {
    return parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function readGameScore(key, validate = Number.isSafeInteger) {
  const score = readGameRecord(key, Number);
  return Number.isFinite(score) && validate(score) && score >= 0 ? score : 0;
}

export function writeGameRecord(key, record, validateScore = Number.isSafeInteger) {
  try {
    if (typeof record === 'number' &&
        (!validateScore(record) || record <= readGameScore(key, validateScore))) return false;
    localStorage.setItem(key, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function recordGamePlay(game) {
  try {
    localStorage.setItem(lastPlayedKey(game.dataset.gameId), String(Date.now()));
  } catch {
    return;
  }
  game.querySelector('[data-game-played]').hidden = false;
}

function initGamePage(game) {
  const { gameId, sameCategory, nearbyGames } = game.dataset;
  const playArea = game.querySelector('.play-area');
  const overlay = playArea.querySelector('[data-game-overlay]');
  const start = game.querySelector(`#${overlay.dataset.start}`);
  const replay = game.querySelector(`#${overlay.dataset.replay}`);
  const sharedReplay = replay.id === 'game-replay';
  const endLinks = overlay.querySelector('.game-end-links');
  const endRecord = overlay.querySelector('.game-end-record');
  const next = endLinks.querySelector('[data-game-next]');
  const toolbar = game.querySelector('.game-toolbar');
  // Chỉ giữ bộ lọc khi người chơi thực sự đến từ kho game cùng site.
  // Dùng đường dẫn tương đối sau khi kiểm tra origin để không tạo chuyển hướng ngoài site.
  if (document.referrer) {
    const from = new URL(document.referrer);
    if (from.origin === location.origin && from.pathname === '/games/' && from.search) {
      for (const link of [toolbar.querySelector('.game-toolbar-library'), endLinks.querySelector('a[href="/games/"]')]) {
        if (link) link.href = from.pathname + from.search;
      }
    }
  }

  // Each game already supplies its own record format, including time and streaks.
  const best = [...game.querySelectorAll('.hud [id^="best"]')];
  const progress = [...game.querySelectorAll('.hud :is(#level, #round, #streak, #longest-chain)')];
  const metaRecord = game.querySelector('[data-game-record]');
  const summarize = stats => stats.map(stat => `${stat.previousElementSibling.textContent}: ${stat.textContent}`).join(' · ');

  function updateRecord() {
    metaRecord.textContent = summarize(best);
    if (!endRecord.hidden) endRecord.textContent = summarize([...best, ...progress]);
  }

  const played = game.querySelector('[data-game-played]');
  const playedKey = lastPlayedKey(gameId);
  try {
    if (localStorage.getItem(playedKey)) played.hidden = false;
  } catch {
    // Game records and controls still work when storage is unavailable.
  }

  // These games record play on the first game action instead of a start control.
  if (!['co-caro', 'keo-co', 'memory', 'sudoku'].includes(gameId)) {
    const recordPlay = () => recordGamePlay(game);
    start.addEventListener('click', recordPlay);
    if (replay !== start) replay.addEventListener('click', recordPlay);
  }

  // Game-specific scripts own the overlay and can use it for pauses, countdowns,
  // or round feedback. Only a visible opening or replay control changes its style.
  function updateOverlay() {
    const visible = !overlay.hidden;
    // Các game mới khai báo phase; giữ tương thích cho game chưa chuyển đổi.
    const phase = overlay.dataset.overlayPhase;
    const opening = visible && (phase
      ? phase === 'opening'
      : !start.hidden && start.textContent.trim() === 'Bắt đầu');
    const label = replay.textContent.trim();
    const end = visible && (phase ? phase === 'end' : sharedReplay
      ? playArea.dataset.phase === 'won'
      : !replay.hidden && ['Chơi lại', 'Ván mới', 'Mê cung mới'].includes(label));

    overlay.toggleAttribute('data-game-opening', opening);
    overlay.toggleAttribute('data-game-end', end);
    endLinks.hidden = !end;
    endRecord.hidden = !end;
    if (sharedReplay) replay.hidden = !end;
    const variant = end && label !== 'Chơi lại';
    if (variant) replay.setAttribute('aria-label', `Chơi lại · ${label}`);
    else if (replay.hasAttribute('data-game-replay-variant')) replay.removeAttribute('aria-label');
    replay.toggleAttribute('data-game-replay-variant', variant);
    if (end) updateRecord();
  }

  // Watch the existing game-controlled DOM, leaving game state and listeners intact.
  const overlayObserver = new MutationObserver(updateOverlay);
  const controlChanges = {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['hidden'],
  };
  overlayObserver.observe(overlay, { attributes: true, attributeFilter: ['hidden', 'data-overlay-phase'] });
  overlayObserver.observe(start, controlChanges);
  if (replay !== start && !sharedReplay) {
    overlayObserver.observe(replay, controlChanges);
  }
  if (sharedReplay) {
    overlayObserver.observe(playArea, { attributes: true, attributeFilter: ['data-phase'] });
    replay.addEventListener('click', () => game.querySelector('#restart').click());
  }
  const recordObserver = new MutationObserver(updateRecord);
  for (const stat of [...best, ...progress]) {
    recordObserver.observe(stat, { subtree: true, childList: true, characterData: true });
  }
  updateRecord();
  updateOverlay();

  const restart = toolbar.querySelector('[data-game-restart]');
  restart?.addEventListener('click', () => {
    const control = game.querySelector(`#${restart.dataset.gameRestart}`);
    if (control?.disabled) return;
    const canRestart = !restart.hasAttribute('data-restart-requires-overlay')
      || overlay.hasAttribute('data-game-opening')
      || overlay.hasAttribute('data-game-end');
    if (control && canRestart) control.click();
    else location.reload();
  });

  const candidates = (sameCategory || nearbyGames || '').split(' ')
    .filter(slug => slug && slug !== gameId);
  next.addEventListener('click', () => {
    if (!candidates.length) return;
    const slug = candidates[Math.floor(Math.random() * candidates.length)];
    next.href = `/games/${slug}.html`;
  });

  // Keep touch controls outside the board reachable in fullscreen.
  const fullscreen = toolbar.querySelector('.game-fullscreen');
  const updateFullscreen = () => {
    const active = document.fullscreenElement === game;
    fullscreen.setAttribute('aria-pressed', String(active));
    fullscreen.setAttribute('aria-label', active ? 'Thoát toàn màn hình' : 'Toàn màn hình');
  };
  fullscreen.disabled = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === game) await document.exitFullscreen();
      else await game.requestFullscreen();
    } catch {
      updateFullscreen();
    }
  });
  document.addEventListener('fullscreenchange', updateFullscreen);
}

const gamePage = globalThis.document?.querySelector('.game[data-game-id]');
if (gamePage) initGamePage(gamePage);
