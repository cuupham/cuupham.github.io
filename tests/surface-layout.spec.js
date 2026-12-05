const { test, expect } = require('@playwright/test');
const { readFileSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const evidence = process.env.SURFACE_EVIDENCE;

async function audit(page, name, width, theme) {
  await page.evaluate(() => document.fonts.ready);
  await page.addScriptTag({ content: axe });
  const violations = await page.evaluate(async () => (await axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
  })).violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })));
  expect(violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  if (evidence) {
    mkdirSync(evidence, { recursive: true });
    await page.screenshot({ path: resolve(evidence, `after-${name}-${width}-${theme}.png`), fullPage: true });
  }
}

async function aligned(page, selector, facts) {
  const cards = await page.locator(selector).evaluateAll((cards, facts) => cards.map(card => {
    const r = card.getBoundingClientRect();
    const f = card.querySelector(facts).getBoundingClientRect();
    return { y:r.y, h:r.height, facts:f.bottom, radius:parseFloat(getComputedStyle(card).borderTopLeftRadius) };
  }), facts);
  for (const card of cards) {
    expect(card.radius).toBeGreaterThanOrEqual(20);
    for (const peer of cards.filter(p => Math.abs(p.y-card.y)<1)) {
      expect(Math.abs(peer.h-card.h)).toBeLessThanOrEqual(1);
      expect(Math.abs(peer.facts-card.facts)).toBeLessThanOrEqual(1);
    }
  }
}

for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
  test(`game surface ${width} ${theme}: quiet whole-card links, real state, aligned facts, AA`, async ({ page }) => {
    await page.setViewportSize({width,height:width===390?844:1000});
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.addInitScript(t=>localStorage.setItem('tobirift-theme',t),theme);
    await page.goto('/games/');
    const cards = page.locator('.games-page .game-card');
    await expect(cards).toHaveCount(12);
    await expect(cards.locator('.game-card-play, button')).toHaveCount(0);
    for(const card of await cards.all()) {
      await expect(card).toHaveAttribute('href', /^\/games\//);
      await expect(card.locator('time')).toBeVisible();
      expect(await card.locator('.game-card-genre').evaluate(e=>getComputedStyle(e).backgroundColor))
        .not.toBe(await card.locator('.game-card-status').evaluate(e=>getComputedStyle(e).backgroundColor));
    }
    await aligned(page,'.games-page .game-card','.game-card-meta');
    await audit(page,'games',width,theme);
    const first=cards.first(); const href=await first.getAttribute('href');
    await first.focus(); await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(href.replace('.', '\\.')));
  });
}
