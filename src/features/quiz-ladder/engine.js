import { shuffle } from '../shared/shuffle.js';

const TIERS = Object.freeze(['easy', 'medium', 'hard']);
const TIER_SIZE = 5;
const POINTS = [100, 200, 300, 500, 750, 1000, 1500, 2200, 3200, 5000, 7500, 11000, 16000, 23000, 35000];
const SAFE_STEPS = new Set([5, 10]);

export const LADDER = Object.freeze(POINTS.map((points, index) => Object.freeze({
  step: index + 1,
  points,
  safe: SAFE_STEPS.has(index + 1),
  level: TIERS[Math.floor(index / TIER_SIZE)],
})));

export const AID_IDS = Object.freeze(['fifty', 'poll', 'hint']);

const OPTION_INDICES = Object.freeze([0, 1, 2, 3]);
const tidy = value => typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g, ' ') : '';
const key = value => tidy(value).toLocaleLowerCase('vi-VN');

function prepareBank(bank) {
  if (!Array.isArray(bank)) throw new TypeError('Cần một ngân hàng câu hỏi.');
  const groups = new Map(TIERS.map(tier => [tier, []]));
  const ids = new Set();
  const prompts = new Set();
  for (const row of bank) {
    const { tier, answers } = row ?? {};
    const id = tidy(row?.id);
    const prompt = tidy(row?.prompt);
    const category = tidy(row?.category);
    const explanation = tidy(row?.explanation);
    const hint = tidy(row?.hint);
    if (!id || !prompt || !category || !explanation || !hint || !groups.has(tier)
      || !Array.isArray(answers) || answers.length !== OPTION_INDICES.length) {
      throw new TypeError(`Câu hỏi không hợp lệ: ${id || '(thiếu mã)'}.`);
    }
    const choices = Array.from(answers, tidy);
    if (!choices.every(Boolean) || new Set(choices.map(key)).size !== OPTION_INDICES.length) {
      throw new TypeError(`Cần bốn lựa chọn khác nhau: ${id}.`);
    }
    if (ids.has(key(id)) || prompts.has(key(prompt))) {
      throw new TypeError(`Câu hỏi bị trùng: ${id}.`);
    }
    ids.add(key(id));
    prompts.add(key(prompt));
    groups.get(tier).push({ id, prompt, category, difficulty: tier, choices, explanation, hint });
  }
  for (const tier of TIERS) {
    if (groups.get(tier).length < TIER_SIZE) throw new RangeError(`Cần ít nhất ${TIER_SIZE} câu ở mức ${tier}.`);
  }
  return groups;
}

function preferDifferentCategories(questions, picked = []) {
  const used = new Set(picked.map(question => key(question.category)));
  const distinct = [];
  const rest = [];
  for (const question of questions) {
    const category = key(question.category);
    if (used.has(category)) rest.push(question);
    else distinct.push(question);
    used.add(category);
  }
  return [...distinct, ...rest];
}

function chooseTier(mixed, history) {
  // Keep the original distribution and ordering before any question has been opened.
  if (!history?.lastShown.size) return preferDifferentCategories(mixed).slice(0, TIER_SIZE);

  const unseen = [];
  const older = [];
  const previous = [];
  const { lastShown, latestRun } = history;
  for (const question of mixed) {
    const shown = lastShown.get(question.id);
    if (!shown) unseen.push(question);
    else if (shown.run === latestRun) previous.push(question);
    else older.push(question);
  }
  const oldestFirst = (a, b) => lastShown.get(a.id).order - lastShown.get(b.id).order;
  older.sort(oldestFirst);
  previous.sort(oldestFirst);

  const picked = [];
  for (const group of [unseen, older, previous]) {
    const room = TIER_SIZE - picked.length;
    if (group.length <= room) picked.push(...group);
    else {
      // Earlier groups are mandatory. In the last group, prefer new subjects
      // and show the chosen questions in freshness order. Sparse banks still fill the tier.
      const chosen = new Set(preferDifferentCategories(group, picked).slice(0, room));
      picked.push(...group.filter(question => chosen.has(question)));
    }
    if (picked.length === TIER_SIZE) break;
  }
  return picked;
}

function assembleDeck(bank, random, history) {
  const groups = prepareBank(bank);
  const deck = TIERS.flatMap(tier => chooseTier(shuffle(groups.get(tier), random), history));

  return Object.freeze(deck.map(({ choices, ...question }) => {
    const order = shuffle([...OPTION_INDICES], random);
    return Object.freeze({
      ...question,
      options: Object.freeze(order.map(index => choices[index])),
      // Bank order is an authoring convention, not the displayed answer order.
      correctIndex: order.indexOf(0),
    });
  }));
}

// One caller-owned history per open page. Creating a deck leaves this untouched.
export function createQuestionHistory() {
  return { lastShown: new Map(), latestRun: 0, sequence: 0 };
}

