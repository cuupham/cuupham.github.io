const { test, expect } = require('@playwright/test');
const importSource = require('./import-source');

const tiers = ['easy', 'medium', 'hard'];
const pageURL = '/games/do-vui.html';
const bestKey = 'tobirift:do-vui:ladder:best';
const lastPlayedKey = 'tobirift-do-vui-last-played';
const sameRandom = () => .99999;
let rules;
let bank;

test.beforeAll(async () => {
  rules = await import('../src/features/quiz-ladder/engine.js');
  ({ QUESTIONS: bank } = await importSource('../src/features/quiz-ladder/questions.js'));
});

function tinyBank(count, category = i => i) {
  return tiers.flatMap(tier => Array.from({ length: count }, (_, i) => ({
    id: `${tier}-${i}`, tier, category: `Chủ đề ${category(i)}`, prompt: `Câu ${i} mức ${tier}?`,
    answers: [`Đúng ${i}`, 'Nhiễu 1', 'Nhiễu 2', 'Nhiễu 3'], hint: 'Gợi ý', explanation: 'Giải thích',
  })));
}

const perTier = (run, tier) => run.deck.filter(q => q.difficulty === tier);
const ids = questions => questions.map(q => q.id);

function complete(run) {
  expect(rules.startRun(run)).toBe(true);
  const shown = [];
  do {
    shown.push(run.current.id);
    expect(rules.selectAnswer(run, run.current.correctIndex)).toBe(true);
    expect(rules.confirmAnswer(run)).toBe(true);
    expect(rules.nextQuestion(run)).toBe(true);
  } while (run.stage !== 'finished');
  expect(run.finalPoints).toBe(35000);
  expect(run.answeredCorrectly).toBe(15);
  expect(shown).toHaveLength(15);
  return shown;
}

test('preparing an unused deck changes no history or first-run RNG, while each opened question counts', () => {
  const history = rules.createQuestionHistory();
  let randomCalls = 0;
  const observedRandom = () => { randomCalls++; return sameRandom(); };
  const original = rules.createRun(bank, { random: observedRandom });
  const originalCalls = randomCalls;
  randomCalls = 0;
  const unused = rules.createRun(bank, { random: observedRandom, history });
  expect(unused.deck).toEqual(original.deck);
  expect(randomCalls).toBe(originalCalls);
  expect(unused.current).toBeNull();
  expect(history.lastShown.size).toBe(0);
  expect(history.latestRun).toBe(0);

  const early = rules.createRun(bank, { random: sameRandom, history });
  expect(rules.startRun(early)).toBe(true);
  const opener = early.current.id;
  expect(rules.startRun(early)).toBe(false);
  expect(history.lastShown.size).toBe(1);
  expect(rules.walkAway(early)).toBe(true); // The opener counted even without an answer.
  expect([...history.lastShown.keys()]).toEqual([opener]);

  const replay = rules.createRun(bank, { random: sameRandom, history });
  expect(ids(replay.deck)).not.toContain(opener);
  expect(ids(replay.deck).some(id => ids(unused.deck).includes(id))).toBe(true);
  expect(history.lastShown.size).toBe(1);
  expect(rules.startRun(replay)).toBe(true);
  const wrong = replay.current.id;
  expect(rules.selectAnswer(replay, (replay.current.correctIndex + 1) % 4)).toBe(true);
  expect(rules.confirmAnswer(replay)).toBe(true);
  expect(rules.nextQuestion(replay)).toBe(true);
  expect(replay.stage).toBe('finished');
  expect(replay.finalPoints).toBe(0);
  expect([...history.lastShown.keys()]).toEqual([opener, wrong]);
  expect(history.sequence).toBe(2);

  const later = rules.createRun(bank, { random: sameRandom, history });
  expect(ids(later.deck)).not.toContain(opener);
  expect(ids(later.deck)).not.toContain(wrong);
  expect(rules.startRun(later)).toBe(true);
  const first = later.current.id;
  expect(rules.selectAnswer(later, later.current.correctIndex)).toBe(true);
  expect(rules.confirmAnswer(later)).toBe(true);
  expect(history.lastShown.size).toBe(3); // Feedback didn't open the next question.
  expect(rules.nextQuestion(later)).toBe(true);
  const second = later.current.id;
  expect(rules.walkAway(later)).toBe(true);
  expect(later.finalPoints).toBe(100);
  expect([...history.lastShown.keys()]).toEqual([opener, wrong, first, second]);
});

