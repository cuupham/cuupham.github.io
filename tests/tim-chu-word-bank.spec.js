const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const source = readFileSync(join(__dirname, '../src/features/tim-chu/word-bank.js'));
const bank = import(`data:text/javascript;base64,${source.toString('base64')}`);

test('Tìm chữ word keys preserve Vietnamese accents and Đ while removing whitespace', async () => {
  const { wordKey } = await bank;
  expect(wordKey('  đường\tđê  '.normalize('NFD'))).toBe('ĐƯỜNGĐÊ');
  expect(wordKey('Đu đủ')).toBe('ĐUĐỦ');
  expect(wordKey('Lũy tre')).toBe('LŨYTRE');
});

test('Tìm chữ themes have distinct playable keys and enough words for each difficulty', async () => {
  const { THEMES, wordKey } = await bank;
  expect(THEMES).toHaveLength(5);
  expect(new Set(THEMES.map(({ name }) => name)).size).toBe(THEMES.length);
  const allKeys = [];
  for (const { words } of THEMES) {
    expect(words.length).toBeGreaterThanOrEqual(15);
    const keys = words.map(wordKey);
    for (const word of words) expect(word).toBe(word.normalize('NFC'));
    for (const key of keys) {
      expect(key).toMatch(/^\p{Lu}{3,8}$/u);
      expect(keys.filter(other => other !== key && other.includes(key))).toEqual([]);
    }
    expect(keys.filter(key => key.length <= 6).length).toBeGreaterThanOrEqual(5);
    expect(keys.filter(key => key.length >= 6).length).toBeGreaterThanOrEqual(5);
    allKeys.push(...keys);
  }
  expect(new Set(allKeys).size).toBe(allKeys.length);
});
