const { test, expect } = require('@playwright/test');

const path = '/games/doan-so.html';
const recordKey = 'tobirift:doan-so:best';
const savedRecord = { wins: 4, bestScore: 60, fewestGuesses: 2 };
const field = page => page.getByRole('spinbutton', { name: 'Số bạn đoán' });
const feedback = page => page.locator('#round-result');
const turns = page => page.locator('#guesses-left');
const interval = page => page.locator('#possible-range');
const history = page => page.locator('#guess-history li');
const replay = page => page.locator('#game-overlay').getByRole('button', { name: 'Chơi lại', exact: true });

async function open(page, { random = .5, touch = false } = {}) {
  await page.addInitScript(({ random, recordKey, savedRecord }) => {
    Math.random = () => random;
    localStorage.setItem(recordKey, JSON.stringify(savedRecord));
  }, { random, recordKey, savedRecord });
  await page.goto(path);
  const start = page.getByRole('button', { name: 'Bắt đầu', exact: true });
  await (touch ? start.tap() : start.click());
}

async function guess(page, number, touch = false) {
  await field(page).fill(String(number));
  const submit = page.getByRole('button', { name: 'Đoán', exact: true });
  await (touch ? submit.tap() : field(page).press('Enter'));
}

function stored(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), recordKey);
}

test('Đoán số keyboard ignores repeats and both sides of the live interval', async ({ page }) => {
  await open(page); // The secret is 51.
  await guess(page, 20);
  await expect(turns(page)).toHaveText('6');
  await expect(interval(page)).toHaveText('21–100');
  const meter = page.locator('#range-fill');
  const originalMeter = await meter.getAttribute('style');

  for (const [number, message] of [[20, /Đã đoán 20/], [19, /Số 19 đã bị loại/]]) {
    await guess(page, number);
    await expect(turns(page)).toHaveText('6');
    await expect(interval(page)).toHaveText('21–100');
    await expect(meter).toHaveAttribute('style', originalMeter);
    await expect(history(page)).toHaveText(['20 · Cao hơn']);
    await expect(feedback(page)).toHaveAttribute('role', 'status');
    await expect(feedback(page)).toHaveText(message);
    await expect(feedback(page)).toContainText('21–100. Không mất lượt.');
    await expect(field(page)).toHaveValue(String(number));
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(field(page)).toHaveAttribute('aria-errormessage', 'round-result');
    expect(await stored(page)).toEqual(savedRecord);
  }
  await field(page).fill('100');
  await expect(field(page)).not.toHaveAttribute('aria-invalid');
  await field(page).press('Enter'); // Inclusive upper bound.
  await expect(turns(page)).toHaveText('5');
  await expect(interval(page)).toHaveText('21–99');
  await expect(feedback(page)).toHaveText(/thấp hơn 100.*21–99/i);

  await guess(page, 21); // Inclusive lower bound.
  await expect(turns(page)).toHaveText('4');
  await expect(interval(page)).toHaveText('22–99');
  await guess(page, 100);
  await expect(feedback(page)).toHaveText(/Đã đoán 100.*22–99/);
  await expect(turns(page)).toHaveText('4');
  await expect(history(page)).toHaveText(['20 · Cao hơn', '100 · Thấp hơn', '21 · Cao hơn']);
});

test('Đoán số keeps absolute validation and equivalent native integer values', async ({ page }) => {
  await open(page);
  await expect(feedback(page)).toHaveText('Hãy đoán một số từ 1 đến 100.');
  await expect(field(page)).not.toHaveAttribute('aria-invalid');
  for (const invalid of ['', '0', '101', '1.5']) {
    await guess(page, invalid);
    await expect(feedback(page)).toHaveText('Hãy nhập một số nguyên từ 1 đến 100.');
    await expect(turns(page)).toHaveText('7');
    await expect(interval(page)).toHaveText('1–100');
    await expect(history(page)).toHaveCount(0);
    await expect(field(page)).toHaveAttribute('aria-invalid', 'true');
  }
  await field(page).press('Control+a');
  await field(page).press('e'); // A numeric field with incomplete exponent input has no integer value.
  await field(page).press('Enter');
  await expect(feedback(page)).toHaveText('Hãy nhập một số nguyên từ 1 đến 100.');
  await expect(turns(page)).toHaveText('7');
  await expect(history(page)).toHaveCount(0);

  await guess(page, '2e1');
  await expect(turns(page)).toHaveText('6');
  await expect(history(page)).toHaveText(['20 · Cao hơn']);
  await guess(page, '20.0');
  await expect(feedback(page)).toHaveText(/Đã đoán 20/);
  await expect(turns(page)).toHaveText('6');
  await expect(history(page)).toHaveText(['20 · Cao hơn']);
});

