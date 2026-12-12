import { LAYOUTS, PAIR_POINTS, ROUND_MS, RULESET_VERSION, STAGES } from './rules.js';

const SCHEMA_VERSION = 2;
const COMPLETE = 'campaign-complete';
const LOSSES = new Set(['lost-timeout', 'lost-stuck']);

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const empty = storageStatus => ({ completed: null, unfinished: null, storageStatus });

export function campaignRecordKey(layoutId) {
  if (!Object.hasOwn(LAYOUTS, layoutId)) return null;
  return `tobirift:noi-cap:campaign-records:v${SCHEMA_VERSION}:${RULESET_VERSION}:${layoutId}`;
}

function normalizeSlot(record, layoutId, slot) {
  if (!isObject(record)) return null;
  const { score, stagesCleared } = record;
  if (!Number.isSafeInteger(score) || !Number.isSafeInteger(stagesCleared)) return null;

  const { cols, rows, maxScore } = LAYOUTS[layoutId];
  const perStage = cols * rows / 2 * PAIR_POINTS;
  const clearedAll = slot === 'completed';
  if (clearedAll ? stagesCleared !== STAGES.length : stagesCleared < 0 || stagesCleared >= STAGES.length) return null;

  // A loss can count matches in the unfinished board, but cannot award its
  // bonus or include its last pair: that pair would have cleared the board.
  const minimum = stagesCleared * perStage;
  const maximum = clearedAll ? maxScore
    : stagesCleared * (perStage + ROUND_MS / 1000) + perStage - PAIR_POINTS;
  if (score < minimum || score > maximum || (stagesCleared === 0 && score % PAIR_POINTS !== 0)) return null;
  return { score, stagesCleared };
}

export function readCampaignRecords(storage, layoutId) {
  const key = campaignRecordKey(layoutId);
  if (!key) return empty('unavailable');
  let raw;
  try {
    raw = storage.getItem(key);
  } catch {
    return empty('unavailable');
  }
  if (raw === null) return empty('ok');

  let record;
  try {
    record = JSON.parse(raw);
  } catch {
    return empty('corrupt');
  }
  if (!isObject(record) || record.schemaVersion !== SCHEMA_VERSION ||
      record.rulesetVersion !== RULESET_VERSION || record.layoutId !== layoutId) return empty('corrupt');

  // A corrupt slot does not erase a valid sibling in the same layout.
  const completed = normalizeSlot(record.completed, layoutId, 'completed');
  const unfinished = normalizeSlot(record.unfinished, layoutId, 'unfinished');
  const corrupt = (completed === null && record.completed !== null) ||
    (unfinished === null && record.unfinished !== null);
  return { completed, unfinished, storageStatus: corrupt ? 'corrupt' : 'ok' };
}

function isBetter(next, old, slot) {
  if (!old) return true;
  if (slot === 'unfinished' && next.stagesCleared !== old.stagesCleared) {
    return next.stagesCleared > old.stagesCleared;
  }
  return next.score > old.score;
}

export function writeCampaignResult(storage, layoutId, result) {
  const previous = readCampaignRecords(storage, layoutId);
  // The caller must not label an explicit END_RUN/REPLAY as an earned loss.
  // A marked abandonment is also rejected, even if it has an eligible phase.
  const phase = result?.phase;
  const slot = phase === COMPLETE ? 'completed' : LOSSES.has(phase) ? 'unfinished' : null;
  if (!slot || result.abandoned === true || (result.layoutId !== undefined && result.layoutId !== layoutId)) {
    return { ...previous, writeStatus: 'ignored' };
  }
  if (previous.storageStatus === 'unavailable') return { ...previous, writeStatus: 'unavailable' };
  const next = normalizeSlot(result, layoutId, slot);
  if (!next) return { ...previous, writeStatus: 'ignored' };
  if (!isBetter(next, previous[slot], slot)) return { ...previous, writeStatus: 'unchanged' };

  const snapshot = { completed: previous.completed, unfinished: previous.unfinished, [slot]: next };
  try {
    storage.setItem(campaignRecordKey(layoutId), JSON.stringify({
      schemaVersion: SCHEMA_VERSION, rulesetVersion: RULESET_VERSION, layoutId, ...snapshot,
    }));
    return { ...snapshot, storageStatus: 'ok', writeStatus: 'saved' };
  } catch {
    // Never present an unsaved result as the new persisted personal record.
    return { ...previous, storageStatus: 'unavailable', writeStatus: 'unavailable' };
  }
}
