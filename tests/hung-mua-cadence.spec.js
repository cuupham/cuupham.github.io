const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const game = '/games/hung-mua.html';
const bestKey = 'tobirift:hung-mua:best';
const roundMs = 60_000;
const origin = 1_000;

async function open(page, { seeded = false, random = .5, saved } = {}) {
  // Synthetic frame delivery only. The production tick, DOM, timer, physics and controls are unchanged.
  await page.addInitScript(({ origin, seeded, random, bestKey, saved }) => {
    let clock = origin;
    let nextFrameId = 0;
    let seed = 1234;
    const frames = new Map();
    Math.random = () => seeded ? ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32) : random;
    Object.defineProperty(performance, 'now', { value: () => clock });
    window.requestAnimationFrame = callback => (frames.set(++nextFrameId, callback), nextFrameId);
    window.cancelAnimationFrame = id => frames.delete(id);
    window.deliverRainFrame = elapsed => {
      clock = origin + elapsed;
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback(clock);
    };
    if (saved !== undefined) localStorage.setItem(bestKey, saved);
  }, { origin, seeded, random, bestKey, saved });
  await page.goto(game);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#field')).toHaveCSS('--bucket-width', '18%');
  await page.evaluate(origin => {
    const layer = document.querySelector('#drops');
    window.observedRain = [];
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.matches?.('.hung-mua-drop,.hung-mua-bolt')) {
          observedRain.push({ at: performance.now() - origin, kind: node.className, left: node.style.left });
        }
      }
    }).observe(layer, { childList:true });
  }, origin);
}

async function raw(page, selector, touch = false, fraction = .5) {
  const p = await page.locator(selector).evaluate((el, fraction) => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width*fraction, y = r.y + r.height/2;
    return { x,y,hit:el.contains(document.elementFromPoint(x,y)) };
  }, fraction);
  expect(p.hit, selector).toBe(true);
  if (touch) await page.touchscreen.tap(p.x,p.y);
  else await page.mouse.click(p.x,p.y);
}

async function step(page, elapsed) {
  await page.evaluate(async elapsed => {
    deliverRainFrame(elapsed);
    await Promise.resolve(); // Flush observation of the actual appended nodes before reading.
  }, elapsed);
}

async function state(page) {
  return page.evaluate(bestKey => {
    const value = id => document.getElementById(id).value;
    return {
      phase:document.querySelector('#play-area').dataset.phase,
      time:value('time'), score:Number(value('score')), caught:Number(value('caught')),
      best:Number(value('best')), stored:localStorage.getItem(bestKey),
      live:[...document.querySelectorAll('#drops > span')].map(el =>
        ({ kind:el.className, left:el.style.left, top:parseFloat(getComputedStyle(el).top) })),
      events:[...observedRain], focus:document.activeElement.id,
      bucket:Number.parseFloat(document.querySelector('#bucket').style.left),
    };
  }, bestKey);
}

async function capture(name, data, page) {
  const out = process.env.TOBI_RAIN_CADENCE_EVIDENCE;
  if (!out) return;
  await fs.mkdir(out,{recursive:true});
  await fs.writeFile(path.join(out, name+'.json'), JSON.stringify(data,null,2));
  if (page) await page.screenshot({path:path.join(out,name+'.png')});
}

function idealSchedule() {
  const due = [];
  // Independent no-frame-delay reference timeline for the existing difficulty formula.
  for (let at = 0; at < roundMs; at += 540 - (345 / roundMs) * at) due.push(at);
  return due;
}