// No DOM, timer or storage: callers supply the bank and own presentation and persistence.
export function createRun(bank, { random = Math.random, history } = {}) {
  if (typeof random !== 'function') throw new TypeError('Nguồn ngẫu nhiên phải là hàm.');
  return {
    random, history, runNumber: null, deck: assembleDeck(bank, random, history),
    stage: 'ready', index: 0, current: null,
    selectedIndex: null, hiddenIndices: [], poll: null, visibleHint: null,
    usedAids: { fifty: false, poll: false, hint: false },
    earnedPoints: 0, safePoints: 0, finalPoints: null, result: null,
    feedback: null, answeredCorrectly: 0,
  };
}

function openQuestion(state) {
  state.stage = 'question';
  state.current = state.deck[state.index];
  const { history, runNumber } = state;
  if (history) {
    history.lastShown.set(state.current.id, { run: runNumber, order: ++history.sequence });
  }
  state.selectedIndex = null;
  state.hiddenIndices = [];
  state.poll = null;
  state.visibleHint = null;
  state.feedback = null;
}

export function startRun(state) {
  if (state.stage !== 'ready') return false;
  if (state.history) state.runNumber = ++state.history.latestRun;
  openQuestion(state);
  return true;
}

export function selectAnswer(state, index) {
  if (state.stage !== 'question' || !OPTION_INDICES.includes(index) || state.hiddenIndices.includes(index)) return false;
  state.selectedIndex = index;
  return true;
}

export function confirmAnswer(state) {
  if (state.stage !== 'question' || state.selectedIndex === null || state.hiddenIndices.includes(state.selectedIndex)) {
    return false;
  }
  const { correctIndex, explanation } = state.current;
  const correct = state.selectedIndex === correctIndex;
  state.feedback = Object.freeze({ correct, selectedIndex: state.selectedIndex, correctIndex, explanation });
  state.stage = 'feedback';
  if (!correct) {
    state.result = 'wrong';
    state.finalPoints = state.safePoints;
    return true;
  }

  state.answeredCorrectly++;
  const rung = LADDER[state.index];
  state.earnedPoints = rung.points;
  if (rung.safe) state.safePoints = rung.points;
  if (state.index === LADDER.length - 1) {
    state.result = 'won';
    state.finalPoints = rung.points;
  }
  return true;
}

export function nextQuestion(state) {
  if (state.stage !== 'feedback') return false;
  if (state.result) state.stage = 'finished';
  else {
    state.index++;
    openQuestion(state);
  }
  return true;
}

export function walkAway(state) {
  if (state.stage !== 'question') return false;
  state.result = 'walk-away';
  state.finalPoints = state.earnedPoints;
  state.stage = 'finished';
  return true;
}

const weightsByDifficulty = {
  easy: { favoritism: 4, support: .94 },
  medium: { favoritism: 2.5, support: .78 },
  hard: { favoritism: 1.7, support: .62 },
};

// Percentages are whole numbers with a deterministic largest-remainder split.
function percentages(weights, eligible) {
  const sum = eligible.reduce((total, index) => total + weights[index], 0);
  if (!sum) return percentages(OPTION_INDICES.map(() => 1), eligible);
  const result = [0, 0, 0, 0];
  const shares = eligible.map(index => {
    const exact = weights[index] * 100 / sum;
    result[index] = Math.floor(exact);
    return { index, fraction: exact - result[index] };
  }).sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  const remaining = 100 - result.reduce((total, value) => total + value, 0);
  for (const { index } of shares.slice(0, remaining)) result[index]++;
  return result;
}

function simulatedPoll(state) {
  const eligible = OPTION_INDICES.filter(index => !state.hiddenIndices.includes(index));
  const { correctIndex, difficulty } = state.current;
  const { favoritism, support } = weightsByDifficulty[difficulty];
  const distractors = eligible.filter(index => index !== correctIndex);
  const favorite = state.random() < support
    ? correctIndex
    : distractors[Math.floor(state.random() * distractors.length)];
  const weights = OPTION_INDICES.map(index => (index === favorite ? favoritism : 1) * (.75 + state.random() * .5));
  return percentages(weights, eligible);
}

export function useAid(state, id) {
  if (state.stage !== 'question' || !AID_IDS.includes(id) || state.usedAids[id]) return false;
  if (id === 'fifty') {
    const distractors = OPTION_INDICES.filter(index => index !== state.current.correctIndex);
    state.hiddenIndices = shuffle(distractors, state.random).slice(0, 2).sort((a, b) => a - b);
    if (state.hiddenIndices.includes(state.selectedIndex)) state.selectedIndex = null;
    // If the poll was already requested, keep its evidence and re-normalize, never reroll votes.
    if (state.poll) {
      state.poll = percentages(state.poll, OPTION_INDICES.filter(index => !state.hiddenIndices.includes(index)));
    }
  } else if (id === 'poll') state.poll = simulatedPoll(state);
  else state.visibleHint = state.current.hint;

  state.usedAids[id] = true;
  return true;
}
