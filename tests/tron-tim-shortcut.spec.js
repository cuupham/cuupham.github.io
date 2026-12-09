const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const game = '/games/tron-tim.html';
const choices = '#game-actions button';
const table = '[data-spot="table"]';
const theme = '.theme-toggle';
const related = '.game-related a.card.game-card';
const storage = 'tobirift:tron-tim:best';

async function open(page, oldBest) {
  await page.clock.install({ time:0 });
  await page.clock.pauseAt(1000);
  if (oldBest !== undefined) await page.addInitScript(({ storage, oldBest }) => {
    localStorage.setItem(storage,oldBest);
  },{ storage, oldBest });
  await page.goto(game);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('main')).toHaveClass(/is-visible/);
  await page.evaluate(() => {
    let call = 0;
    Math.random = () => ++call % 2 ? .999 : 0; // The same valid hiding spot in every round.
    window.observedTronKeys = [];
    window.addEventListener('keydown', event => {
      if (!/^[1-6]$/.test(event.key) && event.code !== 'Digit6') return;
      observedTronKeys.push({
        key:event.key, code:event.code, location:event.location, repeat:event.repeat,
        trusted:event.isTrusted, canceled:event.defaultPrevented, composing:event.isComposing, shift:event.shiftKey,
        focus:document.activeElement.dataset.spot || document.activeElement.className,
      });
    });
  });
}

async function tap(page, id, touch) {
  const target = await page.locator(id).evaluate(el => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width/2, y = r.y + r.height/2;
    return { x,y,hit:el.contains(document.elementFromPoint(x,y)) };
  });
  expect(target.hit,id).toBe(true);
  if (touch) await page.touchscreen.tap(target.x,target.y);
  else await page.mouse.click(target.x,target.y);
}

async function state(page) {
  return page.evaluate(storage => {
    const node = id => document.getElementById(id);
    return {
      phase:node('play-area').dataset.phase, score:node('score').value, round:node('round').value,
      time:node('time').value, clue:node('game-status').textContent, verdict:node('game-summary').textContent,
      focus:document.activeElement.dataset.spot || document.activeElement.className,
      y:scrollY, stored:localStorage.getItem(storage),
      marks:[...node('game-actions').querySelectorAll('button')].map(el=>el.dataset.result ?? null),
      observed:[...observedTronKeys],
    };
  },storage);
}

async function tabTo(page, selector, press = 'Tab') {
  for (let i = 0; i < 24; i++) {
    if (await page.evaluate(selector => document.activeElement.matches(selector),selector)) return;
    await page.keyboard.press(press);
  }
  expect(await page.evaluate(selector => document.activeElement.matches(selector),selector),selector).toBe(true);
}

async function evidence(page, file, json) {
  const dir = process.env.TOBI_TRON_SHORTCUT_EVIDENCE;
  if (!dir) return;
  await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,file+'.json'),JSON.stringify(json,null,2));
  await page.screenshot({path:path.join(dir,file+'.png')});
}

function gameplay({phase,score,round,time,clue,verdict,marks,stored}) {
  return {phase,score,round,time,clue,verdict,marks,stored};
}

