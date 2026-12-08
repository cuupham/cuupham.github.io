const { test, expect } = require('@playwright/test');
const importSource = require('./import-source');

const TIERS = ['easy', 'medium', 'hard'];
const normalized = text => text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('vi');

test('Đố vui bank has replayable and varied tiers with original Vietnamese clues', async () => {
  const { QUESTIONS } = await importSource('../src/features/quiz-ladder/questions.js');
  expect(QUESTIONS.length).toBeGreaterThanOrEqual(54);
  expect(new Set(QUESTIONS.map(q => q.id)).size).toBe(QUESTIONS.length);
  expect(new Set(QUESTIONS.map(q => normalized(q.prompt))).size).toBe(QUESTIONS.length);
  for (const tier of TIERS) {
    const questions = QUESTIONS.filter(q => q.tier === tier);
    expect(questions.length, tier).toBeGreaterThanOrEqual(18);
    expect(new Set(questions.map(q => q.category)).size, tier).toBeGreaterThanOrEqual(5);
  }
  for (const q of QUESTIONS) {
    expect(q.id, q.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)+$/);
    expect(TIERS, q.id).toContain(q.tier);
    expect(q.category.trim(), q.id).not.toBe('');
    expect(q.prompt.length, q.id).toBeLessThanOrEqual(180);
    expect(q.prompt, q.id).toMatch(/[?]$/);
    expect(q.answers, q.id).toHaveLength(4);
    expect(new Set(q.answers.map(normalized)).size, q.id).toBe(4);
    for (const answer of q.answers) {
      expect(normalized(answer), q.id).not.toBe('');
      expect(answer.length, q.id).toBeLessThanOrEqual(85);
    }
    expect(q.hint.length, q.id).toBeGreaterThanOrEqual(12);
    expect(q.hint.length, q.id).toBeLessThanOrEqual(175);
    expect(q.explanation.length, q.id).toBeGreaterThanOrEqual(25);
    expect(q.explanation.length, q.id).toBeLessThanOrEqual(220);
    expect(normalized(q.hint), q.id).not.toBe(normalized(q.answers[0]));
    if (q.source) {
      const source = new URL(q.source);
      expect(source.protocol, q.id).toBe('https:');
      expect(source.username + source.password, q.id).toBe('');
    }
  }
});

test('computable answers have the intended correct option in their authored slot', async () => {
  const { QUESTIONS } = await importSource('../src/features/quiz-ladder/questions.js');
  const bank = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));
  const c2 = n => n * (n - 1) / 2;
  expect(bank['e-time-quarter'].answers[0]).toBe(`${60 / 4} phút`);
  expect(bank['m-watering'].answers[0]).toBe(`${6 * (120 / 40)} lít`);
  expect(bank['m-sale'].answers[0]).toBe(`${(80000 * 0.75).toLocaleString('vi-VN')} đồng`);
  expect(bank['m-square-area'].answers[0]).toBe(`${2 ** 2} lần`);
  expect(bank['h-two-red'].answers[0]).toBe(`${c2(3)}/${c2(5)}`);
  expect(bank['h-handshakes'].answers[0]).toBe(`${c2(6)} cái`);
  expect(bank['h-weighted-speed'].answers[0]).toBe(`${60 / (30 / 30 + 30 / 60)} km/h`);
  expect(bank['h-back-to-price'].answers[0]).toBe(`${(100 - 80) / 80 * 100}%`);
  expect(bank['h-binary'].answers[0]).toBe(String(Number.parseInt('101101', 2)));
});