test('Đoán số loses after exactly seven valid turns and replay keeps the legacy record', async ({ page }) => {
  await open(page);
  for (const number of [20, 100, 30, 90, 40, 80]) await guess(page, number);
  await expect(interval(page)).toHaveText('41–79');
  await expect(turns(page)).toHaveText('1');
  await guess(page, 80);
  await guess(page, 40);
  await guess(page, 39);
  await guess(page, 81);
  await expect(turns(page)).toHaveText('1');
  await expect(history(page)).toHaveCount(6);
  await expect(page.locator('#game-overlay')).toBeHidden();
  await guess(page, 50);
  await expect(page.locator('#game-status')).toHaveText('Bạn thua!');
  await expect(page.locator('#game-summary')).toHaveText('Bạn đã hết 7 lượt. Số bí mật là 51.');
  await expect(turns(page)).toHaveText('0');
  await expect(interval(page)).toHaveText('51–79');
  await expect(history(page)).toHaveCount(7);
  await expect(history(page).last()).toHaveText('50 · Cao hơn');
  expect(await stored(page)).toEqual(savedRecord);

  await replay(page).click();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('');
  await expect(field(page)).not.toHaveAttribute('aria-invalid');
  await expect(turns(page)).toHaveText('7');
  await expect(history(page)).toHaveCount(0);
  await expect(interval(page)).toHaveText('1–100');
  await expect(page.locator('#best-score')).toHaveText('60 điểm · 2 lượt');
  await guess(page, 50); // The old secret is skipped, so the same RNG now selects 50.
  await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
  await expect(page.locator('#score')).toHaveText('70');
  expect(await stored(page)).toEqual({ wins: 5, bestScore: 70, fewestGuesses: 1 });
});

for (const [random, secret] of [[0, 1], [.9999, 100]]) {
  test(`Đoán số accepts the absolute endpoint ${secret}`, async ({ page }) => {
    await open(page, { random });
    await guess(page, secret);
    await expect(page.locator('#game-status')).toHaveText('Bạn thắng!');
    await expect(interval(page)).toHaveText(String(secret));
    await expect(page.locator('#score')).toHaveText('70');
  });
}

test.describe('Đoán số on touch', () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });

  test('touch submission offers a visible correction and accepts the final single number', async ({ page }) => {
    await open(page, { touch: true });
    await guess(page, 50, true);
    await guess(page, 52, true);
    await expect(interval(page)).toHaveText('51');
    await expect(feedback(page)).toContainText('Chỉ còn số 51.');
    const submit = page.getByRole('button', { name: 'Đoán', exact: true });
    const formTop = (await submit.boundingBox()).y;
    await guess(page, 49, true);
    await expect(feedback(page)).toHaveText('Số 49 đã bị loại. Chỉ còn số 51. Không mất lượt.');
    await expect(feedback(page)).toBeInViewport({ ratio: 1 });
    await expect(submit).toBeInViewport({ ratio: 1 });
    expect(Math.abs((await submit.boundingBox()).y - formTop)).toBeLessThanOrEqual(16);
    await expect(field(page)).toBeFocused();
    await expect(turns(page)).toHaveText('5');
    await expect(history(page)).toHaveText(['50 · Cao hơn', '52 · Thấp hơn']);
    await guess(page, 51, true);
    await expect(page.locator('#game-summary')).toHaveText('Bạn đoán đúng số 51 sau 3 lượt và ghi được 50 điểm.');
    expect(await stored(page)).toEqual({ wins: 5, bestScore: 60, fewestGuesses: 2 });
  });
});
