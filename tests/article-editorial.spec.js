const { test, expect } = require('@playwright/test');

test('Bài viết shows the active category in the mobile rail for direct links', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/bai-viet/?cat=Ghi+ch%C3%A9p');
  const rail = page.getByRole('group', { name: 'Chuyên mục' });
  const selected = rail.getByRole('button', { name: 'Ghi chép (1)' });
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Chuyên mục', { exact: true })).toBeVisible();
  await expect.poll(() => selected.evaluate(button => {
    const bounds = button.getBoundingClientRect();
    const rail = button.parentElement.getBoundingClientRect();
    return bounds.left >= rail.left - 1 && bounds.right <= rail.right + 1;
  })).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(page.getByRole('link', { name: 'Tobirift hoạt động thế nào với các tệp tĩnh?', exact: true })).toBeVisible();
});

const sources = [
  ['tin-cong-nghe-cuoi-thang-12', 'https://mistral.ai'],
  ['tin-cong-nghe-giua-thang-12', 'https://www.aboutamazon.com'],
  ['tin-cong-nghe', 'https://darioamodei.com'],
  ['cham-soc-giay-da', 'https://www.crockettandjones.com'],
  ['che-do-toi-dien-thoai', 'https://support.apple.com'],
];

for (const [id, source] of sources) {
  test(`Bài ${id} có nguồn chính đọc được`, async ({ page }) => {
    await page.goto(`/bai-viet/bai-viet.html?bai=${id}`);
    await expect(page.locator(`.article-body a[href^="${source}"]`).first()).toBeVisible();
  });
}

