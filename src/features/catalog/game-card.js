import { gameCategoryLabel } from '../../../data/game-categories.js?v=92c7901d6709';
import { BEST_TIM_CHU_KEY } from '../tim-chu/records.js';
import { BEST_LADDER_KEY } from '../quiz-ladder/records.js';
import { BEST_O_AN_QUAN_KEY } from '../o-an-quan/records.js';
import { readCampaignRecords } from '../noi-cap/records.js';
import { LAYOUTS as ONET_LAYOUTS } from '../noi-cap/rules.js';
import { bestKey, lastPlayedKey, readGameRecord } from '../shared/game-common.js';
import { releaseTime } from './dates.js';
import { BEST_CASH_KEY as GOLD_MINER_CASH_KEY } from '../gold-miner/records.js';
const isNumber = value => typeof value === 'number' && Number.isFinite(value);

const formatRecord = new Intl.NumberFormat('vi');

// Một số trò chơi lưu kỷ lục theo cấp độ hoặc lưu thành tích ngoài điểm số.
const legacyRecords = {
  'co-caro': ['tobirift-co-caro-stats', 'bestStreak', 'ván liên tiếp'],
  'dap-chuot': ['tobirift-dap-chuot-scores', 'best', ''],
  'simon': ['tobirift:simon:best-round', null, 'vòng'],
  'doan-chu': ['tobirift:doan-chu:best', 'best', 'lượt'],
  'xep-mau': ['tobirift:xep-mau:best', null, 'nước'],
  'xep-bong': ['tobirift:xep-bong:best', null, 'nước đi'],
  'xoay-hinh': ['tobirift:xoay-hinh:best', null, 'lần xoay'],
  'keo-co': ['tobirift:keo-co:best', null, 'trận thắng'],
  'nhay-vuot': [bestKey('nhay-vuot'), null, 'm'],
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

function getBest(game) {
  if (game === 'tim-chu') {
    const score = readGameRecord(BEST_TIM_CHU_KEY);
    return isNumber(score) ? { value: score, unit: 'điểm' } : null;
  }
  if (game === 'do-vui') {
    // The ladder and the older timed streak are not the same scoring system.
    const score = readGameRecord(BEST_LADDER_KEY);
    return isNumber(score) ? { value: score, unit: 'điểm' } : null;
  }
  if (game === 'o-an-quan') {
    const wins = readGameRecord(BEST_O_AN_QUAN_KEY)?.wins;
    return isNumber(wins) ? { value: wins, unit: 'ván thắng' } : null;
  }
  if (game === 'dao-vang') {
    const cash = readGameRecord(GOLD_MINER_CASH_KEY);
    return isNumber(cash) ? { value: cash, unit: '$' } : null;
  }
  const legacy = legacyRecords[game];
  const standard = readGameRecord(bestKey(game));
  if (isNumber(standard)) return { value: standard, unit: legacy?.[2] ?? '' };
  if (legacy) {
    const [key, field, unit] = legacy;
    const saved = readGameRecord(key);
    const value = field ? saved?.[field] : saved;
    if (isNumber(value)) return { value, unit };
  }

  const times = timeRecords[game]?.map(key => readGameRecord(key)).filter(time => isNumber(time) && time > 0);
  if (times?.length) {
    const value = Math.min(...times) * (timeScales[game] ?? 1);
    return { value: Math.round(value * 10) / 10, unit: 'giây' };
  }

  const record = standard ?? readGameRecord(`tobirift:${game}:best`);
  if (isNumber(record)) return { value: record, unit: '' };

  const score = record?.score ?? record?.bestScore;
  if (isNumber(score)) return { value: score, unit: '' };

  if (isNumber(record?.moves)) return { value: record.moves, unit: 'lượt' };
  return null;
}

function getLastPlayed(game) {
  const saved = readGameRecord(lastPlayedKey(game), value => value);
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

export function gameThumb(game) {
  const thumb = createSpan('game-thumb');
  thumb.setAttribute('aria-hidden', 'true');
  thumb.dataset.coverId = game.id;
  // Cover markup is authored in the local game registry.
  thumb.innerHTML = game.cover;
  return thumb;
}

export function gameCard(game, readRecord = gameRecord) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'card game-card';
  link.href = game.href;

  const record = readRecord(game.id);
  const status = createSpan('game-card-status', record.label);
  status.dataset.played = String(record.played);
  const meta = createSpan('game-card-meta');
  meta.append(createSpan('game-card-genre', gameCategoryLabel(game.category)), status);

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
  link.append(gameThumb(game), body);
  item.append(link);

  return item;
}


function onetPlayed() {
  try {
    return Object.keys(ONET_LAYOUTS).some(layoutId => {
      const { completed, unfinished } = readCampaignRecords(globalThis.localStorage, layoutId);
      return completed !== null || unfinished !== null;
    });
  } catch {
    // Access to the localStorage property itself can be denied.
    return false;
  }
}

export function gameRecord(id) {
  if (id === 'noi-cap') {
    const played = onetPlayed();
    // The ledger has neither a last-played timestamp nor a comparable
    // library score. Keep both rankings and all numbers inside the game.
    return { score: -Infinity, hasBest: false, lastPlayed: 0, played,
      label: played ? 'Đã chơi' : 'Chưa có kết quả' };
  }
  const best = getBest(id);
  const lastPlayed = getLastPlayed(id);
  return {
    // Old cached collections still read score to implement their original sort.
    score: best && !best.unit ? best.value : -Infinity,
    hasBest: best !== null,
    lastPlayed,
    played: lastPlayed > 0 || best !== null,
    label: best
      ? `Kỷ lục: ${formatRecord.format(best.value)}${best.unit ? ` ${best.unit}` : ''}`
      : lastPlayed ? 'Đã chơi' : 'Chưa chơi',
  };
}
