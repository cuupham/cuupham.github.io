const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const game = '/games/do-vui.html';
const kickoff = '#restart';
const question = '#question';
const confirm = '#confirm-answer';
const next = '#next-question';
const choices = [1, 2, 3, 4].map(i => `[data-answer="${i}"]`);
const bestKey = 'tobirift:do-vui:ladder:best';

async function open(page, oldBest) {
  await page.addInitScript(({ bestKey, oldBest }) => {
    Math.random = () => .5;
    if (oldBest !== undefined) localStorage.setItem(bestKey, oldBest);
  }, { bestKey, oldBest });
  await page.goto(game);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('#ladder-list [data-step]')).toHaveCount(15);
}

async function snapshot(page) {
  return page.evaluate(({ kickoff, question, confirm, next, choices }) => {
    const viewport = window.visualViewport;
    const offset = viewport?.offsetTop ?? 0;
    const edge = Math.max(offset, document.fullscreenElement ? 0 : document.querySelector('.site-header').getBoundingClientRect().bottom);
    const metrics = Object.fromEntries([kickoff, question, ...choices, confirm, next].map(id => {
      const el = document.querySelector(id);
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      const hits = [[x,y], [r.left+2,y], [r.right-2,y], [x,r.top+2], [x,r.bottom-2]]
        .map(([px,py]) => el.contains(document.elementFromPoint(px,py)));
      return [id, { ...r.toJSON(), hits }];
    }));
    return { y: scrollY, top: edge, bottom: offset + (viewport?.height ?? innerHeight),
      focus: document.activeElement.id || document.activeElement.dataset.answer,
      prompt: document.querySelector(question).textContent, metrics };
  }, { kickoff, question, confirm, next, choices });
}

async function rawTap(page, target) {
  const point = await page.locator(target).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = (r.left + r.right) / 2;
    const y = (r.top + r.bottom) / 2;
    return { x, y, ok: el.contains(document.elementFromPoint(x, y)) };
  });
  expect(point.ok, target).toBe(true);
  await page.touchscreen.tap(point.x, point.y);
}

async function wheel(page, target) {
  const current = await page.evaluate(() => scrollY);
  await page.mouse.move(3, page.viewportSize().height - 24);
  await page.mouse.wheel(0, target - current);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(target);
}

async function record(page, title, state) {
  const folder = process.env.TOBI_QUIZ_REFIT_EVIDENCE;
  if (!folder) return;
  await fs.mkdir(folder, { recursive:true });
  await fs.writeFile(path.join(folder,`${title}.json`), JSON.stringify(state,null,2));
  await page.screenshot({ path:path.join(folder,`${title}.png`) });
}

function allInView(s) {
  expect(s.focus).toBe('question');
  for (const id of [question, ...choices, confirm]) {
    const r = s.metrics[id];
    expect(r.top, id).toBeGreaterThanOrEqual(s.top - .05);
    expect(r.bottom, id).toBeLessThanOrEqual(s.bottom + .05);
    expect(r.hits, id).toEqual([true,true,true,true,true]);
    // DOMRect subtraction can report a 44px target as 43.99997px; reject a real layout step below 44.
    if (id !== question) expect(r.height, id).toBeGreaterThanOrEqual(44 - 0.0001);
  }
  const [a,b,c,d] = choices.map(id => s.metrics[id]);
  expect(a.top).toBe(b.top);
  expect(c.top).toBe(d.top);
  expect(c.top).toBeGreaterThan(a.top);
  expect(a.x).toBe(c.x);
  expect(b.x).toBe(d.x);
}

async function correctOption(page) {
  // Read the authored fact only; don't replace the bank, the page module, or the browser input.
  return page.evaluate(async () => {
    const { QUESTIONS } = await import('/src/features/quiz-ladder/questions.js');
    const displayed = document.querySelector('#question').textContent;
    const correct = QUESTIONS.find(entry => entry.prompt === displayed).answers[0];
    return Array.from(document.querySelectorAll('[data-answer]'))
      .find(button => button.lastElementChild.textContent === correct).dataset.answer;
  });
}

for (const [width, height, originalScroll] of [[390,844,400],[390,844,450],[320,700,447],[640,360,null]]) {
  test(`Đố vui physically opens the question after wheel ${originalScroll ?? 'near the sticky header'} at ${width}×${height}`, async ({ browser }) => {
    const page = await browser.newPage({ viewport:{width,height}, isMobile:true, hasTouch:true, reducedMotion:'reduce' });
    try {
      await open(page);
      // In short landscape Start moved into the first fold. Reproduce the same
      // partial-CTA entry near the sticky header instead of wheeling past it.
      const initial = originalScroll === null ? await snapshot(page) : null;
      const cta = initial?.metrics[kickoff];
      const scroll = originalScroll ?? Math.round(cta.y + cta.height / 2 - initial.top - 24);
      expect(scroll).toBeGreaterThan(0);
      await wheel(page, scroll);
      const before = await snapshot(page);
      expect(before.metrics[kickoff].hits[0]).toBe(true);
      await record(page, `ready-${width}-${scroll}`, before);
      await rawTap(page, kickoff);
      await expect(page.locator(question)).toBeFocused();
      const playing = await snapshot(page);
      allInView(playing);
      expect(playing.y).toBeLessThan(scroll);
      await record(page, `playing-${width}-${scroll}`, playing);
      expect(await page.locator(confirm).isEnabled()).toBe(false);
      await rawTap(page, choices[Number(await correctOption(page)) - 1]);
      await rawTap(page, confirm);
      await expect(page.locator('#answer-result')).toContainText('Chính xác!');
      await expect(page.locator('#score')).toHaveText('100');
    } finally { await page.close(); }
  });
}