test('complete consecutive runs on the authored bank keep 15 unique tiered IDs, favor unseen and avoid the last run', () => {
  const history = rules.createQuestionHistory();
  let previous = [];
  for (let step = 0; step < 8; step++) {
    const seen = new Set(history.lastShown.keys());
    const run = rules.createRun(bank, { random: sameRandom, history });
    const drawn = ids(run.deck);
    expect(new Set(drawn).size).toBe(15);
    expect(drawn.filter(id => previous.includes(id))).toEqual([]);
    for (const tier of tiers) {
      const candidates = bank.filter(q => q.tier === tier && !seen.has(q.id));
      const questions = perTier(run, tier);
      expect(questions).toHaveLength(5);
      expect(questions.filter(q => !seen.has(q.id))).toHaveLength(Math.min(candidates.length, 5));
      if (new Set(candidates.map(q => q.category)).size >= 5) {
        expect(new Set(questions.map(q => q.category)).size).toBe(5);
      }
    }
    previous = complete(run);
  }
  expect(history.sequence).toBe(120);
  expect(history.lastShown.size).toBe(60);
});

test('six-question tiers use one unshown/older question before the oldest unavoidable repeats', () => {
  const history = rules.createQuestionHistory();
  const small = tinyBank(6);
  const first = rules.createRun(small, { random: sameRandom, history });
  expect(ids(perTier(first, 'easy'))).toEqual(['easy-0','easy-1','easy-2','easy-3','easy-4']);
  complete(first);
  const second = rules.createRun(small, { random: sameRandom, history });
  for (const tier of tiers) {
    expect(ids(perTier(second, tier))).toEqual([5,0,1,2,3].map(i => `${tier}-${i}`));
  }
  complete(second);
  const third = rules.createRun(small, { random: sameRandom, history });
  for (const tier of tiers) expect(ids(perTier(third, tier))).toEqual([4,5,0,1,2].map(i => `${tier}-${i}`));
});

test('barely sufficient banks can replay all questions with fresh answer orders and scarce categories', () => {
  const history = rules.createQuestionHistory();
  const small = tinyBank(5, i => i % 2);
  const first = rules.createRun(small, { random: sameRandom, history });
  complete(first);
  const again = rules.createRun(small, { random: () => 0, history });
  expect(new Set(ids(again.deck))).toEqual(new Set(ids(first.deck)));
  for (const tier of tiers) {
    expect(new Set(perTier(again, tier).map(q => q.category)).size).toBe(2);
  }
  for (const item of again.deck) {
    const before = first.deck.find(q => q.id === item.id);
    expect(new Set(item.options)).toEqual(new Set(before.options));
    expect(item.options).not.toEqual(before.options);
    expect(item.options[item.correctIndex]).toBe(small.find(q => q.id === item.id).answers[0]);
  }
  complete(again);
  expect(history.lastShown.size).toBe(15);
});

test('scarcity in one category selects diverse subjects if that does not sacrifice unseen questions', () => {
  const history = rules.createQuestionHistory();
  const small = tinyBank(8, i => i < 4 ? 0 : i);
  const first = rules.createRun(small, { random: sameRandom, history });
  expect(new Set(perTier(first,'easy').map(q=>q.category)).size).toBe(5);
  complete(first);
  const next = rules.createRun(small, { random: sameRandom, history });
  expect(ids(perTier(next,'easy'))).toEqual([1,2,3,4,5].map(i=>`easy-${i}`));
  expect(new Set(perTier(next,'easy').map(q=>q.category)).size).toBe(3);
});

