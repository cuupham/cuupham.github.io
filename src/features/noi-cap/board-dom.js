export function syncTileArtwork(image, fallback) {
  // Browsers may continue painting the last decoded image while a new src loads.
  const ready = image.complete && image.naturalWidth > 0 && image.currentSrc === image.src;
  image.hidden = !ready;
  fallback.hidden = ready;
}

export function buildGridDom({ board, scroll, cells, rows, cols }) {
  cells.length = 0;
  board.replaceChildren();
  scroll.scrollTop = 0;
  scroll.scrollLeft = 0;
  board.style.setProperty('--nc-columns', cols);
  board.setAttribute('aria-rowcount', String(rows));
  board.setAttribute('aria-colcount', String(cols));
  board.setAttribute('aria-label', 'Bàn nối linh thú ' + cols + ' cột, ' + rows + ' hàng');
  const rowsNode = document.createDocumentFragment();
  for (let row = 0; row < rows; row += 1) {
    const rowNode = document.createElement('div');
    rowNode.className = 'nc-row';
    rowNode.setAttribute('role', 'row');
    for (let col = 0; col < cols; col += 1) {
      const cell = document.createElement('div');
      const button = document.createElement('button');
      const image = document.createElement('img');
      const fallback = document.createElement('span');
      cell.className = 'nc-cell';
      cell.setAttribute('role', 'gridcell');
      button.className = 'nc-tile';
      button.type = 'button';
      button.tabIndex = -1;
      button.dataset.index = String(row * cols + col);
      button.dataset.row = String(row);
      button.dataset.col = String(col);
      image.alt = '';
      image.draggable = false;
      image.decoding = 'async';
      fallback.className = 'nc-tile-fallback';
      fallback.setAttribute('aria-hidden', 'true');
      fallback.hidden = true;
      const syncArtwork = () => syncTileArtwork(image, fallback);
      image.addEventListener('error', syncArtwork);
      image.addEventListener('load', syncArtwork);
      button.append(image, fallback);
      cell.append(button);
      rowNode.append(cell);
      cells.push({ cell, button, image, fallback, kind: undefined });
    }
    rowsNode.append(rowNode);
  }
  board.append(rowsNode);
}

export function renderTileDom(slot, index, kind, selected, matched, hinted, getTileArt) {
  if (slot.kind !== kind) {
    slot.kind = kind;
    if (kind == null) {
      slot.cell.setAttribute('aria-hidden', 'true');
      slot.button.hidden = true;
      delete slot.button.dataset.kind;
    } else {
      const { name, short, src } = getTileArt(kind + 1);
      slot.cell.removeAttribute('aria-hidden');
      slot.button.hidden = false;
      slot.button.dataset.kind = String(kind);
      slot.button.setAttribute('aria-label', name + ', hàng ' + (Number(slot.button.dataset.row) + 1) + ', cột ' + (Number(slot.button.dataset.col) + 1));
      slot.fallback.textContent = short ?? name;
      // A previously failed resource can retry on a later assignment, not on each render.
      if (slot.image.getAttribute('src') !== src || (slot.image.complete && !slot.image.naturalWidth)) {
        slot.image.src = src;
      }
      syncTileArtwork(slot.image, slot.fallback);
    }
  }
  const active = String(index === selected);
  const pair = String(Boolean(matched?.includes(index)));
  const clue = String(Boolean(hinted?.includes(index)));
  if (slot.button.dataset.selected !== active) {
    slot.button.dataset.selected = active;
    slot.button.setAttribute('aria-pressed', active);
  }
  if (slot.button.dataset.matched !== pair) slot.button.dataset.matched = pair;
  if (slot.button.dataset.hint !== clue) {
    slot.button.dataset.hint = clue;
    if (clue === 'true') slot.button.setAttribute('aria-description', 'Ô được gợi ý');
    else slot.button.removeAttribute('aria-description');
  }
}

export function drawRouteSvg({ line, lastLine, scroll, field, cells, cols, rows }) {
  if (!lastLine || scroll.hidden) {
    line.setAttribute('hidden', '');
    return;
  }
  const outer = field.getBoundingClientRect();
  const first = cells[0]?.cell.getBoundingClientRect();
  const second = cells[1]?.cell.getBoundingClientRect();
  const below = cells[cols]?.cell.getBoundingClientRect();
  if (!first || !second || !below || outer.width === 0) return;
  const dx = second.left - first.left;
  const dy = below.top - first.top;
  const x0 = first.left - outer.left + first.width / 2;
  const y0 = first.top - outer.top + first.height / 2;
  const edge = 3.75;
  const coords = lastLine.path.map(({ x, y }) => [
    x < 0 ? edge : x >= cols ? outer.width - edge : x0 + x * dx,
    y < 0 ? edge : y >= rows ? outer.height - edge : y0 + y * dy,
  ].join(',')).join(' ');
  line.querySelectorAll('polyline').forEach((poly) => poly.setAttribute('points', coords));
  // SVG elements do not reflect the HTML .hidden property.
  line.removeAttribute('hidden');
}