test('Direct Start stays at zero, keyboard focus enters 2×2, and passive wheel is not undone', async ({ page }) => {
  await page.setViewportSize({ width:390,height:844 });
  await open(page);
  for (let i = 0; i < 18 && (await snapshot(page)).focus !== 'restart'; i++) await page.keyboard.press('Tab');
  await expect(page.locator(kickoff)).toBeFocused();
  await page.keyboard.press('Enter');
  const direct = await snapshot(page);
  expect(direct.y).toBe(0);
  allInView(direct);
  await page.keyboard.press('Tab');
  await expect(page.locator(choices[0])).toBeFocused();
  await wheel(page, 126);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const parked = await snapshot(page);
  expect(parked.y).toBe(126);
  expect(parked.focus).toBe('1');
});

test('Native Next from under the sticky header and replay after keeping a score both expose the live board', async ({ browser }) => {
  const page = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce', colorScheme:'dark' });
  try {
    await open(page, 35000);
    await rawTap(page, kickoff);
    await page.keyboard.press(await correctOption(page));
    await page.keyboard.press('Enter');
    await expect(page.locator('#answer-result')).toContainText('Chính xác!');
    const reviewed = await snapshot(page);
    const box = reviewed.metrics[next];
    await wheel(page, Math.round(reviewed.y + box.y + box.height/2 - reviewed.top - 36));
    const afterReviewWheel = await snapshot(page);
    expect(afterReviewWheel.metrics[question].top).toBeLessThan(afterReviewWheel.top);
    await rawTap(page, next);
    await expect(page.locator('#question-count')).toHaveText('2/15');
    const continued = await snapshot(page);
    allInView(continued);
    expect(continued.y).toBeLessThan(afterReviewWheel.y);
    await record(page, 'question-two-raw-next-390', { before:afterReviewWheel, after:continued });

    await rawTap(page, '#walk-away');
    await rawTap(page, '#confirm-walk-away');
    await expect(page.locator('#game-status')).toHaveText('Đã dừng và giữ điểm');
    await expect(page.locator('#score')).toHaveText('100');
    await expect(page.locator('#best')).toHaveText('35.000');
    const finished = await snapshot(page);
    const replayBox = finished.metrics[kickoff];
    await wheel(page, Math.round(finished.y + replayBox.y + replayBox.height/2 - finished.top - 28));
    const beforeReplay = await snapshot(page);
    await rawTap(page, kickoff);
    await expect(page.locator('#question-count')).toHaveText('1/15');
    const afterReplay = await snapshot(page);
    allInView(afterReplay);
    expect(afterReplay.y).toBeLessThan(beforeReplay.y);
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#best')).toHaveText('35.000');
    expect(await page.evaluate(key => localStorage.getItem(key), bestKey)).toBe('35000');
    await record(page, 'raw-replay-390', { before:beforeReplay, after:afterReplay });
  } finally { await page.close(); }
});

for (const height of [360, 390]) {
  test(`Enlarged text at 640×${height} keeps the focused prompt and first answer reachable`, async ({ browser }) => {
    const page = await browser.newPage({ viewport:{width:640,height}, isMobile:true, hasTouch:true, reducedMotion:'reduce' });
    try {
      const devtools = await page.context().newCDPSession(page);
      await devtools.send('Page.setFontSizes', { fontSizes:{standard:32} });
      await open(page);
      // The pre-existing opening dialog can internally scroll at 200%. A native focus
      // first exposes the opening control; the activation itself uses the real keyboard.
      await page.locator(kickoff).focus();
      await expect(page.locator(kickoff)).toBeFocused();
      const before = await snapshot(page);
      await page.keyboard.press('Enter');
      await expect(page.locator(question)).toBeFocused();
      const after = await snapshot(page);
      const available = after.bottom - after.top;
      expect(after.metrics[confirm].bottom - after.metrics[question].top).toBeGreaterThan(available);
      expect(after.metrics[question].top).toBeGreaterThanOrEqual(after.top);
      expect(after.metrics[question].hits[0]).toBe(true);
      const first = after.metrics[choices[0]];
      expect(first.hits, 'the first answer is hit-testable at its center and inner edges').toEqual([true,true,true,true,true]);
      if (height === 390) expect(first.bottom).toBeLessThanOrEqual(after.bottom);
      else expect(first.bottom - after.bottom).toBeLessThan(2); // both edges round to whole CSS pixels
      await record(page, `refit-fallback-640-${height}-font32`, { before, after });
      await page.keyboard.press('Tab');
      await expect(page.locator(choices[0])).toBeFocused();
      await rawTap(page, choices[0]);
      const decision = (await snapshot(page)).metrics[confirm];
      const availableMiddle = (after.top + after.bottom) / 2;
      await wheel(page, Math.round(after.y + (decision.top + decision.bottom) / 2 - availableMiddle));
      await rawTap(page, confirm);
      await expect(page.locator('#answer-result')).not.toBeEmpty();
    } finally { await page.close(); }
  });
}
