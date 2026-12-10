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
  test(`article surface ${width} ${theme}: text hierarchy, dates and aligned cards, AA`, async ({ page }) => {
    await page.setViewportSize({width,height:width===390?844:1000});
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.addInitScript(t=>localStorage.setItem('tobirift-theme',t),theme);
    await page.goto('/bai-viet/');
    const cards=page.locator('.articles-page .article-card');
    await expect(cards).toHaveCount(8);
    await aligned(page,'.articles-page .article-card','.article-card-meta');
    for (const card of await cards.all()) {
      await expect(card.locator('.article-card-category')).toBeVisible();
      await expect(card.locator('time')).toBeVisible();
      await expect(card.locator('button, .button')).toHaveCount(0);
      const thumbnail = card.locator('.article-card-image');
      if (await thumbnail.count()) {
        await expect(thumbnail).toHaveAttribute('alt', '');
        await expect(thumbnail).toHaveAttribute('loading', 'lazy');
      }
    }
    await audit(page,'articles',width,theme);
    const first=cards.first(), href=await first.getAttribute('href');
    await first.scrollIntoViewIfNeeded();
    const point = await first.evaluate(card => {
      const rect = card.getBoundingClientRect();
      const x = rect.x + rect.width / 2;
      const y = rect.bottom - 8;
      return { x, y, hit: card.contains(document.elementFromPoint(x, y)) };
    });
    expect(point.hit).toBe(true);
    await page.mouse.click(point.x, point.y);
    await expect(page).toHaveURL(new URL(href, page.url()).href);
  });
}

test('story overview reuses three readable cover images at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/bai-viet/bai-viet.html?bai=9-truyen-tren-tobirift');

  const figure = page.locator('.article-body > .article-cover-figure');
  await expect(figure.locator('figcaption')).toHaveText('Một số bìa truyện trong kho sáng tác Tobirift.');
  const covers = figure.getByRole('img', { name: /^Bìa truyện / });
  await expect(covers).toHaveCount(3);
  await figure.scrollIntoViewIfNeeded();
  await expect.poll(() => covers.evaluateAll(images => images.filter(image =>
    image.complete && image.naturalWidth === 256 && image.naturalHeight === 384).length)).toBe(3);

  for (const cover of await covers.all()) {
    const title = (await cover.getAttribute('alt')).replace(/^Bìa truyện /, '');
    await expect(page.locator('.article-body ul').getByRole('link', { name: title, exact: true })).toHaveCount(1);
  }
  expect(await figure.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(
    await figure.evaluate(element => element.clientWidth));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

for (const [id, height, alt] of [
  ['huong-dan-doc-truyen', 328, /Cài đặt đọc/],
  ['theo-doi-truyen-dang-ra', 320, /Lọc theo trạng thái/],
  ['tim-truyen-theo-the-loai', 328, /Lọc theo thể loại/],
]) {
  test(`article guide renders the ${id} diagram without overflow at 320px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(`/bai-viet/bai-viet.html?bai=${id}`);
    const figure = page.locator('.article-body > .article-guide-figure');
    const figureImage = figure.getByRole('img', { name: alt });
    await expect(figureImage).toHaveAttribute('src', `/assets/images/articles/${id}.svg`);
    await expect(figure.locator('figcaption')).toHaveText(/^Minh họa:/);
    await figure.scrollIntoViewIfNeeded();
    await expect.poll(() => figureImage.evaluate(image => [image.naturalWidth, image.naturalHeight]))
      .toEqual([480, height]);
    const fits = await figureImage.evaluate(image => {
      const width = image.getBoundingClientRect().width;
      return width > 0 && width <= image.parentElement.clientWidth;
    });
    expect(fits).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

for (const theme of ['light', 'dark']) {
  test(`article keyboard focus ring stays inside the desktop TOC in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1363, height: 936 });
    await page.addInitScript(value => localStorage.setItem('tobirift-theme', value), theme);
    await page.goto('/bai-viet/bai-viet.html?bai=theo-doi-truyen-dang-ra');
    const links = page.locator('.article-toc a');
    await links.first().press('Tab');
    const focused = links.nth(1);
    await expect(focused).toBeFocused();
    const ring = await focused.evaluate(element => {
      const style = getComputedStyle(element);
      const width = parseFloat(style.outlineWidth);
      const extent = Math.max(0, width + parseFloat(style.outlineOffset));
      const rail = element.closest('.article-toc');
      const railRect = rail.getBoundingClientRect();
      const linkRect = element.getBoundingClientRect();
      return {
        shown: element.matches(':focus-visible') && style.outlineStyle === 'solid' && width >= 3,
        gutter: railRect.left + rail.clientLeft + rail.clientWidth - linkRect.right - extent,
      };
    });
    expect(ring.shown).toBe(true);
    expect(ring.gutter).toBeGreaterThanOrEqual(-1);
  });
}

