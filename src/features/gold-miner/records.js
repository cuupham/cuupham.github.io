// Cash and stage from the previous balance are not comparable with this release.
export const BEST_CASH_KEY = 'tobirift:dao-vang:v2:best-cash';
export const BEST_LEVEL_KEY = 'tobirift:dao-vang:v2:best-level';
export const LEGACY_CASH_KEY = 'tobirift:dao-vang:classic:best';
export const SOUND_KEY = 'tobirift:dao-vang:classic:sound';

export function readScore(storage, key) {
  try {
    const value = Number(storage.getItem(key));
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
  } catch { return 0; }
}

export function storeScore(storage, key, score) {
  const value = Math.max(readScore(storage, key), score);
  try { storage.setItem(key, String(value)); } catch {}
  return value;
}
