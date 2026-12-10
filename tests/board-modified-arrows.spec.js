const { test, expect } = require('@playwright/test');

const games = [
  { id: 'co-caro', name: 'Cờ caro', board: '#board', tile: '.co-caro-cell', size: 15 },
  { id: 'noi-ong', name: 'Nối ống', board: '#board', tile: '.noi-ong-tile', size: 5, start: '#start' },
  { id: 'noi-ba', name: 'Nối ba', board: '#noi-ba-board', tile: '.noi-ba-tile', size: 8, start: '#overlay-action' },
];
const arrows = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'];

async function open(page, game) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(id => {
    let seed = 41;
    Math.random = id === 'noi-ong' ? () => .99999
      : () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  }, game.id);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto('/games/' + game.id + '.html');
  if (game.start) await page.locator(game.start).click();
  const cells = page.locator(game.board).locator(game.tile);
  const roving = page.locator(game.board).locator(game.tile + '[tabindex="0"]');
  await expect(cells).toHaveCount(game.size ** 2);
  await expect(roving).toHaveCount(1);
  await roving.focus();

  // Interior cells give every arrow a valid movement if erroneously handled.
  const selected = await cells.evaluateAll(items => items.indexOf(document.activeElement));
  const center = Math.floor(game.size / 2);
  const down = center - Math.floor(selected / game.size);
  const right = center - selected % game.size;
  for (let i = 0; i < Math.abs(down); i++) await page.keyboard.press(down > 0 ? 'ArrowDown' : 'ArrowUp');
  for (let i = 0; i < Math.abs(right); i++) await page.keyboard.press(right > 0 ? 'ArrowRight' : 'ArrowLeft');
  const index = center * game.size + center;
  await expect(cells.nth(index)).toBeFocused();

  await page.locator(game.board).evaluate(board => {
    board.addEventListener('keydown', event => {
      if (event.key.startsWith('Arrow') || event.key === 'Enter' || event.key === ' ') {
        window.lastBoardKey = event;
      }
    }, { capture: true });
  });
  return { cells, roving, index };
}

function keySeen(page) {
  return page.evaluate(() => {
    const event = window.lastBoardKey;
    window.lastBoardKey = null;
    return event && {
      key: event.key, trusted: event.isTrusted, prevented: event.defaultPrevented, repeat: event.repeat,
      control: event.ctrlKey, meta: event.metaKey, alt: event.altKey,
    };
  });
}

const boardState = cells => cells.evaluateAll(items => items.map(el =>
  [el.getAttribute('aria-label'), el.getAttribute('aria-pressed'), el.dataset.stone, el.dataset.color]));

for (const game of games) {
  test(game.name + ' yields modified arrows but retains ordinary roving and activation', async ({ page }) => {
    const { cells, roving, index } = await open(page, game);
    const original = await boardState(cells);
    for (const [key, modifier] of [['Control', 'control'], ['Meta', 'meta'], ['Alt', 'alt']]) {
      for (const arrow of arrows) {
        const shortcut = key + '+' + arrow;
        await page.keyboard.press(shortcut);
        expect(await keySeen(page), shortcut).toEqual({
          key: arrow, trusted: true, prevented: false, repeat: false,
          control: false, meta: false, alt: false, [modifier]: true,
        });
        await expect(cells.nth(index), shortcut).toBeFocused();
        await expect(cells.nth(index), shortcut).toHaveAttribute('tabindex', '0');
      }
    }
    expect(await boardState(cells)).toEqual(original);

    await page.keyboard.press('Shift+ArrowRight');
    expect(await keySeen(page)).toMatchObject({ key: 'ArrowRight', trusted: true, prevented: true });
    await expect(cells.nth(index + 1)).toBeFocused();
    try {
      await page.keyboard.down('ArrowLeft');
      await expect(cells.nth(index)).toBeFocused();
      await page.keyboard.down('ArrowLeft');
      expect(await keySeen(page)).toMatchObject({ key: 'ArrowLeft', trusted: true, prevented: true, repeat: true });
      await expect(cells.nth(index - 1)).toBeFocused();
    } finally {
      await page.keyboard.up('ArrowLeft');
    }
    await expect(roving).toHaveCount(1);
    expect(await boardState(cells)).toEqual(original);

    const current = cells.nth(index - 1);
    if (game.id === 'co-caro') {
      await page.keyboard.press('Enter');
      await expect(current).toHaveAttribute('data-stone', 'X');
      await expect(cells.and(page.locator('[data-stone="X"]'))).toHaveCount(1);
    } else if (game.id === 'noi-ba') {
      await page.keyboard.press('Space');
      await expect(current).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Enter');
      await expect(current).toHaveAttribute('aria-pressed', 'false');
    } else {
      const before = await ports(current);
      await page.keyboard.press('Space');
      expect(await ports(current)).toEqual(rotate(before));
    }
  });
}

const directions = ['trên', 'phải', 'dưới', 'trái'];
const ports = async tile => (await tile.getAttribute('aria-label')).split(', mở ')[1].split(', có nước')[0].split(', ');
const rotate = before => directions.filter((_, side) => before.includes(directions[(side + 3) % 4]));

test('Nối ống still suppresses repeated Enter and Space activations', async ({ page }) => {
  const { cells, index } = await open(page, games[1]);
  const tile = cells.nth(index);
  const initial = await ports(tile);
  try {
    await page.keyboard.down('Enter');
    expect(await ports(tile)).toEqual(rotate(initial));
    await page.keyboard.down('Enter');
    expect(await keySeen(page)).toMatchObject({ key: 'Enter', trusted: true, prevented: true, repeat: true });
    expect(await ports(tile)).toEqual(rotate(initial));
  } finally {
    await page.keyboard.up('Enter');
  }
  const afterEnter = await ports(tile);
  try {
    await page.keyboard.down('Space');
    await page.keyboard.down('Space');
    expect(await keySeen(page)).toMatchObject({ key: ' ', trusted: true, prevented: true, repeat: true });
    expect(await ports(tile)).toEqual(afterEnter);
  } finally {
    await page.keyboard.up('Space');
  }
  expect(await ports(tile)).toEqual(rotate(afterEnter));

  await page.keyboard.down('Control');
  try {
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    expect(await keySeen(page)).toMatchObject({ key: 'Enter', control: true, trusted: true, prevented: true, repeat: true });
  } finally {
    await page.keyboard.up('Enter');
    await page.keyboard.up('Control');
  }
});