test('reader help articles match the current font choices and linked light and dark themes', async ({ page }) => {
  const guide = '/bai-viet/bai-viet.html?bai=huong-dan-doc-truyen';
  await page.goto(guide + '#chinh-trang-doc');
  await expect(page.getByRole('heading', { name: 'Chỉnh trang đọc', exact: true })).toBeInViewport();
  const body = page.locator('article');
  await expect(body).toContainText('16, 18, 20, 22 hoặc 24 px');
  await expect(body).toContainText('màn hình hẹp mặc định 20 px, màn hình rộng 24 px');
  await expect(body).toContainText('chọn Đen để chuyển sang giao diện tối');
  await expect(body).toContainText('chọn Trắng hoặc Sepia để chuyển sang giao diện sáng');
  await expect(body).toContainText('Không cần cuộn lên đầu trang');
  await expect(body).toContainText('Nếu chưa chọn nền sáng, trang dùng Sepia.');
  await expect(body.locator('img[src="/assets/images/articles/huong-dan-doc-truyen.svg"]')).toBeVisible();

  await page.goto('/bai-viet/bai-viet.html?bai=tobirift-duoc-lam-nhu-the-nao');
  await expect(body).toContainText('giao diện tối dùng nền Đen');
  await expect(body).toContainText('giao diện sáng khôi phục Trắng hoặc Sepia đã chọn gần nhất');
  await expect(body).not.toContainText('cho tới khi bạn chọn nền đọc riêng');
});

test('legacy reader guide preserves a section bookmark without accepting a different article id', async ({ page }) => {
  await page.goto('/bai-viet-huong-dan-doc-truyen.html?bai=theo-doi-truyen-dang-ra#chinh-trang-doc');
  await expect(page).toHaveURL(/\/bai-viet\/bai-viet\.html\?bai=huong-dan-doc-truyen#chinh-trang-doc$/);
  await expect(page.getByRole('heading', { name: 'Chỉnh trang đọc', exact: true })).toBeInViewport();
});

test('bare legacy reader guide still opens the canonical article', async ({ page }) => {
  await page.goto('/bai-viet-huong-dan-doc-truyen.html');
  await expect(page).toHaveURL(/\/bai-viet\/bai-viet\.html\?bai=huong-dan-doc-truyen$/);
  await expect(page.locator('#article-title')).toHaveText('Đọc truyện trên Tobirift: chọn truyện và chỉnh trang đọc');
});

for (const [width, theme] of [[1440, 'dark'], [320, 'light']]) {
  test(`article category chips are raised, keyboard operable and fit at ${width} ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.addInitScript(value => localStorage.setItem('tobirift-theme', value), theme);
    await page.goto('/bai-viet/');

    // Buttons are scoped to the filter container, not the article cards.
    const controls = page.locator('.article-library-filters');
    const allChip = controls.getByRole('button', { name: /^Tất cả/ });
    const guideChip = controls.getByRole('button', { name: /^Hướng dẫn dùng web/ });
    await expect(allChip).toHaveAttribute('aria-pressed', 'true');
    const style = chip => chip.evaluate(el => {
      const s = getComputedStyle(el);
      return { shadow: s.boxShadow, face: s.backgroundImage, height: el.getBoundingClientRect().height };
    });
    const idle = await style(guideChip);
    expect(idle.shadow).not.toBe('none');
    expect(idle.face).toContain('linear-gradient');
    expect(idle.height).toBeGreaterThanOrEqual(44);

    await guideChip.press('Space');
    await expect(guideChip).toBeFocused();
    await expect(guideChip).toHaveAttribute('aria-pressed', 'true');
    await expect(allChip).toHaveAttribute('aria-pressed', 'false');
    await expect(controls.locator('button[aria-pressed="true"]')).toHaveCount(1);
    await expect(page.locator('.article-library-results')).toContainText('7 bài viết');
    expect((await style(guideChip)).face).not.toEqual(idle.face);
    expect(await guideChip.evaluate(el => el.matches(':focus-visible'))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('article TOC follows fast forward and reverse scroll jumps', async ({ page }) => {
  await page.setViewportSize({ width: 1363, height: 936 });
  await page.goto('/bai-viet/bai-viet.html?bai=theo-doi-truyen-dang-ra');
  const toc = page.getByRole('navigation', { name: 'Mục lục bài viết' });
  await expect(toc.getByRole('link')).toHaveCount(5);
  const active = toc.locator('a[aria-current="true"]');
  await expect(active).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);

  async function jumpToHeading(id) {
    await page.locator(`#${id}`).evaluate(heading => {
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const margin = parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
      scrollTo({ top: scrollY + heading.getBoundingClientRect().top - padding - margin + 20, behavior: 'instant' });
    });
    await expect(active).toHaveCount(1);
    await expect(active).toHaveAttribute('href', `#${id}`);
  }

  await jumpToHeading('xem-ngay-va-so-chuong');
  await jumpToHeading('doc-lai-va-chinh-trang-doc');
  await jumpToHeading('xem-ngay-va-so-chuong');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(active).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe('');
});

test('article TOC keeps native fragment navigation and highlights deep links', async ({ page }) => {
  const guide = '/bai-viet/bai-viet.html?bai=theo-doi-truyen-dang-ra';
  await page.setViewportSize({ width: 1363, height: 936 });
  await page.goto(guide + '#doc-lai-va-chinh-trang-doc');
  const toc = page.getByRole('navigation', { name: 'Mục lục bài viết' });
  const active = toc.locator('a[aria-current="true"]');
  await expect(page.locator('#doc-lai-va-chinh-trang-doc')).toBeInViewport();
  await expect(active).toHaveAttribute('href', '#doc-lai-va-chinh-trang-doc');

  await toc.getByRole('link', { name: 'Mở mục lục từ thẻ truyện' }).press('Enter');
  await expect(page).toHaveURL(/#xem-ngay-va-so-chuong$/);
  await expect(active).toHaveAttribute('href', '#xem-ngay-va-so-chuong');

  await page.goBack();
  await expect(page).toHaveURL(/#doc-lai-va-chinh-trang-doc$/);
  await expect(active).toHaveAttribute('href', '#doc-lai-va-chinh-trang-doc');
});
