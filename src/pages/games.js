import { GAMES } from '../../data/games.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';
import { bestKey, lastPlayedKey } from '../features/shared/game-common.js';

initThemeToggle();
initReveal();

const collator = new Intl.Collator('vi', { numeric: true });
const numberFormat = new Intl.NumberFormat('vi');
const controls = document.querySelector('.game-library-controls');
const list = document.querySelector('.game-list');
const search = document.querySelector('#game-search');
const sort = document.querySelector('#game-sort');
const results = controls.querySelector('.game-library-results');
const filters = [...controls.querySelectorAll('[data-category]')];

const normalize = text => text.toLocaleLowerCase('vi')
  .normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const isNumber = value => typeof value === 'number' && Number.isFinite(value);

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readRecord(key) {
  try {
    return JSON.parse(readStorage(key));
  } catch {
    return null;
  }
}

// Một số trò chơi lưu kỷ lục theo cấp độ hoặc lưu thành tích ngoài điểm số.
const legacyRecords = {
  'co-caro': ['tobirift-co-caro-stats', 'bestStreak', 'ván liên tiếp'],
  'dap-chuot': ['tobirift-dap-chuot-scores', 'best', ''],
  'simon': ['tobirift:simon:best-round', null, 'vòng'],
  'doan-chu': ['tobirift:doan-chu:best', 'best', 'lượt'],
  'o-an-quan': ['tobirift:o-an-quan:best', 'wins', 'ván thắng'],
  'xep-mau': ['tobirift:xep-mau:best', null, 'nước'],
};
const timeRecords = {
  'do-min': ['de', 'vua', 'kho'].map(level => `tobirift-do-min-best-${level}`),
  'me-cung': [11, 17, 25].map(size => bestKey(`me-cung-${size}`)),
  sudoku: ['easy', 'medium', 'hard'].map(level => `tobirift:sudoku:best:${level}`),
};

function getBest(game) {
  const standard = readRecord(bestKey(game));
  if (isNumber(standard)) return { value: standard, unit: '' };

  const legacy = legacyRecords[game];
  if (legacy) {
    const [key, field, unit] = legacy;
    const saved = readRecord(key);
    const value = field ? saved?.[field] : saved;
    if (isNumber(value)) return { value, unit };
  }

  const times = timeRecords[game]?.map(readRecord).filter(time => isNumber(time) && time > 0);
  if (times?.length) return { value: Math.min(...times), unit: 'giây' };

  const record = standard ?? readRecord(`tobirift:${game}:best`);
  if (isNumber(record)) return { value: record, unit: '' };

  const score = record?.score ?? record?.bestScore;
  if (isNumber(score)) return { value: score, unit: '' };

  if (isNumber(record?.moves)) return { value: record.moves, unit: 'lượt' };
  return null;
}

function getLastPlayed(game) {
  const saved = readStorage(lastPlayedKey(game));
  if (!saved?.trim()) return 0;
  const time = Number(saved);
  return Number.isFinite(time) ? Math.max(0, time) : Math.max(0, Date.parse(saved) || 0);
}

function createSpan(className, text = '') {
  const span = document.createElement('span');
  if (className) span.className = className;
  span.textContent = text;
  return span;
}

function createCard(game) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'card game-card';
  link.href = game.href;

  const thumb = createSpan('game-thumb');
  thumb.setAttribute('aria-hidden', 'true');
  thumb.innerHTML = game.cover;

  const status = createSpan('game-card-status', 'Chưa chơi');
  const meta = createSpan('game-card-meta');
  meta.append(createSpan('', game.category), status, createSpan('game-card-play', 'Chơi'));

  const body = createSpan('game-card-body');
  body.append(
    createSpan('game-card-title', game.title),
    createSpan('game-card-desc', game.description),
    meta,
  );
  link.append(thumb, body);
  item.append(link);

  return {
    ...game, item, link, status,
    searchable: normalize(`${game.title} ${game.id.replaceAll('-', ' ')}`),
  };
}

const cards = GAMES.map(createCard).sort((a, b) => collator.compare(a.title, b.title));

// Dùng ngày địa phương, quy đổi qua UTC để mỗi ngày tăng đúng một đơn vị.
const now = new Date();
const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
const featured = cards[(day % cards.length + cards.length) % cards.length];
const badge = document.createElement('span');
badge.className = 'game-card-featured';
badge.textContent = 'Nổi bật hôm nay';
featured.link.prepend(badge);

const counts = new Map();
for (const { category } of cards) counts.set(category, (counts.get(category) ?? 0) + 1);
for (const button of filters) {
  const category = button.dataset.category;
  const count = category ? counts.get(category) ?? 0 : cards.length;
  button.append(` (${count})`);
}

let category = '';

function filterCards() {
  const terms = normalize(search.value).trim().split(/\s+/);
  let visible = 0;
  for (const card of cards) {
    const matches = (!category || card.category === category)
      && terms.every(term => card.searchable.includes(term));
    card.item.hidden = !matches;
    if (matches) visible++;
  }
  results.textContent = visible ? `${visible} trò chơi` : 'Không tìm thấy trò chơi.';
}

function sortCards() {
  const key = sort.value;
  // Khi điểm hoặc ngày trùng nhau, giữ thứ tự A–Z.
  const ordered = key === 'title'
    ? [featured, ...cards.filter(card => card !== featured)]
    : [...cards].sort((a, b) => (b[key] ?? -Infinity) - (a[key] ?? -Infinity) || 0);
  list.append(...ordered.map(card => card.item));
}

function refreshRecords() {
  for (const card of cards) {
    const best = getBest(card.id);
    card.score = best && !best.unit ? best.value : null;
    card.lastPlayed = getLastPlayed(card.id);
    if (best) {
      const unit = best.unit ? ` ${best.unit}` : '';
      card.status.textContent = `Kỷ lục: ${numberFormat.format(best.value)}${unit}`;
    } else {
      card.status.textContent = card.lastPlayed > 0 ? 'Đã chơi' : 'Chưa chơi';
    }
  }
  sortCards();
}

for (const button of filters) {
  button.addEventListener('click', () => {
    category = button.dataset.category;
    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === button));
    filterCards();
  });
}
search.addEventListener('input', filterCards);
sort.addEventListener('change', sortCards);
window.addEventListener('pageshow', event => {
  if (event.persisted) refreshRecords();
});

refreshRecords();
filterCards();
controls.hidden = false;
