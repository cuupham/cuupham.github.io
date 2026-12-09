const { test, expect } = require('@playwright/test');

test('story filters reset on Back and restore on Forward', async ({ page }) => {
  await page.goto('/truyen/');
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  const status = page.locator('#loc-trang-thai');
  const genre = page.locator('#loc-the-loai');
  const search = page.locator('#tim-ten');
  await status.selectOption('hoan-thanh');
  const firstMatch = await page.locator('#story-grid > li h2 a').first().textContent();
  await search.fill(firstMatch.trim());
  await expect(page.locator('#story-grid > li')).toHaveCount(1);
  await page.goBack();
  await expect(status).toHaveValue('tat-ca');
  await expect(genre).toHaveValue('tat-ca');
  await expect(search).toHaveValue('');
  await expect(page).toHaveURL(url => !url.searchParams.has('trang-thai') && !url.searchParams.has('q'));
  await page.goForward();
  await expect(status).toHaveValue('hoan-thanh');
  await expect(search).toHaveValue(firstMatch.trim());
});

test('story details read one progress snapshot and keep chapter marks', async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'tobirift:read:doi-chong';
    localStorage.setItem(key, JSON.stringify(['tap-1/chuong-1', 'tap-1/chuong-2']));
    const getItem = Storage.prototype.getItem;
    window.chapterSnapshotCount = 0;
    Storage.prototype.getItem = function(name) {
      if (name === key) window.chapterSnapshotCount++;
      return getItem.call(this, name);
    };
  });
  await page.goto('/truyen/doi-chong.html');
  const links = page.locator('#tap-list a');
  await expect(links.nth(1).locator('.da-doc')).toHaveText('✓ Đã đọc');
  await expect(links.nth(0).locator('.da-doc')).toHaveText('✓ Đã đọc');
  await expect(page.locator('#tap-list .da-doc')).toHaveCount(2);
  expect(await page.evaluate(() => window.chapterSnapshotCount)).toBe(1);
});

test('a restored story detail adopts the reader theme without another storage write or lost focus', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/truyen/trieu-dinh-duoi-mai-cho.html');
  const title = page.getByRole('heading', { name: 'Triều Đình Dưới Mái Chợ', exact: true });
  await expect(title).toBeVisible();
  const root = page.locator('html');
  const toggle = page.locator('.theme-toggle');
  const read = page.getByRole('link', { name: 'Đọc chương 1 →', exact: true });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await read.focus();
  const restore = (saved, persisted) => page.evaluate(({ saved, persisted }) => {
    const key = 'tobirift-theme';
    if (saved === null) localStorage.removeItem(key);
    else localStorage.setItem(key, saved);
    const originalSetItem = Storage.prototype.setItem;
    let writes = 0;
    Storage.prototype.setItem = function(name, value) {
      if (name === key) writes++;
      return originalSetItem.call(this, name, value);
    };
    try {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted }));
    } finally {
      Storage.prototype.setItem = originalSetItem;
    }
    return writes;
  }, { saved, persisted });

  // Simulate a retained document; normal fresh loads read theme in the HTML head.
  expect(await restore('dark', false)).toBe(0);
  await expect(root).toHaveAttribute('data-theme', 'light');
  expect(await restore('dark', true)).toBe(0);
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(toggle).toHaveAccessibleName('Chuyển sang giao diện sáng');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle.locator('.theme-toggle-icon')).toHaveText('☀');
  await expect(read).toBeFocused();

  for (const bad of [null, 'constructor']) {
    expect(await restore(bad, true)).toBe(0);
    await expect(root).toHaveAttribute('data-theme', 'dark');
  }
  expect(await restore('light', true)).toBe(0);
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(toggle).toHaveAccessibleName('Chuyển sang giao diện tối');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(read).toBeFocused();
});

test('story details return to the same filtered library view', async ({ page }) => {
  await page.goto('/truyen/');
  await expect(page.locator('html')).toHaveAttribute('data-catalog-mounted', 'true');
  await page.locator('#tim-ten').fill('lang khong duoc goi ten');
  const first = page.locator('#story-grid h2 a');
  await expect(first).toHaveCount(1);
  await first.click();
  await expect(page.getByRole('heading', { name: 'Làng Không Được Gọi Tên Người Chết' })).toBeVisible();
  await page.getByRole('link', { name: '← Kho truyện' }).click();
  await expect(page.locator('#tim-ten')).toHaveValue('lang khong duoc goi ten');
  await expect(first).toHaveCount(1);
});

test('article details preserve library sort and search when returning', async ({ page }) => {
  await page.goto('/bai-viet/');
  await expect(page.locator('.article-library-controls')).toBeVisible();
  await page.locator('#article-sort').selectOption('title');
  await page.locator('#article-search').fill('choi sudoku');
  const article = page.locator('.article-card[href*="bai=choi-sudoku-tren-tobirift"]');
  await article.click();
  await expect(page.locator('#article-content')).toBeVisible();
  await page.getByRole('link', { name: '← Bài viết' }).click();
  await expect(page.locator('#article-sort')).toHaveValue('title');
  await expect(page.locator('#article-search')).toHaveValue('choi sudoku');
  await expect(article).toBeVisible();
});

for (const width of [390, 1440]) {
  test(`article fragment loads, reloads and omits empty illustration at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/bai-viet/bai-viet.html?bai=choi-sudoku-tren-tobirift#ghi-chu-de-loai-theo-cap');
    const target = page.locator('#ghi-chu-de-loai-theo-cap');
    await expect(target).toBeInViewport();
    await expect(page.locator('.article-body .image-slot')).toHaveCount(0);
    await page.reload();
    await expect(target).toBeInViewport();
  });
}
