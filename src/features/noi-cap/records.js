import { LAYOUTS, RULESET_VERSION, STAGES } from './rules.js';

const SCHEMA_VERSION = 1;

export function personalBestKey(layoutId) {
  if (!Object.hasOwn(LAYOUTS, layoutId)) return null;
  return `tobirift:noi-cap:best:${RULESET_VERSION}:${layoutId}`;
}

function parseRecord(record, layoutId) {
  if (!record || !Object.hasOwn(LAYOUTS, layoutId) || record.schemaVersion !== SCHEMA_VERSION ||
      !Number.isSafeInteger(record.score) || record.score < 0 || record.score > LAYOUTS[layoutId].maxScore ||
      !Number.isSafeInteger(record.stagesCleared) || record.stagesCleared < 0 || record.stagesCleared > STAGES.length) {
    return null;
  }
  return { schemaVersion: SCHEMA_VERSION, score: record.score, stagesCleared: record.stagesCleared };
}

export function readPersonalBest(storage, layoutId) {
  const key = personalBestKey(layoutId);
  if (!key) return null;
  try {
    return parseRecord(JSON.parse(storage.getItem(key)), layoutId);
  } catch {
    return null;
  }
}

export function writePersonalBest(storage, layoutId, result) {
  const key = personalBestKey(layoutId);
  if (!key) return null;
  const old = readPersonalBest(storage, layoutId);
  const next = parseRecord({ schemaVersion: SCHEMA_VERSION, score: result?.score,
    stagesCleared: result?.stagesCleared }, layoutId);
  if (!next || (old && (old.score > next.score ||
      (old.score === next.score && old.stagesCleared >= next.stagesCleared)))) return old;
  try {
    storage.setItem(key, JSON.stringify(next));
    return next;
  } catch {
    return old;
  }
}
