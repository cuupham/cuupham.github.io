const { test, expect } = require('@playwright/test');
const { readFileSync, readdirSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
const evidence = process.env.NAV_DEDUP_EVIDENCE;
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

test('every static header keeps the wordmark and an unstyled fallback; headings have no decorative dot', async ({ page }) => {
  for (const folder of ['', 'truyen', 'games', 'bai-viet']) {
    for (const file of readdirSync(resolve(root, folder)).filter(file => file.endsWith('.html'))) {
      const source = readFileSync(resolve(root, folder, file), 'utf8');
      const audit = await page.evaluate(source => {
        const doc = new DOMParser().parseFromString(source, 'text/html');
        return {
          homeLinks: [...doc.querySelectorAll('.site-header')].map(header => ({
            count: header.querySelectorAll('a[href="/"]').length,
            logo: !!header.querySelector('.wordmark[href="/"]'),
            nav: header.querySelector('.site-nav a[href="/"]')?.textContent,
          })),
          dots: [...doc.querySelectorAll('h1')].filter(h => /<span[^>]*>\.<\/span>\s*$/.test(h.innerHTML)).length,
        };
      }, source);
      expect(audit.dots, `${folder}/${file}`).toBe(0);
      for (const links of audit.homeLinks) expect(links, `${folder}/${file}`).toEqual({ count: 2, logo: true, nav: 'Trang chủ' });
    }
  }
});

for (const [name, path, title] of [['homepage', '/', 'Kho sáng tác'], ['truyen', '/truyen/', 'Kho truyện']]) {
  for (const width of [390, 1440]) for (const theme of ['light', 'dark']) {
    test(`${name} ${width} ${theme}: header, keyboard, theme, AA and screenshot`, async ({ page, request }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.addInitScript(theme => {
        localStorage.setItem('tobirift-theme', theme);
      }, theme);
      expect((await page.goto(path)).status()).toBe(200);
      if (name === 'homepage') {
        await expect(page.locator('#welcome')).toBeVisible();
        await page.locator('.welcome-skip').click();
      }
      const header = page.locator('.site-header');
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await expect(header.getByRole('link', { name: 'Trang chủ', exact: true })).toHaveCount(0);
      const home = header.getByRole('link', { name: 'Tobirift', exact: true });
      await expect(home).toHaveAttribute('href', '/');
      await expect(header.locator('a[href="/"]:visible')).toHaveCount(1);
      await expect(home).toBeVisible();
      await home.focus();
      await expect(home).toBeFocused();
      await expect(home).toBeInViewport();
      for (const link of await header.locator('a').all()) expect((await request.get(await link.getAttribute('href'))).status()).toBe(200);
      const toggle = header.getByRole('button');
      await expect(toggle).toBeInViewport();
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme === 'light' ? 'dark' : 'light');
      await page.keyboard.press('Enter');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.evaluate(() => document.fonts.ready);
      await page.addScriptTag({ content: axe });
      const violations = await page.evaluate(async () => (await axe.run(
        { include: ['.site-header', document.querySelector('.library-content') ? '.library-content' : 'main'] },
        { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } },
      )).violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })));
      expect(violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      await toggle.blur();
      if (evidence) {
        mkdirSync(evidence, { recursive: true });
        await page.screenshot({ path: resolve(evidence, `${name}-${width}-${theme}.png`), fullPage: true });
      }
    });
  }
}
