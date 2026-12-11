import { gameCategoryLabel, nextGameInCategory } from '../../../data/game-categories.js?v=92c7901d6709';
import { restoreLibraryReturn } from '../catalog/return-link.js';
import { GAMES, LISTED_GAMES } from '../../../data/games.js?v=ea53a14390f7';
import { gameCategoryUrl } from '../catalog/category-url.js';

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
  const played = game.querySelector('[data-game-played]');
  if (played) played.hidden = false;
}

function linkCategory(game, meta, id) {
  const category = gameCategoryLabel(id);
  if (!category) return;
  const href = gameCategoryUrl(id);
  const categoryLink = () => {
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.textContent = category;
    anchor.className = 'game-category-link';
    return anchor;
  };
  const reconcile = (element, replace) => {
    if (element?.matches('a.game-category-link')) {
      // Keep the static anchor in place, including its focus.
      if (element.getAttribute('href') !== href) element.href = href;
      if (element.textContent !== category) element.textContent = category;
    } else {
      replace(categoryLink());
    }
  };
  const chip = meta.firstElementChild;
  if (chip) reconcile(chip, link => chip.replaceWith(link));
  const crumb = game.querySelector('.game-breadcrumb li[aria-current="page"]')?.previousElementSibling;
  if (crumb?.matches('li')) reconcile(crumb.firstElementChild, link => crumb.replaceChildren(link));
}

function addGameGuide(game, metadata) {
  const hint = game.querySelector('.game-hint');
  const meta = game.querySelector('.game-meta');
  if (metadata && meta) {
    linkCategory(game, meta, metadata.category);
    const objective = document.createElement('p');
    objective.className = 'game-objective';
    objective.textContent = metadata.description;
    meta.after(objective);
  }
  if (!hint || !meta) return;

  // Keep the original node and ID: games use them for aria-describedby and tips.
  const guide = document.createElement('section');
  guide.className = 'game-guide';
  guide.id = 'game-guide';
  guide.tabIndex = -1;
  const heading = document.createElement('h2');
  heading.id = 'game-guide-heading';
  heading.textContent = 'Cách chơi';
  guide.setAttribute('aria-labelledby', heading.id);
  hint.before(guide);
  guide.append(heading, hint);

  const link = document.createElement('a');
  link.className = 'game-guide-link';
  link.href = '#game-guide';
  link.textContent = 'Cách chơi';
  meta.append(link);
}

function initGamePage(game) {
  const { gameId } = game.dataset;
  const metadata = GAMES.find(entry => entry.id === gameId);
  const playArea = game.querySelector('.play-area');
  const canvas = playArea?.querySelector(':scope > canvas[width][height]');
  // Prefer an explicitly authored layout. A wide intrinsic board can opt in
  // automatically without maintaining an unrelated list of game IDs.
  if (!game.dataset.gameLayout && canvas?.height > 0 && canvas.width / canvas.height >= 1.5) {
    game.dataset.gameLayout = 'wide';
  }
  addGameGuide(game, metadata);
  const overlay = playArea?.querySelector('[data-game-overlay]');
  if (!overlay) return;
  const start = game.querySelector(`#${overlay.dataset.start}`);
  const replay = game.querySelector(`#${overlay.dataset.replay}`);
  const sharedReplay = replay.id === 'game-replay';
  const endLinks = overlay.querySelector('.game-end-links');
  const endRecord = overlay.querySelector('.game-end-record');
  const next = endLinks.querySelector('[data-game-next]');
  const toolbar = game.querySelector('.game-toolbar');
  restoreLibraryReturn(toolbar?.querySelector('.game-toolbar-library'));
  // The result may offer a separate library link. Keep its destination in
  // sync with the toolbar without changing the next-game recommendation.
  restoreLibraryReturn(endLinks.querySelector('a[href="/games/"]:not([data-game-next])'));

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
    const state = overlay.dataset.gameState;
    const opening = visible && (state
      ? state === 'opening'
      : !start.hidden && start.textContent.trim() === 'Bắt đầu');
    const label = replay.textContent.trim();
    const end = visible && (state
      ? state === 'result'
      : sharedReplay
        ? playArea.dataset.phase === 'won'
        : !replay.hidden && ['Chơi lại', 'Ván mới', 'Mê cung mới'].includes(label));

    overlay.toggleAttribute('data-game-opening', opening);
    overlay.toggleAttribute('data-game-end', end);
    endLinks.hidden = !end;
    endRecord.hidden = !end;
    if (sharedReplay) replay.hidden = !end;
    // Explicit controllers own their localized action labels, including mode changes.
    const variant = end && !state && label !== 'Chơi lại';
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
  overlayObserver.observe(overlay, {
    attributes: true, attributeFilter: ['hidden', 'data-game-state'],
  });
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

  if (metadata) next.href = nextGameInCategory(metadata, LISTED_GAMES, next.getAttribute('href'))?.href ?? '/games/';

  // Keep touch controls outside the board reachable in fullscreen.
  const fullscreen = toolbar.querySelector('.game-fullscreen');
  const updateFullscreen = () => {
    const active = document.fullscreenElement === game;
    fullscreen.setAttribute('aria-pressed', String(active));
    fullscreen.setAttribute('aria-label', active ? 'Thoát toàn màn hình' : 'Toàn màn hình');
  };
  // Restore only the affected decks, where the fullscreen scroller can move
  // the outer document away from the still-focused button when it closes.
  const restoreFullscreenView = gameId === '2048' || gameId === 'tetris';
  let fullscreenView = null;
  const fullscreenButtonVisible = () => {
    const { top, bottom, left, right, width, height } = fullscreen.getBoundingClientRect();
    const viewport = window.visualViewport;
    const viewportTop = viewport?.offsetTop ?? 0;
    const viewportLeft = viewport?.offsetLeft ?? 0;
    const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
    return width > 0 && height > 0 &&
      top >= Math.max(viewportTop, headerBottom) && bottom <= viewportTop + (viewport?.height ?? window.innerHeight) &&
      left >= viewportLeft && right <= viewportLeft + (viewport?.width ?? window.innerWidth);
  };
  if (restoreFullscreenView) {
    document.addEventListener('focusin', event => {
      if (fullscreenView && document.fullscreenElement === game) {
        fullscreenView.ownsFocus = event.target === fullscreen;
      }
    });
  }

  fullscreen.disabled = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    const exiting = document.fullscreenElement === game;
    const entry = !exiting && restoreFullscreenView && !fullscreenView && fullscreenButtonVisible()
      ? { left: window.scrollX, top: window.scrollY, entered: false, ownsFocus: false }
      : null;
    if (entry) fullscreenView = entry;
    try {
      if (exiting) await document.exitFullscreen();
      else await game.requestFullscreen();
    } catch {
      if (fullscreenView === entry) fullscreenView = null;
      updateFullscreen();
    }
  });
  document.addEventListener('fullscreenchange', () => {
    updateFullscreen();
    if (!fullscreenView) return;
    if (document.fullscreenElement === game) {
      fullscreenView.entered = true;
      fullscreenView.ownsFocus = document.activeElement === fullscreen;
      return;
    }
    if (!fullscreenView.entered) return;

    const { left, top, ownsFocus } = fullscreenView;
    fullscreenView = null;
    if (ownsFocus && document.hasFocus() && document.activeElement === fullscreen &&
        (window.scrollX !== left || window.scrollY !== top) && !fullscreenButtonVisible()) {
      window.scrollTo({ left, top, behavior: 'instant' });
    }
  });
}

const gamePage = globalThis.document?.querySelector('.game[data-game-id]');
if (gamePage) initGamePage(gamePage);