for (const [width,height] of [[320,700],[640,360],[1560,918]]) {
  test(`Trốn tìm digits ignore Theme and a Tab-focused related game at ${width}×${height}; returning to a choice restores them`, async ({ browser }) => {
    const touch = width < 1000;
    const page = await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,
      reducedMotion:'reduce',colorScheme:width===640?'dark':'light'});
    try {
      await open(page,80);
      await tap(page,'#start',touch);
      await expect(page.locator(choices).first()).toBeFocused();
      await page.keyboard.press('6');
      const first = await state(page);
      expect(first.score).toBe('10');
      expect(first.observed.at(-1)).toMatchObject({key:'6',trusted:true,canceled:true,focus:'wardrobe'});
      await page.clock.runFor(1_399);
      await expect(page.locator('#round')).toHaveText('1/10');
      await page.clock.runFor(1);
      await expect(page.locator('#round')).toHaveText('2/10');
      await expect(page.locator(choices).first()).toBeFocused();

      await tap(page,theme,touch);
      await expect(page.locator(theme)).toBeFocused();
      const beforeThemeKey = await state(page);
      await page.keyboard.press('1');
      const afterThemeKey = await state(page);
      expect(gameplay(afterThemeKey)).toEqual(gameplay(beforeThemeKey));
      expect(afterThemeKey.y).toBe(beforeThemeKey.y);
      expect(afterThemeKey.observed.at(-1)).toMatchObject({ key:'1',trusted:true,canceled:false });
      await page.clock.runFor(1000);
      expect(gameplay(await state(page))).toEqual({...gameplay(beforeThemeKey),time:'14 giây'});
      await evidence(page,`theme-outside-${width}`,{before:beforeThemeKey,after:afterThemeKey,live:await state(page)});

      await tabTo(page,related);
      const focusedCard = page.locator(`${related}:focus`);
      await expect(focusedCard).toHaveCount(1);
      const beforeRelatedKey = await state(page);
      await page.keyboard.press('1');
      const afterRelatedKey = await state(page);
      await expect(focusedCard).toHaveCount(1);
      expect(gameplay(afterRelatedKey)).toEqual(gameplay(beforeRelatedKey));
      expect(afterRelatedKey.y).toBe(beforeRelatedKey.y);
      expect(afterRelatedKey.observed.at(-1)).toMatchObject({key:'1',trusted:true,canceled:false});
      await page.clock.runFor(1_000);
      expect(gameplay(await state(page))).toEqual({...gameplay(beforeRelatedKey),time:'13 giây'});
      await evidence(page,`related-outside-${width}`,{before:beforeRelatedKey,after:afterRelatedKey,live:await state(page)});

      await tabTo(page,choices,'Shift+Tab');
      const focusedChoice = page.locator(`${choices}:focus`);
      await expect(focusedChoice).toBeInViewport();
      if (touch) await page.keyboard.press('6');
      else {
        const cdp = await page.context().newCDPSession(page);
        try {
          const keypad = { key:'6', code:'Numpad6', isKeypad:true, windowsVirtualKeyCode:102, nativeVirtualKeyCode:102 };
          await cdp.send('Input.dispatchKeyEvent',{ ...keypad,type:'rawKeyDown' });
          await cdp.send('Input.dispatchKeyEvent',{ ...keypad,type:'keyUp' });
        } finally { await cdp.detach(); }
      }
      const returnToGame = await state(page);
      expect(returnToGame.observed.at(-1)).toMatchObject({ key:'6',trusted:true,canceled:true,
        ...(!touch?{code:'Numpad6',location:3}:{}) });
      expect(returnToGame.score).toBe('20');
      expect(returnToGame.round).toBe('2/10');
      expect(returnToGame.time).toBe('13 giây');
      expect(returnToGame.stored).toBe('80');
      expect(returnToGame.verdict).toBe('Đoán đúng! +10 điểm.');

      await page.clock.runFor(1400);
      await expect(page.locator('#round')).toHaveText('3/10');
      expect((await state(page)).focus).toBe(returnToGame.focus);
      await tap(page,table,touch);
      const chose = await state(page);
      expect(chose.score).toBe('30');
      await expect(page.locator(table)).toBeFocused();
      await evidence(page,`reentered-${width}`,{keyboard:returnToGame,pointer:chose});

      if (!touch) {
        // The unrelated presses must not turn a perfect round sequence into 90.
        for (let round = 4; round <= 10; round++) {
          await page.clock.runFor(1400);
          await expect(page.locator('#round')).toHaveText(`${round}/10`);
          await page.keyboard.press('6');
        }
        await page.clock.runFor(1400);
        const final = await state(page);
        expect(final.phase).toBe('finished');
        expect(final.score).toBe('100');
        expect(final.stored).toBe('100');
        expect(final.verdict).toBe('Tổng điểm 100 · Đoán đúng 10/10 vòng.');
        await expect(page.locator('#start')).toBeFocused();
        await tap(page,'#start',false);
        const replay = await state(page);
        expect(gameplay(replay)).toMatchObject({phase:'playing',score:'0',round:'1/10',time:'15 giây',stored:'100'});
        expect(replay.focus).toBe('wardrobe');
        await evidence(page,'perfect-run-and-replay',{final,replay});
      }
    } finally { await page.close(); }
  });
}

