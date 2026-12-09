const { test, expect } = require('@playwright/test');

const importSource = require('./import-source.js');

test('story status picker matches the registry and preserves existing deep links', async ({ page }) => {
  const { TRANG_THAI, TRANG_THAI_LABEL } = await importSource('../data/stories.js');
  const statuses = Object.values(TRANG_THAI);
  await page.goto(`/truyen/?trang-thai=${TRANG_THAI.DANG_RA}&keep=1`);
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  const select = page.locator('#loc-trang-thai');
  expect(await select.locator('option').evaluateAll(options => options.map(({ value, text }) => [value, text])))
    .toEqual([['tat-ca', 'Tất cả trạng thái'], ...statuses.map(value => [value, TRANG_THAI_LABEL[value]])]);
  await expect(select).toHaveValue(TRANG_THAI.DANG_RA);
  await select.selectOption('tat-ca');
  await expect(page).toHaveURL(url => !url.searchParams.has('trang-thai') && url.searchParams.get('keep') === '1');
});

test('story picker uses site colors, and Escape leaves the filter unchanged', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tobirift-theme', 'dark'));
  await page.goto('/truyen/');
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  test.skip(!await page.evaluate(() => CSS.supports('appearance: base-select')
    && CSS.supports('selector(select::picker(select))') && CSS.supports('selector(select:open)')),
  'Browser uses the native fallback picker');
  const select = page.locator('#loc-trang-thai');
  await expect(select).toHaveCSS('appearance', 'base-select');
  await expect(page.locator('#loc-the-loai')).toHaveCSS('appearance', 'base-select');
  await select.press('Space');
  await expect.poll(() => select.evaluate(el => el.matches(':open'))).toBe(true);
  expect(await select.evaluate(el => {
    const picker = getComputedStyle(el, '::picker(select)');
    return picker.backgroundColor === getComputedStyle(el).backgroundColor
      && parseFloat(picker.borderTopLeftRadius) >= 12;
  })).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => select.evaluate(el => el.matches(':open'))).toBe(false);
  await expect(select).toBeFocused();
  await expect(select).toHaveValue('tat-ca');
  await expect(page).toHaveURL(url => !url.searchParams.has('trang-thai'));
  await select.selectOption('hoan-thanh');
  await expect(page).toHaveURL(url => url.searchParams.get('trang-thai') === 'hoan-thanh');

  await page.goto('/bai-viet/');
  await expect(page.locator('#article-sort')).toHaveCSS('appearance', 'base-select');
});

for (const width of [320, 390, 1440, 1560]) {
  test(`story introduction does not strand one word at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 840 });
    await page.goto('/truyen/');
    const lines = await page.locator('.page-head .lede').evaluate(async (element) => {
      await document.fonts.ready;
      const node = element.firstChild;
      const rows = new Map();
      const range = document.createRange();
      for (const word of node.textContent.matchAll(/\S+/g)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const row = Math.round(range.getBoundingClientRect().top);
        rows.set(row, (rows.get(row) ?? 0) + 1);
      }
      return [...rows.values()];
    });
    expect(lines.at(-1)).toBeGreaterThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThanOrEqual(1);
  });
}

test('all three catalog dropdowns use one component, including a control with a new ID', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 920 });
  await page.goto('/truyen/');
  const style = await page.locator('#loc-trang-thai').evaluate(element => {
    const copy = element.cloneNode(true);
    copy.id = 'independent-test-select';
    element.after(copy);

    const appearance = el => {
      const css = getComputedStyle(el);
      return [css.appearance, css.backgroundColor, css.borderTopLeftRadius,
        css.borderTopColor, css.paddingInlineStart, css.minBlockSize];
    };
    const standard = appearance(element);
    const independent = appearance(copy);
    copy.remove();
    return { standard, independent };
  });
  expect(style.independent).toEqual(style.standard);
  await expect(page.locator('select.site-select')).toHaveCount(2);
  await page.goto('/bai-viet/');
  const article = page.locator('select.site-select#article-sort');
  await expect(article).toBeVisible();
  expect(await article.evaluate(el => {
    const css = getComputedStyle(el);
    return [css.appearance, css.backgroundColor, css.borderTopLeftRadius,
      css.borderTopColor, css.paddingInlineStart, css.minBlockSize];
  })).toEqual(style.standard);
});