for (const hz of [120,60,30]) {
  test(`Hứng mưa delivers each scheduled opportunity once at synthetic ${hz} Hz till exactly 60s`, async ({ page }) => {
    await page.setViewportSize({width:640,height:360});
    await page.emulateMedia({reducedMotion:'reduce'});
    await open(page,{ seeded:true });
    await raw(page,'#start');
    const peakLive = await page.evaluate(async ({hz,roundMs}) => {
      let peak = 0;
      for (let frame = 0; frame < 60*hz; frame++) {
        deliverRainFrame(frame*1_000/hz);
        await Promise.resolve();
        peak = Math.max(peak,document.querySelector('#drops').childElementCount);
      }
      deliverRainFrame(roundMs-1);
      await Promise.resolve();
      return peak;
    },{hz,roundMs});
    const before = await state(page);
    expect(before.phase).toBe('playing');
    expect(before.time).toBe('1 giây');
    expect(before.events).toHaveLength(177);
    expect(peakLive).toBeLessThanOrEqual(6);
    const due = idealSchedule();
    expect(due).toHaveLength(177);
    expect(before.events[0].at).toBe(0);
    expect(before.events.at(-1).at).toBeLessThan(roundMs);
    for (const [i,event] of before.events.entries()) {
      expect(event.at - due[i]).toBeGreaterThanOrEqual(-.000001);
      expect(event.at - due[i]).toBeLessThanOrEqual(1_000/hz + .000001);
      if (i > 0) expect(event.at).toBeGreaterThan(before.events[i-1].at);
    }
    expect(before.events.filter(e=>e.kind==='hung-mua-bolt')).toHaveLength(21);

    await step(page,roundMs);
    const result = await state(page);
    expect(result.phase).toBe('finished');
    expect(result.time).toBe('0 giây');
    expect(result.events).toEqual(before.events);
    expect(result.live).toEqual([]);
    expect(result.caught).toBe(24);
    expect(result.score).toBe(190);
    expect(result.stored).toBe('190');
    expect(result.focus).toBe('start');
    await step(page,roundMs+1_000);
    expect(await state(page)).toEqual(result);
    await capture(`steady-${hz}`,{peakLive,before,result});
  });
}

test('After a 10-second frame gap, exactly one live drop starts at the top, with no invisible backlog', async ({ page }) => {
  await page.setViewportSize({width:640,height:360});
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  await raw(page,'#start');
  const samples = await page.evaluate(async () => {
    const labels = new Map([[10000,'before'],[20000,'returned'],[20424,'beforeNext'],[20425,'next'],
      [21626.6,'beforeLand'],[21626.8,'landed'],[59999,'finalSecond'],[60000,'result']]);
    const timing = new Set(labels.keys());
    for (let n = 0; n < 3600; n++) {
      const time = n*1_000/60;
      if (time <= 10000 || time >= 20000) timing.add(time);
    }
    const measured = {};
    let peakLive = 0;
    const layer = document.querySelector('#drops');
    for (const frame of [...timing].sort((a,b)=>a-b)) {
      deliverRainFrame(frame);
      await Promise.resolve();
      peakLive = Math.max(peakLive,layer.childElementCount);
      if (!labels.has(frame)) continue;
      measured[labels.get(frame)] = {
        phase:document.querySelector('#play-area').dataset.phase,
        time:document.querySelector('#time').value, added:observedRain.length,
        last:observedRain.at(-1), alive:[...layer.children].map(el => parseFloat(getComputedStyle(el).top)),
        caught:Number(document.querySelector('#caught').value), score:Number(document.querySelector('#score').value),
      };
    }
    return { ...measured, peakLive };
  });

  expect(samples.before.added).toBe(20);
  expect(samples.returned.added).toBe(21);
  expect(samples.returned.last.at).toBe(20_000);
  expect(samples.returned.alive).toEqual([0]);
  expect(samples.returned.time).toBe('40 giây');
  expect(samples.beforeNext.added).toBe(21);
  expect(samples.next.added).toBe(22);
  expect(samples.next.last.at).toBe(20_425);
  expect(samples.beforeLand.score).toBe(samples.returned.score);
  expect(samples.beforeLand.caught).toBe(samples.returned.caught);
  expect(samples.landed.score).toBe(samples.returned.score + 10);
  expect(samples.landed.caught).toBe(samples.returned.caught + 1);
  expect(samples.peakLive).toBeLessThanOrEqual(6);
  expect(samples.finalSecond.time).toBe('1 giây');
  expect(samples.result.added).toBe(156);
  expect(samples.result.time).toBe('0 giây');
  expect(samples.result.phase).toBe('finished');
  expect(samples.result.alive).toEqual([]);
  await capture('gap-60',samples,page);
});