test('A focused spot accepts fresh literal digits without capturing system modifiers or edited input', async ({ page }) => {
  await page.setViewportSize({width:640,height:360});
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  await tap(page,'#start',false);
  await expect(page.locator(choices).first()).toBeFocused();
  const initial = await state(page);
  const injected = await page.evaluate(() => {
    const spot = document.activeElement;
    return [{altKey:true},{ctrlKey:true},{metaKey:true},{isComposing:true},{repeat:true}]
      .map(flags => spot.dispatchEvent(new KeyboardEvent('keydown',{key:'6',bubbles:true,cancelable:true,...flags})));
  });
  expect(injected.every(Boolean)).toBe(true);
  expect(gameplay(await state(page))).toEqual(gameplay(initial));

  await page.locator(choices).first().evaluate(spot => spot.addEventListener('keydown', event => {
    event.preventDefault();
  },{once:true}));
  await page.keyboard.press('6');
  const canceled = await state(page);
  expect(canceled.observed.at(-1)).toMatchObject({trusted:true,canceled:true,key:'6'});
  expect(gameplay(canceled)).toEqual(gameplay(initial));

  await tap(page,theme,false);
  // A bubbled message pretending to come from the first spot is not enough without actual focus.
  const synthetic = await page.locator(choices).first().evaluate(spot =>
    spot.dispatchEvent(new KeyboardEvent('keydown',{key:'6',bubbles:true,cancelable:true})));
  expect(synthetic).toBe(true);
  await page.keyboard.down('6');
  await tabTo(page,choices);
  await page.keyboard.down('6');
  const repeated = await state(page);
  expect(repeated.observed.at(-1)).toMatchObject({trusted:true,repeat:true,canceled:false,key:'6'});
  expect(gameplay(repeated)).toEqual(gameplay(initial));
  await page.keyboard.up('6');
  await page.keyboard.press('Shift+Digit6'); // The physical US combination yields punctuation, not a digit.
  const punctuation = await state(page);
  expect(punctuation.observed.at(-1)).toMatchObject({key:'^',shift:true,trusted:true,canceled:false});
  expect(gameplay(punctuation)).toEqual(gameplay(initial));

  // Model a layout that needs Shift to type the number. Match the literal key value,
  // rather than the key position or the presence of Shift alone.
  const cdp = await page.context().newCDPSession(page);
  try {
    const literal = {key:'6',code:'Digit6',modifiers:8,windowsVirtualKeyCode:54,nativeVirtualKeyCode:54};
    await cdp.send('Input.dispatchKeyEvent',{...literal,type:'rawKeyDown'});
    await cdp.send('Input.dispatchKeyEvent',{...literal,type:'keyUp'});
  } finally { await cdp.detach(); }
  expect((await state(page)).observed.at(-1)).toMatchObject({key:'6',shift:true,trusted:true,canceled:true});
  await expect(page.locator('#score')).toHaveText('10');
  await page.keyboard.press('6');
  expect((await state(page)).observed.at(-1)).toMatchObject({trusted:true,canceled:false,key:'6'});
  await expect(page.locator('#score')).toHaveText('10');
});

test('The native Enter or Space activation of a spot still works and its focus persists', async ({ page }) => {
  await page.setViewportSize({width:640,height:360});
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  await tap(page,'#start',false);
  await tabTo(page,table);
  await page.keyboard.press('Enter');
  await expect(page.locator('#score')).toHaveText('10');
  await page.clock.runFor(1400);
  await expect(page.locator(table)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('#score')).toHaveText('20');
  await expect(page.locator(table)).toBeFocused();
});
