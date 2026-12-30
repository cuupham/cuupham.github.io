export function visibleBottom() {
  return window.visualViewport?.height ?? window.innerHeight;
}

export function pageTop(frame, header) {
  return document.fullscreenElement === frame ? 0 : Math.max(0, header.getBoundingClientRect().bottom);
}

export function visibleWithin(element, frame, header, region = null) {
  const rect = element.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return false;
  const clip = region?.getBoundingClientRect();
  return rect.bottom > Math.max(pageTop(frame, header), clip?.top ?? 0) + 8 &&
    rect.top < Math.min(visibleBottom(), clip?.bottom ?? Infinity) - 8 &&
    rect.right > Math.max(0, clip?.left ?? 0) + 8 &&
    rect.left < Math.min(innerWidth, clip?.right ?? Infinity) - 8;
}

export function revealPageElement(element, frame, header) {
  const r = element.getBoundingClientRect();
  const top = pageTop(frame, header) + 5;
  const bottom = visibleBottom() - 5;
  if (r.top < top) {
    (document.fullscreenElement === frame ? frame : window).scrollBy({ top: r.top - top, behavior: 'instant' });
  } else if (r.bottom > bottom) {
    (document.fullscreenElement === frame ? frame : window).scrollBy({ top: r.bottom - bottom, behavior: 'instant' });
  }
}

export function revealTile(button, scroll, frame, header) {
  // Use two explicit scroll owners; never pan the entire document sideways.
  const item = button.getBoundingClientRect();
  const own = scroll.getBoundingClientRect();
  if (item.left < own.left + 3) scroll.scrollLeft -= own.left + 3 - item.left;
  else if (item.right > own.left + scroll.clientWidth - 3) {
    scroll.scrollLeft += item.right - (own.left + scroll.clientWidth - 3);
  }
  if (item.top < own.top + 3) scroll.scrollTop -= own.top + 3 - item.top;
  else if (item.bottom > own.top + scroll.clientHeight - 3) {
    scroll.scrollTop += item.bottom - (own.top + scroll.clientHeight - 3);
  }
  revealPageElement(button, frame, header);
}

export function nearestTile(tiles, old, cols) {
  if (old < 0) return tiles.findIndex((tile) => tile != null);
  const x = old % cols;
  const y = Math.floor(old / cols);
  let best = -1;
  let distance = Infinity;
  tiles.forEach((tile, index) => {
    if (tile == null) return;
    const d = Math.abs(index % cols - x) + Math.abs(Math.floor(index / cols) - y);
    if (d < distance) { best = index; distance = d; }
  });
  return best;
}

export function resolveFocusAction({
  focus, showingPanel, scrollHidden, menu, priorOverlay,
  state, previous, oldIndex, ownedVisible, ownedVisibleTile,
}) {
  if (focus === 'board' && !showingPanel && !scrollHidden) return 'board';
  if (focus === 'start' && state.phase === 'ready') return 'start';
  if (showingPanel && (focus === 'panel' || (focus === 'return-panel' && ownedVisible))) return 'panel';
  if (showingPanel && !menu && (!priorOverlay || previous.transition) && ownedVisible) return 'panel';
  if (!showingPanel && oldIndex >= 0 && !state.transition && state.board[oldIndex] == null && ownedVisibleTile) return 'tile';
  return null;
}
