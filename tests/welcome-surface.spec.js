const { test, expect } = require('@playwright/test');
const { readFileSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
for(const width of [1440,390]) for(const theme of ['light','dark']) {
  test(`welcome surface ${width} ${theme}: AA, visit reset, keyboard skip and gift entry`,async({page})=>{
    await page.setViewportSize({width,height:width===390?844:1000});
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.addInitScript(t=>localStorage.setItem('tobirift-theme',t),theme);
    await page.goto('/');
    await expect(page.locator('#welcome')).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    await page.addScriptTag({content:axe});
    expect(await page.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})))).toEqual([]);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
    if(process.env.SURFACE_EVIDENCE) {
      mkdirSync(process.env.SURFACE_EVIDENCE,{recursive:true});
      await page.screenshot({path:resolve(process.env.SURFACE_EVIDENCE,`after-welcome-${width}-${theme}.png`),fullPage:true});
    }
    await page.locator('.welcome-skip').focus();await page.keyboard.press('Enter');
    await expect(page.locator('#library')).toBeVisible();
    await expect(page.locator('#library-title')).toBeFocused();
    expect(await page.evaluate(()=>localStorage.getItem('tobirift:welcome-seen'))).toBeNull();
    await page.reload();await expect(page.locator('#welcome')).toBeVisible();
    await page.locator('.welcome-action [data-enter]').click();
    await expect(page.locator('#library')).toBeVisible();
    expect(await page.evaluate(()=>localStorage.getItem('tobirift:welcome-seen'))).toBeNull();
    // Old installations cannot suppress a new visit either.
    await page.evaluate(()=>localStorage.setItem('tobirift:welcome-seen','true'));
    await page.reload();await expect(page.locator('#welcome')).toBeVisible();
  });
}
test('Lisa still opens the gift with motion enabled',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  await expect(page.locator('.welcome-poster')).toBeVisible();
  await page.locator('.welcome-action [data-enter]').click();
  await expect(page.locator('#library')).toHaveClass(/is-revealing/);
  await expect(page.locator('#library')).not.toHaveCSS('clip-path', 'none');
  if(process.env.SURFACE_EVIDENCE) await page.screenshot({path:resolve(process.env.SURFACE_EVIDENCE,'lisa-gift-opening.png')});
  await expect(page.locator('#welcome')).toBeHidden({timeout:15000});
  await expect(page.locator('#library')).toBeVisible();
  await expect(page.locator('#welcome')).toBeHidden();
  await expect(page.locator('#library-title')).toBeFocused();
});

test('the library deep link skips Welcome on load, reload and restoration', async ({ page }) => {
  const welcomeRequests = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/assets/images/welcome/')) {
      welcomeRequests.push(request.url());
    }
  });
  await page.goto('/#library');
  const library = page.locator('#library');
  const welcome = page.locator('#welcome');
  await expect(library).toBeVisible();
  await expect(welcome).toBeHidden();
  await page.reload();
  await expect(library).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(library).toBeVisible();
  await expect(welcome).toBeHidden();
  expect(welcomeRequests).toEqual([]);
  await expect(page.getByRole('button', { name: 'Xem lại lời chào' })).toHaveCount(0);
});

test('short mobile Welcome blends the artwork into the dark background', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#welcome')).toBeVisible();
  const backgrounds = await page.locator('#welcome').evaluate(welcome => ({
    ground: getComputedStyle(welcome).backgroundImage,
    transition: getComputedStyle(welcome.querySelector('.welcome-art'), '::after').backgroundImage,
  }));
  expect(backgrounds.ground).toContain('linear-gradient');
  expect(backgrounds.transition).toContain('rgb(43, 51, 45)');
  await expect(page.getByRole('link', { name: 'Vào kho sáng tác →' })).toBeInViewport();
});

test('Welcome exposes one open button and keeps the gift artwork clickable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const openButton = page.getByRole('button', { name: 'Mở hộp quà', exact: true });
  await expect(openButton).toHaveCount(1);
  await expect(openButton).toBeVisible();
  await openButton.press('Enter');
  await expect(page.locator('#library-title')).toBeFocused();

  await page.reload();
  await expect(openButton).toBeVisible();
  await page.locator('.gift-target').click();
  await expect(page.locator('#library')).toBeVisible();
  await expect(page.locator('#library-title')).toBeFocused();
});

for (const theme of ['light', 'dark']) {
  test(`wide Welcome ${theme}: invitation is close to the gift without covering it`, async ({ page }) => {
    await page.setViewportSize({ width: 2048, height: 809 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const card = page.locator('.welcome-copy');
    await expect(card).toBeVisible();
    const box = await card.boundingBox();
    const gift = page.locator('.gift-target');
    const giftBox = await gift.boundingBox();
    expect(box.x).toBeGreaterThan(350);
    expect(giftBox.x - box.x - box.width).toBeGreaterThan(48);
    expect(giftBox.x - box.x - box.width).toBeLessThan(520);
    const scrim = await page.locator('.welcome-art').evaluate(art => getComputedStyle(art, '::after').backgroundImage);
    if (theme === 'dark') {
      expect(scrim).toContain('rgba(12, 12, 12, 0.56) 40%');
    } else {
      expect(scrim).toBe('none');
    }
    await gift.click();
    await expect(page.locator('#welcome')).toBeHidden();
    await expect(page.locator('#library-title')).toBeFocused();
  });
}

test('Welcome invitation keeps one filled action and a clear direct link', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/');
  const primary = page.getByRole('button', { name: 'Mở hộp quà', exact: true });
  const direct = page.getByRole('link', { name: 'Vào kho sáng tác →', exact: true });
  await expect(page.locator('#welcome-note')).toHaveText('Truyện, bài viết và trò chơi nhỏ do mình làm.');
  await expect(page.getByRole('heading', { name: 'Chào bạn', exact: true })).toBeInViewport();
  await expect(primary).toBeInViewport();
  await expect(direct).toBeInViewport();
  await expect(direct).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(direct).toHaveCSS('text-decoration-line', 'underline');
  expect((await direct.boundingBox()).height).toBeGreaterThanOrEqual(43.99);
  await primary.focus();
  await page.keyboard.press('Tab');
  await expect(direct).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#library-title')).toBeFocused();
});

test('Welcome direct link preserves native modified clicks without dismissing the current tab', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const welcome = page.locator('#welcome');
  const direct = page.getByRole('link', { name: 'Vào kho sáng tác →', exact: true });
  await expect(direct).toBeVisible();
  const [opened] = await Promise.all([
    context.waitForEvent('page', { timeout: 5000 }),
    direct.click({ modifiers: ['ControlOrMeta'] }),
  ]);
  try {
    await expect(opened).toHaveURL(new URL('/#library', page.url()).href);
    await expect(opened.locator('#library-title')).toBeVisible();
    await expect(welcome).toBeVisible();
  } finally {
    await opened.close();
  }
  await direct.press('Enter');
  await expect(welcome).toBeHidden();
  await expect(page.locator('#library-title')).toBeFocused();
});