for (const id of ['cham-soc-giay-da', 'che-do-toi-dien-thoai']) {
  test(`Bài ${id} có ảnh đúng ở thẻ và trong bài`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/bai-viet/');
    const card = page.locator(`[data-item-id="${id}"] .article-card`);
    const thumb = card.locator('.article-card-image');
    await expect(thumb).toHaveAttribute('src', `/assets/images/articles/${id}-640.webp`);
    await thumb.scrollIntoViewIfNeeded();
    await expect.poll(() => thumb.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    expect(await card.locator('.article-card-title').evaluate(el => getComputedStyle(el).fontWeight)).toBe('400');
    await card.click();
    const body = page.locator('.article-body');
    await expect(body.locator('figure[data-image-topic]')).toHaveCount(0);
    const figure = body.locator('.article-editorial-figure');
    const image = figure.getByRole('img');
    await expect(image).toHaveAttribute('alt', /\S/);
    await expect(figure.locator('figcaption')).toContainText('Minh họa AI');
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth ? new URL(img.currentSrc).pathname : '')).toBe(`/assets/images/articles/${id}-640.webp`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

const foodSources = [
  ['rua-rau-cu-dung-cach', 'rua rau cu', ['/food/buy-store-serve-safe-food/selecting-and-serving-produce-safely']],
  ['di-cho-cuoi-tuan', 'di cho cuoi tuan', ['/food/buy-store-serve-safe-food/selecting-and-serving-fresh-and-frozen-seafood-safely']],
  ['don-tu-lanh-cuoi-tuan', 'don tu lanh', ['/government/publications/how-to-chill-freeze-and-defrost-food-safely/how-to-chill-freeze-and-defrost-food-safely', '/government/publications/home-food-fact-checker/home-food-fact-checker']],
  ['nau-com-toi-30-phut', 'nau com toi', ['/food-safety-charts/safe-minimum-internal-temperatures', '/government/publications/how-to-chill-freeze-and-defrost-food-safely/how-to-chill-freeze-and-defrost-food-safely']],
];

test('Food article cards show their own thumbnail through category and unaccented search', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/bai-viet/?cat=%C4%90%E1%BB%9Di+s%E1%BB%91ng');
  const search = page.getByRole('searchbox', { name: 'Tìm bài viết' });
  for (const [id, searchText] of foodSources) {
    await search.fill(searchText);
    const thumb = page.locator(`[data-item-id="${id}"] .article-card-image`);
    await expect(thumb).toHaveAttribute('src', `/assets/images/articles/${id}-640.webp`);
    await thumb.scrollIntoViewIfNeeded();
    await expect.poll(() => thumb.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  }
});

for (const [id, , sources] of foodSources) {
  test(`Food article ${id} has checked sources and responsive original art`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/bai-viet/bai-viet.html?bai=${id}`);
    const body = page.locator('.article-body');
    for (const source of sources) {
      await expect(body.locator(`a[href$="${source}"]`).first()).toBeVisible();
    }
    await expect(body.locator('figure[data-image-topic]')).toHaveCount(0);
    const figure = body.locator('.article-editorial-figure');
    const image = figure.getByRole('img');
    await expect(image).toHaveAttribute('alt', /\S/);
    await expect(image).toHaveAttribute('loading', 'lazy');
    await expect(image).toHaveAttribute('srcset', `/assets/images/articles/${id}-640.webp 640w, /assets/images/articles/${id}.webp 1152w`);
    await expect(figure.locator('figcaption')).toContainText('Minh họa AI');
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}

for (const [id, query, sources] of [
  ['sao-luu-tin-nhan-dien-thoai', 'sao luu tin nhan', [
    'https://support.google.com/android/answer/13626960?hl=en',
    'https://support.apple.com/vi-vn/118670',
    'https://support.google.com/android/answer/2819582',
  ]],
  ['dong-bo-anh-dien-thoai', 'dong bo anh dien thoai', [
    'https://support.apple.com/en-us/108782',
    'https://support.google.com/photos/answer/6128858?co=GENIE.Platform%3DAndroid&hl=en',
    'https://support.google.com/photos/answer/6128843?co=GENIE.Platform%3DAndroid&hl=vi',
  ]],
]) {
  test(`Phone data guide ${id} keeps verified references and both image placements`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/bai-viet/?cat=C%C3%B4ng+ngh%E1%BB%87');
    await page.getByRole('searchbox', { name: 'Tìm bài viết' }).fill(query);
    const card = page.locator(`[data-item-id="${id}"] .article-card`);
    const thumb = card.locator('img.article-card-image');
    await expect(thumb).toHaveAttribute('src', `/assets/images/articles/${id}-640.webp`);
    await thumb.scrollIntoViewIfNeeded();
    await expect.poll(() => thumb.evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    await card.click();
    const body = page.locator('.article-body');
    for (const source of sources) await expect(body.locator(`a[href="${source}"]`).first()).toBeVisible();
    const figure = body.locator('.article-editorial-figure');
    const image = figure.getByRole('img');
    await expect(image).toHaveAttribute('alt', /\S/);
    await expect(figure.locator('figcaption')).toContainText('Minh họa AI');
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}

test('unpublished story guide cannot appear in search or by its former URL', async ({ page }) => {
  await page.goto('/bai-viet/?q=theo+doi+truyen+dang+ra');
  await expect(page.locator('.article-library-results')).toContainText('0 bài viết');
  await expect(page.locator('.article-list [data-item-id="theo-doi-truyen-dang-ra"]')).toHaveCount(0);
  await page.goto('/bai-viet/bai-viet.html?bai=theo-doi-truyen-dang-ra');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy bài viết' })).toBeVisible();
  await expect(page.locator('#article-content')).toBeHidden();
  await expect(page.locator('.article-page .back-link')).toHaveAttribute('href', '/bai-viet/');
});

test('unpublished story guide is absent from the static catalog without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('/bai-viet/');
    await expect(page.getByRole('link', { name: 'Cách theo dõi truyện đang ra trên Tobirift', exact: true })).toHaveCount(0);
    await expect(page.locator('noscript a[href*="theo-doi-truyen-dang-ra"]')).toHaveCount(0);
  } finally { await context.close(); }
});

test('Password guidance keeps its legacy URL and explains when to rotate', async ({ page }) => {
  await page.goto('/bai-viet/bai-viet.html?bai=doi-mat-khau-dinh-ky');
  await expect(page.getByRole('heading', { level: 1, name: 'Khi nào cần đổi mật khẩu?' })).toBeVisible();
  const body = page.locator('.article-body');
  await expect(body.getByRole('link', { name: 'NIST', exact: true })).toHaveAttribute('href', 'https://pages.nist.gov/800-63-4/sp800-63b.html');
  await expect(body).toContainText('không yêu cầu đổi mật khẩu theo lịch');
});

test('Automatic app update guidance distinguishes app stores from operating systems', async ({ page }) => {
  await page.goto('/bai-viet/bai-viet.html?bai=tat-tu-dong-cap-nhat-ung-dung');
  const body = page.locator('.article-body');
  await expect(body.getByRole('link', { name: 'Apple', exact: true })).toHaveAttribute('href', 'https://support.apple.com/en-us/102629');
  await expect(body.getByRole('link', { name: 'Google Play', exact: true })).toHaveAttribute('href', 'https://support.google.com/googleplay/answer/113412');
  await expect(body).toContainText('không điều khiển cập nhật iOS hay Android');
});

test('The phone backup guide links to device restore limitations and a separate photo sync guide', async ({ page }) => {
  await page.goto('/bai-viet/bai-viet.html?bai=sao-luu-anh-dien-thoai');
  await expect(page.getByRole('heading', { level: 1, name: 'Sao lưu điện thoại: kiểm tra khôi phục trước khi đổi máy' })).toBeVisible();
  const body = page.locator('.article-body');
  await expect(body.locator('a[href="https://support.apple.com/en-us/108770"]')).toBeVisible();
  await expect(body.locator('a[href="https://support.google.com/android/answer/2819582?hl=en"]')).toBeVisible();
  const sync = body.getByRole('link', { name: 'dọn dung lượng mà không xóa ảnh đã đồng bộ' });
  await expect(sync).toHaveAttribute('href', '/bai-viet/bai-viet.html?bai=dong-bo-anh-dien-thoai');
  await sync.click();
  await expect(page).toHaveURL(/bai=dong-bo-anh-dien-thoai$/);
  await expect(page.locator('.article-body')).toBeVisible();
});

test('Music research and practical lofi guides keep distinct purposes and their published URLs', async ({ page }) => {
  await page.goto('/bai-viet/bai-viet.html?bai=nhac-lofi-tap-trung');
  const title = 'Nhạc nền và tập trung: nghiên cứu nói gì?';
  await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
  const prose = page.locator('.article-body');
  await expect(prose.locator('a[href*="10.1177/0305735610376261"]')).toBeVisible();
  await expect(prose.locator('a[href*="10.1177/20592043221134392"]')).toBeVisible();
  await expect(prose).toContainText('không kiểm định riêng thể loại lofi');
  await prose.getByRole('link', { name: 'Cách thử nhạc lofi khi làm việc', exact: true }).click();
  await expect(page).toHaveURL(/bai=nghe-nhac-lofi-khi-lam-viec$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Cách thử nhạc lofi khi làm việc', exact: true })).toBeVisible();
  await expect(prose.getByRole('link', { name: title, exact: true })).toHaveAttribute('href', '/bai-viet/bai-viet.html?bai=nhac-lofi-tap-trung');
});
