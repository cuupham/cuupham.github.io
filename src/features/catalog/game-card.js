import { bestKey, lastPlayedKey } from '../shared/game-common.js';
import { releaseTime } from './dates.js';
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
// Mê cung lưu thời gian theo mili-giây (performance.now), các game còn lại
// lưu theo giây — chia cho 1000 trước khi hiển thị, nếu không kỷ lục 5,2
// giây sẽ hiện thành "5.234 giây" (L2-P0-1).
const timeScales = { 'me-cung': 0.001 };

// Metrics with unlike units are shown on the card but not ranked as points.
const nonScoreRecords = {
  'xep-bong': { key: 'tobirift:xep-bong:best', unit: 'nước', minimum: 1 },
  'xoay-hinh': { key: 'tobirift:xoay-hinh:best', unit: 'lần xoay', minimum: 1 },
  'keo-co': { key: 'tobirift:keo-co:best', unit: 'trận thắng', minimum: 0 },
  'nhay-vuot': { key: bestKey('nhay-vuot'), unit: 'm', minimum: 1 },
};

function getBest(game) {
  if (Object.hasOwn(nonScoreRecords, game)) {
    const { key, unit, minimum } = nonScoreRecords[game];
    const value = readRecord(key);
    return Number.isSafeInteger(value) && value >= minimum ? { value, unit } : null;
  }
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
  if (times?.length) {
    const value = Math.min(...times) * (timeScales[game] ?? 1);
    return { value: Math.round(value * 10) / 10, unit: 'giây' };
  }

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

export function gameCard(game) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'card game-card';
  link.href = game.href;

  const thumb = createSpan('game-thumb');
  thumb.setAttribute('aria-hidden', 'true');
  thumb.innerHTML = game.cover;

  const record = gameRecord(game.id);
  const status = createSpan('game-card-status', record.label);
  status.dataset.played = String(record.lastPlayed > 0 || record.score > -Infinity || record.label.startsWith('Kỷ lục:'));
  const meta = createSpan('game-card-meta');
  meta.append(createSpan('game-card-genre', game.category), status);

  const body = createSpan('game-card-body');
  body.append(
    createSpan('game-card-title', game.title),
    createSpan('game-card-desc', game.description),
    releaseTime(game.releasedAt),
    meta,
  );
  if (game.featured) {
    const badge = createSpan('game-card-featured', 'Nổi bật hôm nay');
    link.prepend(badge);
  }
  link.append(thumb, body);
  item.append(link);

  return item;
}


export function gameRecord(id) {
  const best = getBest(id);
  const lastPlayed = getLastPlayed(id);
  return { score: best && !best.unit ? best.value : -Infinity, lastPlayed,
    label: best ? `Kỷ lục: ${new Intl.NumberFormat('vi').format(best.value)}${best.unit ? ` ${best.unit}` : ''}` : lastPlayed ? 'Đã chơi' : 'Chưa chơi' };
}