async function open(browser, baseURL, theme = 'light', touch = false) {
  const context = await browser.newContext({
    baseURL, viewport: touch ? { width: 390, height: 844 } : { width: 1560, height: 918 },
    isMobile: touch, hasTouch: touch, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.addInitScript(() => { Math.random = () => .99999; });
  return context;
}

function recordNetwork(page) {
  const unexpected = [];
  page.on('pageerror', error => unexpected.push(error.message));
  page.on('request', r => {
    if (r.method() !== 'GET' || ['xhr','fetch','ping'].includes(r.resourceType())) unexpected.push(r.url());
  });
  return unexpected;
}

async function ready(page) {
  await page.goto(pageURL);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveClass(/is-visible/);
}

async function current(page) {
  const prompt = await page.locator('#question').textContent();
  const bankQuestion = bank.find(q => q.prompt === prompt);
  expect(bankQuestion, prompt).toBeDefined();
  return bankQuestion;
}

async function answer(page, question, correct = true) {
  const labels = await page.locator('[data-answer]').evaluateAll(buttons => buttons.map(b => b.lastElementChild.textContent));
  const slot = correct ? labels.indexOf(question.answers[0]) : labels.findIndex(t => t !== question.answers[0]);
  expect(slot).toBeGreaterThanOrEqual(0);
  await page.locator(`[data-answer="${slot + 1}"]`).click();
  await page.locator('#confirm-answer').click();
  await expect(page.locator('#explanation')).toHaveText(question.explanation);
  await page.locator('#next-question').click();
}

async function walk(page) {
  await page.locator('#walk-away').click();
  await page.locator('#confirm-walk-away').click();
  await expect(page.locator('#game-status')).toHaveText('Đã dừng và giữ điểm');
}

async function choiceGrid(page) {
  return page.evaluate(() => {
    const top = document.querySelector('.site-header').getBoundingClientRect().bottom;
    const answers = [...document.querySelectorAll('[data-answer]')].map(b => {
      const r = b.getBoundingClientRect();
      return {
        x:r.x,y:r.y,w:r.width,h:r.height,
        visible:r.top >= top -.25 && r.bottom <= innerHeight + .25 && r.left >= -.25 && r.right <= innerWidth + .25,
        hit:[[r.x+r.width/2,r.y+r.height/2],[r.x+2,r.y+r.height/2],[r.right-2,r.y+r.height/2],[r.x+r.width/2,r.y+2],[r.x+r.width/2,r.bottom-2]]
          .every(([x,y])=>b.contains(document.elementFromPoint(x,y))),
      };
    });
    return { answers, scroll: scrollY, overflow: document.documentElement.scrollWidth > innerWidth };
  });
}

async function startMobile(page, name) {
  const point = await page.getByRole('button', { name, exact: true }).evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.x+r.width/2,y = r.y+r.height/2;
    return { x,y, hit:el.contains(document.elementFromPoint(x,y)) };
  });
  expect(point.hit, name).toBe(true);
  await page.touchscreen.tap(point.x,point.y);
  const grid = await choiceGrid(page);
  expect(grid.scroll).toBe(0);
  expect(grid.overflow).toBe(false);
  expect(grid.answers).toHaveLength(4);
  for (const item of grid.answers) {
    expect(item.visible && item.hit, JSON.stringify(item)).toBe(true);
    expect(item.w).toBeCloseTo(grid.answers[0].w,1);
    expect(item.h).toBeGreaterThanOrEqual(44);
  }
  const [a,b,c,d] = grid.answers;
  expect(a.y).toBeCloseTo(b.y,1);
  expect(c.y).toBeCloseTo(d.y,1);
  expect(c.y).toBeGreaterThan(a.y);
  expect(a.x).toBeCloseTo(c.x,1);
  expect(b.x).toBeCloseTo(d.x,1);
  await expect(page.locator('#confirm-answer')).toBeInViewport({ ratio: 1 });
  return current(page);
}