test('A late-but-not-missed frame starts the whole flight and keeps the next due time anchored', async ({ page }) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page,{random:.25});
  await raw(page,'#start');
  await step(page,0);
  await step(page,550); // First 540ms interval arrived ten milliseconds late.
  expect((await state(page)).events.map(e=>e.at)).toEqual([0,550]);
  expect((await state(page)).live.at(-1).top).toBe(0);
  await step(page,1076.8);
  expect((await state(page)).events).toHaveLength(2);
  await step(page,1077);
  expect((await state(page)).events.map(e=>e.at)).toEqual([0,550,1077]);
  await step(page,1080);
  expect((await state(page)).events).toHaveLength(3);
  expect((await state(page)).score).toBe(0);
});

test('Focus loss clears held keys; physical replay starts a single new flight that can be caught', async ({ browser }) => {
  const context = await browser.newContext({viewport:{width:640,height:360},hasTouch:true,reducedMotion:'reduce'});
  try {
    const page = await context.newPage();
    await open(page,{random:.25,saved:42});
    await raw(page,'#start');
    await step(page,0);
    await expect(page.locator('#field')).toBeFocused();
    await page.keyboard.down('ArrowLeft');
    await step(page,100);
    const held = await state(page);
    expect(held.bucket).toBeCloseTo(41.75,5); // .035 immediate + the original 50ms movement cap.
    // Headless tab activation doesn't deliver a window blur in this harness.
    // Exercise that event directly, then exercise an actual focused field blur via Tab.
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await step(page,200);
    expect((await state(page)).bucket).toBe(held.bucket);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('ArrowRight');
    const beforeTab = await state(page);
    expect(beforeTab.bucket).toBeGreaterThan(held.bucket);
    await page.keyboard.press('Tab');
    await expect(page.locator('.game-toolbar-library')).toBeFocused();
    await step(page,300);
    expect((await state(page)).bucket).toBe(beforeTab.bucket);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    expect((await state(page)).bucket).toBe(beforeTab.bucket);
    const parkedY = await page.evaluate(() => scrollY);

    await step(page,roundMs);
    const ended = await state(page);
    expect(ended.phase).toBe('finished');
    expect(ended.stored).toBe('42');
    expect(ended.events).toHaveLength(1);
    expect(ended.live).toEqual([]);
    await expect(page.locator('.game-toolbar-library')).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(parkedY);
    // Tab may scroll to the tools on short landscape. Use the actual Replay
    // control visible there; starting it should restore the useful game view.
    await raw(page,'.game-toolbar [data-game-restart]');
    expect((await state(page)).time).toBe('60 giây');
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await step(page,roundMs-4); // A compositor timestamp can predate the click that restarted the game.
    const earliest = await state(page);
    expect(earliest.live).toEqual([{kind:'hung-mua-drop',left:'26.5%',top:0}]);
    await step(page,roundMs);
    expect((await state(page)).events).toHaveLength(2);
    expect((await state(page)).bucket).toBe(50);
    await raw(page,'#field',true,.265);
    expect((await state(page)).bucket).toBeCloseTo(26.5,1);
    await step(page,roundMs+2_049);
    const airborne = await state(page);
    expect(airborne.score).toBe(0);
    await step(page,roundMs+2_050);
    const collected = await state(page);
    expect(collected.score).toBe(10);
    expect(collected.caught).toBe(1);
    expect(collected.stored).toBe('42');
    expect(collected.time).toBe('58 giây');
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await capture('native-blur-replay-catch',{held,ended,earliest,airborne,collected},page);
  } finally { await context.close(); }
});
