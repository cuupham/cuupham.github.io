const importSource = require('./import-source.js');
const { test, expect } = require('@playwright/test');
const { readFileSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const paths = { stories: '/truyen/', games: '/games/', articles: '/bai-viet/' };
const evidence = process.env.CATALOG_EVIDENCE ?? resolve(__dirname, 'test-results/catalog-pixels');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

test('stories: Mua Mua precedes Ga Cuoi by release moment across all pages', async ({ page }) => {
  const releases = [];
  const ids = [];
  await page.goto('/truyen/?page=1');
  // First card is the newest story by release moment (registry-derived,
  // not hardcoded: a new story launch used to break this assertion).
  const { COLLECTIONS } = await importSource('../src/features/catalog/collections.js');
  const { sortedItems } = await importSource('../src/features/catalog/engine.js');
  const newest = sortedItems(COLLECTIONS.stories)[0].id;
  await expect(page.locator('#story-grid > li').first()).toHaveAttribute('data-item-id', newest);
  const pages = await page.locator('.catalog-pagination [aria-label^="Trang "][href]').evaluateAll(links =>
    Math.max(...links.map(link => Number(new URL(link.href).searchParams.get('page')))));
  for (let number = 1; number <= pages; number++) {
    await page.goto(`/truyen/?page=${number}`);
    await expect(page.locator('#story-grid > li')).not.toHaveCount(0);
    const records = await page.locator('#story-grid > li').evaluateAll(cards => cards.map(card => ({
      id: card.dataset.itemId, release: card.querySelector('.release-date').dateTime,
    })));
    ids.push(...records.map(record => record.id));
    releases.push(...records.map(record => Date.parse(record.release)));
  }
  expect(ids.indexOf('ga-cuoi-khong-co-trai-dat')).toBeGreaterThan(ids.indexOf('mua-mua-duoc-dau-gia'));
  for (let i = 1; i < releases.length; i++) expect(releases[i - 1]).toBeGreaterThanOrEqual(releases[i]);
});

for (const [name, path] of Object.entries(paths)) {
  test(`${name}: every slice, date, derived total, URL/clamp/history/keyboard`, async ({ page, request }) => {
    const { COLLECTIONS } = await importSource('../src/features/catalog/collections.js');
    const { sortedItems } = await importSource('../src/features/catalog/engine.js');
    const { formatReleaseDate } = await importSource('../src/features/catalog/dates.js');
    const config = COLLECTIONS[name];
    const ordered = sortedItems(config);
    const pages = Math.ceil(ordered.length / config.pageSize);
    for (let number = 1; number <= pages; number++) {
      await page.goto(`${path}?page=${number}&keep=yes`);
      const expected = ordered.slice((number - 1) * config.pageSize, number * config.pageSize);
      await expect(page.locator('.catalog-results')).toContainText(`${ordered.length} ${config.label}`);
      const cards = page.locator(`${config.list} > li`);
      await expect(cards).toHaveCount(expected.length);
      expect(await cards.evaluateAll(items => items.map(item => item.dataset.itemId))).toEqual(expected.map(item => item.id));
      await expect(cards.locator('.release-date')).toHaveText(expected.map(item => name === 'stories' ? formatReleaseDate(config.date(item)).split(' · ')[0] : formatReleaseDate(config.date(item))));
      for (const item of expected) await expect(cards.locator(`time[datetime="${config.date(item)}"]`).first()).toBeVisible();
      const nav = page.getByRole('navigation', { name: `Phân trang ${config.label}` });
      await expect(nav.locator('[aria-current="page"]')).toHaveText(String(number));
      await expect(nav.getByLabel('Trang trước')).toHaveAttribute(number === 1 ? 'aria-disabled' : 'href', number === 1 ? 'true' : /page=/);
      const links = await cards.locator('a[href]').evaluateAll(links => links.map(a => a.href));
      for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
    }
    for (const [input, result] of [['-8', 1], ['bad', 1], ['0', 1], ['2.7', 2], ['99999', pages]]) {
      await page.goto(`${path}?page=${input}&keep=yes`);
      await expect(page).toHaveURL(new RegExp(`page=${result}&keep=yes$`));
    }
    await page.goto(`${path}?page=1&keep=yes`);
    const nav = page.getByRole('navigation', { name: `Phân trang ${config.label}` });
    await nav.getByLabel('Trang sau').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/page=2&keep=yes$/);
    await expect(page.locator(config.list)).toBeFocused();
    expect(await page.locator(config.list).evaluate(el => el.getBoundingClientRect().top)).toBeLessThan(150);
    await page.goBack();
    await expect(nav.locator('[aria-current="page"]')).toHaveText('1');
    await page.goForward();
    await expect(nav.locator('[aria-current="page"]')).toHaveText('2');
    const search = page.locator('input[type="search"]');
    const title = ordered[0].title ?? ordered[0].tieuDe;
    await search.fill(title);
    // L2-P1-13: từ khóa tìm kiếm nằm trong URL (param q) để link trang giữ
    // nguyên khung nhìn; gõ chỉ thay URL hiện tại, không thêm history.
    await expect(page).toHaveURL(/page=1&keep=yes(&q=[^&]*)?$/);
    await expect(page.locator(`${config.list} > li`)).toHaveCount(1);
    await expect(nav).toBeHidden();
    await search.fill('zzzzkhongtontai');
    await expect(page.locator(`${config.list} > li`)).toHaveCount(0);
    await expect(page.locator('.catalog-results')).toContainText(`0 ${config.label}`);
    await expect(nav).toBeHidden();
  });

  for (const width of [390, 1440]) for (const theme of ['light', 'dark']) {
    test(`${name}: pixels ${width} ${theme}, AA, overflow, spacing`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.addInitScript(theme => localStorage.setItem('tobirift-theme', theme), theme);
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(path);
      await expect(page.locator('.catalog-results')).toBeVisible();
      await expect(page.locator('h1')).not.toHaveText(/\.$/);
      await page.evaluate(() => document.fonts.ready);
      await page.addScriptTag({ content: axe });
      const violations = await page.evaluate(async () => (await axe.run(document.querySelector('main'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations);
      expect(violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      const nav = page.locator('.catalog-pagination');
      for (const target of await nav.locator('a[href]').all()) {
        const bounds = await target.boundingBox();
        expect(bounds.width).toBeGreaterThanOrEqual(44);
        expect(bounds.height).toBeGreaterThanOrEqual(44);
      }
      const rects = await page.locator('main ul > li').evaluateAll(items => items.map(item => { const r = item.getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height }; }));
      for (const rect of rects) expect(rect.width).toBeGreaterThan(100);
      if (name === 'stories') {
        expect(new Set(rects.map(r => r.height)).size).toBe(1);
        expect(new Set(rects.map(r => r.x)).size).toBe(width === 390 ? 1 : 2);
        for (const card of await page.locator('.story-card').all()) {
          const geometry = await card.evaluate(c => {
            const cover = c.querySelector('.story-card-cover').getBoundingClientRect();
            const facts = c.querySelector('.story-card-facts').getBoundingClientRect();
            return { ratio: cover.width / cover.height, bottom: cover.bottom - facts.bottom };
          });
          expect(geometry.ratio).toBeCloseTo(2 / 3, 2);
          expect(Math.abs(geometry.bottom)).toBeLessThanOrEqual(1);
          await expect(card.locator('a')).toHaveCount(1);
          await expect(card.locator('.button')).toHaveCount(0);
        }
      }
      mkdirSync(evidence, { recursive: true });
      await page.screenshot({ path: resolve(evidence, `${name}-${width}-${theme}.png`), fullPage: true });
      await nav.getByLabel('Trang sau').click();
      await page.screenshot({ path: resolve(evidence, `${name}-${width}-${theme}-page2.png`), fullPage: true });
    });
  }
}

test('new serial joins sorted/paginated list from registry alone', async ({ page }) => {
  const { STORIES } = await importSource('../data/stories.js');
  const source = STORIES[0];
  const fixture = { ...source, id: 'catalog-new-serial', tieuDe: 'Truyện kiểm thử mới', releasedAt: '2030-01-01' };
  await page.route('**/data/stories.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + `\nSTORIES.push(${JSON.stringify(fixture)});` });
  });
  await page.route('**/data/catalog-new-serial/info.js', route => route.fulfill({
    contentType: 'text/javascript', body: readFileSync(resolve(__dirname, `../data/${source.id}/info.js`), 'utf8').replaceAll(source.id, fixture.id),
  }));
  await page.goto('/truyen/');
  await expect(page.locator('#story-grid > li').first()).toHaveAttribute('data-item-id', fixture.id);
  await expect(page.locator('#story-grid > li').first().locator('.release-date')).toHaveText('Ra mắt: 01/01/2030');
  await expect(page.locator('.catalog-results')).toContainText(`${STORIES.length + 1} truyện`);
});

for (const theme of ['light', 'dark']) {
  test(`story status palettes: ${theme} AA, catalog/detail consistency and card alignment`, async ({ page }) => {
    await page.addInitScript(theme => localStorage.setItem('tobirift-theme', theme), theme);
    await page.goto('/truyen/');
    await expect(page.locator('.story-card')).toHaveCount(6);
    const catalog = await page.locator('.story-card').evaluateAll(cards => cards.map(card => {
      const badge = card.querySelector('.badge');
      const style = getComputedStyle(badge);
      const rect = card.getBoundingClientRect();
      const facts = card.querySelector('.story-card-facts').getBoundingClientRect();
      const cover = card.querySelector('.story-card-cover').getBoundingClientRect();
      return { className: badge.className, bg: style.backgroundColor, ink: style.color,
        radius: parseFloat(getComputedStyle(card).borderTopLeftRadius),
        overflow: getComputedStyle(card).overflow, y: rect.y, height: rect.height, factsBottom: facts.bottom, coverBottom: cover.bottom,
        genre: getComputedStyle(card.querySelector('.genre-chip')).backgroundColor,
        href: card.querySelector('a').getAttribute('href') };
    }));
    for (const card of catalog) {
      expect(card.radius).toBeGreaterThanOrEqual(20);
      expect(card.overflow).toBe('hidden');
      expect(card.bg).not.toBe(card.genre);
      expect(Math.abs(card.factsBottom - card.coverBottom)).toBeLessThanOrEqual(1);
      for (const peer of catalog.filter(peer => Math.abs(peer.y - card.y) < 1)) {
        expect(Math.abs(peer.factsBottom - card.factsBottom)).toBeLessThanOrEqual(1);
        expect(Math.abs(peer.height - card.height)).toBeLessThanOrEqual(1);
      }
    }
    const ratios = await page.evaluate(() => {
      const luminance = color => {
        const rgb = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(n => {
          const v = n / 255;
          return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
        });
        return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
      };
      return ['sap-co', 'dang-ra', 'hoan-thanh'].map(status => {
        const badge = document.createElement('span');
        badge.className = `badge badge-${status}`;
        badge.textContent = status;
        document.querySelector('main').append(badge);
        const style = getComputedStyle(badge);
        const bg = style.backgroundColor;
        const a = luminance(style.color), b = luminance(bg);
        badge.remove();
        return { status, bg, ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
      });
    });
    expect(new Set(ratios.map(palette => palette.bg)).size).toBe(3);
    for (const { status, ratio } of ratios) expect(ratio, status).toBeGreaterThanOrEqual(4.5);
    for (const card of catalog.slice(0, 2)) {
      await page.goto(card.href);
      await expect(page.locator('#story-status')).toHaveClass(card.className);
      await expect(page.locator('#story-status')).toHaveCSS('background-color', card.bg);
      await expect(page.locator('#story-status')).toHaveCSS('color', card.ink);
    }
  });
}


test('story cards: whole surface and native keyboard link, intentional failed-cover fallback', async ({ page }) => {
  const { COLLECTIONS } = await importSource('../src/features/catalog/collections.js');
  const { sortedItems } = await importSource('../src/features/catalog/engine.js');
  const config = COLLECTIONS.stories;
  // New serials can fill the newest page before their covers are published.
  const coveredIndex = sortedItems(config).findIndex(story => story.bia);
  expect(coveredIndex).toBeGreaterThanOrEqual(0);
  const catalogURL = `/truyen/?page=${Math.floor(coveredIndex / config.pageSize) + 1}`;
  await page.goto(catalogURL);
  const card = page.locator('.story-card').filter({ has: page.locator('.story-card-cover img') }).first();
  const href = await card.locator('a').getAttribute('href');
  await card.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(async () => {
    const box = await card.boundingBox();
    return box.y >= 0 && box.y + box.height <= page.viewportSize().height;
  }).toBe(true);
  const bounds = await card.boundingBox();
  // The lower right corner is outside the text link and the cover.
  await page.mouse.click(bounds.x + bounds.width - 8, bounds.y + bounds.height - 8);
  await expect(page).toHaveURL(url => url.pathname === href);
  await page.goBack();
  await card.locator('a').focus();
  await expect(card.locator('a')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(url => url.pathname === href);
  await page.route('**/assets/images/covers/**', route => route.abort());
  await page.goto(catalogURL);
  const art = card.locator('.story-card-cover img');
  await art.evaluate(img => img.dispatchEvent(new Event('error')));
  await expect(art).toBeHidden();
  const fallback = art.locator('..').locator('span');
  await expect(fallback).toBeVisible();
  await expect(fallback).toHaveAttribute('aria-label', /Bìa truyện/);
});
