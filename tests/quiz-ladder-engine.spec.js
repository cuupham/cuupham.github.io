const { test, expect } = require('@playwright/test');

let rules;
test.beforeAll(async () => {
  rules = await import('../src/features/quiz-ladder/engine.js');
});

const tiers = ['easy', 'medium', 'hard'];

function makeBank() {
  return tiers.flatMap(tier => Array.from({ length: 8 }, (_, i) => ({
    id: `${tier}-${i}`,
    tier,
    category: `Chủ đề ${i % 6}`,
    prompt: `Câu hỏi ${tier} số ${i}?`,
    answers: [`Đúng ${tier}-${i}`, 'Nhiễu 1', 'Nhiễu 2', 'Nhiễu 3'],
    hint: `Gợi ý ${i}`,
    explanation: `Giải thích ${i}`,
  })));
}

function seed(initial) {
  let state = initial >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function begin(random = seed(23)) {
  const run = rules.createRun(makeBank(), { random });
  expect(rules.startRun(run)).toBe(true);
  return run;
}

function right(run) {
  expect(rules.selectAnswer(run, run.current.correctIndex)).toBe(true);
  expect(rules.confirmAnswer(run)).toBe(true);
  expect(run.feedback.correct).toBe(true);
  expect(rules.nextQuestion(run)).toBe(true);
}

function wrong(run) {
  const wrongIndex = (run.current.correctIndex + 1) % run.current.options.length;
  expect(rules.selectAnswer(run, wrongIndex)).toBe(true);
  expect(rules.confirmAnswer(run)).toBe(true);
}

test('a run draws 15 unique, tiered, topic-varied questions and shuffles the answers without editing the bank', () => {
  const bank = makeBank();
  const original = JSON.stringify(bank);
  const first = rules.createRun(bank, { random: seed(10) });
  const same = rules.createRun(bank, { random: seed(10) });
  const second = rules.createRun(bank, { random: seed(11) });

  expect(first.stage).toBe('ready');
  expect(first.current).toBeNull();
  expect(first.deck).toHaveLength(15);
  expect(new Set(first.deck.map(question => question.id)).size).toBe(15);
  expect(first.deck).toEqual(same.deck);
  expect(first.deck.map(question => question.id)).not.toEqual(second.deck.map(question => question.id));
  expect(first.deck.some(question => question.correctIndex !== 0)).toBe(true);
  expect(first.deck.map(question => question.difficulty)).toEqual(tiers.flatMap(tier => Array(5).fill(tier)));
  for (let i = 0; i < tiers.length; i++) {
    expect(new Set(first.deck.slice(i * 5, i * 5 + 5).map(question => question.category)).size).toBe(5);
  }
  for (const question of first.deck) {
    expect(question.options[question.correctIndex]).toBe(bank.find(entry => entry.id === question.id).answers[0]);
  }
  expect(JSON.stringify(bank)).toBe(original);
});

test('the bank rejects malformed options, duplicate ids/prompts and missing tiers', () => {
  const missing = makeBank().filter(question => question.tier !== 'hard');
  expect(() => rules.createRun(missing)).toThrow(/mức hard/);

  const duplicate = makeBank();
  duplicate[1].id = `  ${duplicate[0].id.toUpperCase()}  `;
  expect(() => rules.createRun(duplicate)).toThrow(/bị trùng/);

  const repeatedPrompt = makeBank();
  repeatedPrompt[1].prompt = repeatedPrompt[0].prompt;
  expect(() => rules.createRun(repeatedPrompt)).toThrow(/bị trùng/);

  const answers = makeBank();
  answers[0].answers[2] = ` ${answers[0].answers[1].toUpperCase()} `;
  expect(() => rules.createRun(answers)).toThrow(/bốn lựa chọn/);

  const missingOption = makeBank();
  delete missingOption[0].answers[1];
  expect(() => rules.createRun(missingOption)).toThrow(/bốn lựa chọn/);
});

test('selection is reversible until explicit confirmation, and confirmed feedback is stable', () => {
  const state = rules.createRun(makeBank(), { random: seed(23) });
  expect(rules.selectAnswer(state, 0)).toBe(false);
  expect(rules.useAid(state, 'hint')).toBe(false);
  expect(rules.walkAway(state)).toBe(false);
  expect(rules.startRun(state)).toBe(true);
  expect(rules.startRun(state)).toBe(false);
  expect(rules.confirmAnswer(state)).toBe(false);
  expect(rules.selectAnswer(state, 4)).toBe(false);
  expect(rules.selectAnswer(state, '0')).toBe(false);

  const correctIndex = state.current.correctIndex;
  expect(rules.selectAnswer(state, (correctIndex + 1) % 4)).toBe(true);
  expect(state.earnedPoints).toBe(0);
  expect(rules.selectAnswer(state, correctIndex)).toBe(true);
  expect(rules.confirmAnswer(state)).toBe(true);
  expect(state.stage).toBe('feedback');
  expect(state.feedback).toEqual({
    correct: true, selectedIndex: correctIndex, correctIndex, explanation: state.current.explanation,
  });
  expect(state.earnedPoints).toBe(rules.LADDER[0].points);
  expect(rules.confirmAnswer(state)).toBe(false);
  expect(rules.selectAnswer(state, 0)).toBe(false);
  expect(rules.walkAway(state)).toBe(false);
  expect(rules.useAid(state, 'fifty')).toBe(false);
  expect(rules.nextQuestion(state)).toBe(true);
  expect(state.stage).toBe('question');
  expect(state.index).toBe(1);
  expect(state.selectedIndex).toBeNull();
  expect(state.feedback).toBeNull();
  expect(rules.nextQuestion(state)).toBe(false);
});

for (const correctBeforeMiss of [0, 4, 5, 9, 10, 14]) {
  test(`missing question ${correctBeforeMiss + 1} pays only the last secured milestone`, () => {
    const state = begin();
    for (let i = 0; i < correctBeforeMiss; i++) right(state);
    const expected = correctBeforeMiss >= 10 ? rules.LADDER[9].points
      : correctBeforeMiss >= 5 ? rules.LADDER[4].points : 0;

    wrong(state);
    expect(state.stage).toBe('feedback');
    expect(state.feedback.correct).toBe(false);
    expect(state.feedback.explanation).toBe(state.current.explanation);
    expect(state.finalPoints).toBe(expected);
    expect(state.answeredCorrectly).toBe(correctBeforeMiss);
    expect(state.result).toBe('wrong');
    expect(rules.nextQuestion(state)).toBe(true);
    expect(state.stage).toBe('finished');
    expect(rules.confirmAnswer(state)).toBe(false);
    expect(rules.nextQuestion(state)).toBe(false);
  });
}

test('stopping pays the earned rung without scoring the pending answer', () => {
  const state = begin();
  for (let i = 0; i < 7; i++) right(state);
  expect(state.earnedPoints).toBeGreaterThan(state.safePoints);
  expect(rules.selectAnswer(state, state.current.correctIndex)).toBe(true);
  expect(rules.walkAway(state)).toBe(true);
  expect(state.stage).toBe('finished');
  expect(state.finalPoints).toBe(rules.LADDER[6].points);
  expect(state.result).toBe('walk-away');
  expect(state.answeredCorrectly).toBe(7);
  expect(rules.confirmAnswer(state)).toBe(false);
  expect(rules.useAid(state, 'hint')).toBe(false);
});

test('winning all 15 retains the final explanation and awards the top rung', () => {
  const state = begin();
  for (let i = 0; i < 14; i++) right(state);
  expect(state.safePoints).toBe(rules.LADDER[9].points);
  expect(rules.selectAnswer(state, state.current.correctIndex)).toBe(true);
  expect(rules.confirmAnswer(state)).toBe(true);
  expect(state.stage).toBe('feedback');
  expect(state.result).toBe('won');
  expect(state.feedback.correct).toBe(true);
  expect(state.finalPoints).toBe(rules.LADDER[14].points);
  expect(state.answeredCorrectly).toBe(15);
  expect(rules.nextQuestion(state)).toBe(true);
  expect(state.stage).toBe('finished');
  expect(state.index).toBe(14);
  expect(rules.LADDER.filter(rung => rung.safe).map(rung => rung.step)).toEqual([5, 10]);
});

test('aids are independent, one-use, never eliminate the answer, and reset displayed hints per question', () => {
  const state = begin(() => 0);
  const wrongChoices = [0, 1, 2, 3].filter(index => index !== state.current.correctIndex);
  const removedSelection = wrongChoices[1];
  expect(rules.selectAnswer(state, removedSelection)).toBe(true);
  expect(rules.useAid(state, 'fifty')).toBe(true);
  expect(state.hiddenIndices).toEqual(wrongChoices.slice(1));
  expect(state.selectedIndex).toBeNull();
  expect(rules.selectAnswer(state, removedSelection)).toBe(false);
  expect(rules.confirmAnswer(state)).toBe(false);

  expect(rules.useAid(state, 'poll')).toBe(true);
  expect(rules.useAid(state, 'hint')).toBe(true);
  expect(state.visibleHint).toBe(state.current.hint);
  expect(state.poll.reduce((total, value) => total + value, 0)).toBe(100);
  for (const hidden of state.hiddenIndices) expect(state.poll[hidden]).toBe(0);
  expect(state.poll[state.current.correctIndex]).toBeGreaterThan(0);
  for (const id of rules.AID_IDS) expect(rules.useAid(state, id)).toBe(false);
  expect(rules.useAid(state, 'not-an-aid')).toBe(false);

  right(state);
  expect(state.visibleHint).toBeNull();
  expect(state.poll).toBeNull();
  expect(state.hiddenIndices).toEqual([]);
  for (const id of rules.AID_IDS) expect(rules.useAid(state, id)).toBe(false);
});

test('the poll can be mistaken, and an existing poll is renormalized rather than rerolled after 50:50', () => {
  let randomCalls = 0;
  const state = begin(() => {
    randomCalls++;
    return .99;
  });
  for (let i = 0; i < 10; i++) right(state);
  expect(state.current.difficulty).toBe('hard');
  expect(rules.useAid(state, 'poll')).toBe(true);
  const before = [...state.poll];
  expect(Math.max(...before)).toBeGreaterThan(before[state.current.correctIndex]);
  const countAfterPoll = randomCalls;
  expect(rules.useAid(state, 'fifty')).toBe(true);
  // Two random choices for shuffling the three wrong answers, none for the existing poll.
  expect(randomCalls - countAfterPoll).toBe(2);
  expect(state.poll.reduce((total, value) => total + value, 0)).toBe(100);
  const eligible = [0, 1, 2, 3].filter(index => !state.hiddenIndices.includes(index));
  const votes = eligible.reduce((total, index) => total + before[index], 0);
  for (const index of eligible) {
    expect(Math.abs(state.poll[index] - (before[index] * 100 / votes))).toBeLessThan(1);
  }
  for (const index of state.hiddenIndices) expect(state.poll[index]).toBe(0);
});
