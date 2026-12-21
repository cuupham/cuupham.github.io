import { ENDING, GEAR, INTRO, LEVELS } from './levels.js';

export const SLOT_KEY = 'tobi-an-phieu-du-v1';
const screens = new Set(['opening', 'chapter', 'play', 'outcome', 'ending', 'finished']);
const finalChapter = LEVELS.length - 1;
const finalStep = LEVELS[finalChapter].steps.length - 1;

export const startRun = () => ({ chapter: 0, step: 0, screen: 'opening', line: 0, gear: 'sword' });

export function getStory(run) {
  const level = LEVELS[run.chapter];
  const objective = level.steps[run.step];
  switch (run.screen) {
    case 'opening':
      return { lines: INTRO, title: 'Ba nút trên sợi dây', art: level.art };
    case 'chapter':
      return { lines: level.intro, title: level.subtitle, art: level.art };
    case 'outcome': {
      const closing = run.step === level.steps.length - 1;
      return { lines: [...objective.done, ...(closing ? level.outro : [])], title: objective.label, art: level.art };
    }
    case 'ending':
      return { lines: ENDING, title: 'Về cùng một đường', art: LEVELS[0].art };
    default:
      return null;
  }
}

export function decodeRun(item) {
  if (!item || !Number.isInteger(item.chapter) || !Number.isInteger(item.step)
    || !LEVELS[item.chapter]?.steps[item.step]) return null;
  const { chapter, step } = item;
  const isLast = chapter === finalChapter && step === finalStep;
  const screen = item.screen ?? (item.finished === true ? 'finished' : step === 0 ? 'chapter' : 'play');
  if (!screens.has(screen)
    || (['ending', 'finished'].includes(screen) && !isLast)
    || (screen === 'opening' && (chapter !== 0 || step !== 0))
    || (screen === 'chapter' && step !== 0)) return null;
  const gear = typeof item.gear === 'string' && Object.hasOwn(GEAR, item.gear) && GEAR[item.gear].unlock <= chapter ? item.gear : 'sword';
  const run = { chapter, step, screen, line: 0, gear };
  const count = getStory(run)?.lines.length ?? 0;
  if (Number.isInteger(item.line) && item.line >= 0 && item.line < count) run.line = item.line;
  return run;
}

export function decodeSave(raw) {
  let data;
  try { data = JSON.parse(raw ?? '{}'); } catch { data = null; }
  const assist = decodeRun(data?.assist);
  const standard = decodeRun(data?.standard);
  const lastPlayed = data?.lastPlayed;
  return {
    ...(assist && { assist }),
    ...(standard && { standard }),
    ...((lastPlayed === 'assist' && assist || lastPlayed === 'standard' && standard) && { lastPlayed }),
    muted: data?.muted === true,
  };
}

export function mergeSave(raw, mode, expected, next, muted) {
  const data = decodeSave(raw);
  if (mode && JSON.stringify(data[mode] ?? null) !== JSON.stringify(expected ?? null)) return null;
  if (mode) {
    data[mode] = next;
    data.lastPlayed = mode;
  }
  if (typeof muted === 'boolean') data.muted = muted;
  return data;
}

export function resumeMode(saves, lastPlayed) {
  const available = ['assist', 'standard'].filter(mode => saves[mode] && saves[mode].screen !== 'finished');
  if (available.includes(lastPlayed)) return lastPlayed;

  // Older saves lack recency. Prefer the furthest unfinished checkpoint.
  return available.sort((a, b) => saves[b].chapter - saves[a].chapter || saves[b].step - saves[a].step)[0];
}

export function stageStatus(run, chapter, step) {
  if (!LEVELS[chapter]?.steps[step]) return 'locked';
  if (run?.screen === 'ending' || run?.screen === 'finished') return 'cleared';
  const difference = chapter - (run?.chapter ?? 0) || step - (run?.step ?? 0);
  if (difference > 0) return 'locked';
  if (difference < 0 || run?.screen === 'outcome') return 'cleared';
  return 'available';
}

export function finishObjective(run) {
  return run.screen === 'play' ? { ...run, screen: 'outcome', line: 0 } : run;
}

export function advanceStory(run, skip = false) {
  const story = getStory(run);
  if (!story) return run;
  if (!skip && run.line + 1 < story.lines.length) return { ...run, line: run.line + 1 };
  const base = { ...run, line: 0 };
  if (run.screen === 'opening') return { ...base, screen: 'chapter' };
  if (run.screen === 'chapter') return { ...base, screen: 'play' };
  if (run.screen === 'ending') return { ...base, screen: 'finished' };
  if (run.step + 1 < LEVELS[run.chapter].steps.length) return { ...base, step: run.step + 1, screen: 'play' };
  if (run.chapter < finalChapter) return { ...base, chapter: run.chapter + 1, step: 0, screen: 'chapter' };
  return { ...base, screen: 'ending' };
}
