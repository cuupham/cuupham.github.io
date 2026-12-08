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



for (const width of [1440,390]) for (const theme of ['light','dark']) {
  test(`home surface ${width} ${theme}: three equal routes, native links and AA`,async({page})=>{
    await page.setViewportSize({width,height:width===390?844:1000});
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.addInitScript(t=>localStorage.setItem('tobirift-theme',t),theme);
    await page.goto('/#ve');
    const cards=page.locator('.gateway-card');
    await expect(cards).toHaveCount(3);
    await page.evaluate(()=>document.fonts.ready);
    await aligned(page,'.gateway-card','.stat-chip');
    const about = page.locator('#ve');
    await expect(about.locator('.library-source')).toHaveText('trên GitHub.');
    await expect(about.locator('.library-source')).toHaveCSS('white-space', 'nowrap');
    await expect(about.getByRole('link', { name: 'GitHub' })).toHaveCSS('display', 'inline');
    const [aboutBox, lastCardBox] = await Promise.all([about.boundingBox(), cards.last().boundingBox()]);
    expect(aboutBox.y - lastCardBox.y - lastCardBox.height).toBeGreaterThanOrEqual(43);

    await expect(cards.locator('.gateway-arrow,button,.button')).toHaveCount(0);
    for(const heading of await page.locator('.library h1, .library h2').all()) await expect(heading).not.toHaveText(/\.$/);
    const header=page.locator('.library .site-header');
    await expect(header.getByRole('link',{name:'Trang chủ',exact:true})).toHaveCount(0);
    for(const link of await header.locator('.site-nav a:visible').all()) {
      const [r,n]=await Promise.all([link.boundingBox(),header.locator('.site-nav').boundingBox()]);
      expect(r.x).toBeGreaterThanOrEqual(n.x-1);expect(r.x+r.width).toBeLessThanOrEqual(n.x+n.width+1);
    }
    await page.evaluate(()=>scrollTo(0,0));
    await audit(page,'home',width,theme);
    expect(await cards.evaluateAll(cards=>cards.map(c=>c.getAttribute('href')))).toEqual(['/truyen/','/games/','/bai-viet/']);
    const first=cards.first(), href=await first.getAttribute('href');
    await first.focus();await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new URL(href,page.url()).href+'?page=1');
  });
}

for (const [width, theme] of [[1440, 'dark'], [320, 'light']]) {
  test(`home keyboard focus ring stays inside the header nav at ${width}px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(value => localStorage.setItem('tobirift-theme', value), theme);
    await page.goto('/#library');
    const header = page.locator('.library .site-header');
    const nav = header.locator('.site-nav');
    await page.keyboard.press('Tab');
    await expect(header.locator('.wordmark')).toBeFocused();
    for (const href of ['/truyen/', '/games/', '/bai-viet/']) {
      const link = nav.locator(`a[href="${href}"]`);
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      const measurement = await link.evaluate(element => {
        const style = getComputedStyle(element);
        const thickness = parseFloat(style.outlineWidth);
        const extent = Math.max(0, thickness + parseFloat(style.outlineOffset));
        const scroller = element.closest('.site-nav');
        const navRect = scroller.getBoundingClientRect();
        const linkRect = element.getBoundingClientRect();
        const x = navRect.left + scroller.clientLeft;
        const y = navRect.top + scroller.clientTop;
        return {
          visible: element.matches(':focus-visible'),
          style: style.outlineStyle,
          thickness,
          fits: linkRect.left - extent >= x - 1 && linkRect.top - extent >= y - 1 &&
            linkRect.right + extent <= x + scroller.clientWidth + 1 &&
            linkRect.bottom + extent <= y + scroller.clientHeight + 1,
        };
      });
      expect(measurement).toEqual({ visible: true, style: 'solid', thickness: 3, fits: true });
    }
  });
}