for (const theme of ['light','dark']) {
  test(`Đố vui mobile early walk-away/loss and replay keep the actual 2×2 deck (${theme})`, async ({ browser, baseURL }) => {
    const context = await open(browser,baseURL,theme,true);
    try {
      const page=await context.newPage();
      const errors=recordNetwork(page);
      await ready(page);
      const first=await startMobile(page,'Bắt đầu');
      await walk(page);
      const second=await startMobile(page,'Chơi lại');
      expect(second.id).not.toBe(first.id);
      await answer(page,second,false);
      await expect(page.locator('#game-status')).toHaveText('Ván chơi đã kết thúc');
      const third=await startMobile(page,'Chơi lại');
      expect([first.id,second.id]).not.toContain(third.id);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('two real full runs have distinct IDs and still earn the original safe and final points', async ({ browser, baseURL }) => {
  const context=await open(browser,baseURL,'dark');
  try {
    const page=await context.newPage();
    const errors=recordNetwork(page);
    await ready(page);
    const runs=[];
    for(let game=0;game<2;game++) {
      await page.getByRole('button',{name:game?'Chơi lại':'Bắt đầu',exact:true}).click();
      const seen=[];
      const box=await page.locator('#board').boundingBox();
      expect(box.x+box.width/2).toBeCloseTo(780,1);
      for(let i=0;i<15;i++) {
        const q=await current(page);
        expect(q.tier).toBe(tiers[Math.floor(i/5)]);
        seen.push(q);
        await answer(page,q);
        if(i===4) await expect(page.locator('#safe-score')).toHaveText('750');
        if(i===9) await expect(page.locator('#safe-score')).toHaveText(new Intl.NumberFormat('vi-VN').format(5000));
      }
      await expect(page.locator('#game-status')).toHaveText('Chinh phục thang điểm!');
      await expect(page.locator('#game-summary')).toContainText('Đúng 15/15 câu');
      for(const tier of tiers) expect(new Set(seen.filter(q=>q.tier===tier).map(q=>q.category)).size).toBe(5);
      runs.push(ids(seen));
    }
    expect(new Set(runs.flat()).size).toBe(30);
    expect(await page.evaluate(key=>localStorage.getItem(key),bestKey)).toBe('35000');
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});

test('another tab and a reload have fresh question history without new persistent keys', async ({ browser, baseURL }) => {
  const context=await open(browser,baseURL);
  try {
    const page=await context.newPage();
    const errors=recordNetwork(page);
    await ready(page);
    const storageBefore=await page.evaluate(()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage)}));
    await page.getByRole('button',{name:'Bắt đầu',exact:true}).click();
    const first=(await current(page)).id;
    await walk(page);
    await page.getByRole('button',{name:'Chơi lại',exact:true}).click();
    const second=(await current(page)).id;
    expect(second).not.toBe(first);
    const other=await context.newPage();
    await ready(other);
    await other.getByRole('button',{name:'Bắt đầu',exact:true}).click();
    expect((await current(other)).id).toBe(first);
    expect((await current(page)).id).toBe(second);
    await page.reload();
    await page.getByRole('button',{name:'Bắt đầu',exact:true}).click();
    expect((await current(page)).id).toBe(first);
    const storageAfter=await page.evaluate(()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage)}));
    expect(storageAfter.session).toEqual(storageBefore.session);
    const newLocal=storageAfter.local.filter(k=>!storageBefore.local.includes(k));
    expect(newLocal.every(key=>[bestKey,lastPlayedKey].includes(key))).toBe(true);
    expect(newLocal).toContain(lastPlayedKey);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});
