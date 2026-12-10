const { test, expect } = require('@playwright/test');
const importSource = require('./import-source.js');

for (const width of [390, 1440]) {
  test(`story banners use canonical responsive assets at ${width}px`, async ({ page, request }) => {
    test.setTimeout(90_000);
    const { STORIES } = await importSource('../data/stories.js');
    const withBanner = STORIES.filter(story => story.anhDauTrang);
    expect(withBanner.length).toBeGreaterThanOrEqual(18);
    await page.setViewportSize({ width, height: 900 });
    for (const story of withBanner) {
      const art = story.anhDauTrang;
      const result = await page.goto('/' + story.trangChiTiet);
      expect(result.ok()).toBe(true);
      const banner = page.locator('#story-content > .novel-artwork');
      const image = banner.locator('img');
      const action = page.locator('#link-doc-dau');
      await expect(action).toBeVisible();
      await expect(image).toBeVisible();
      await expect(image).toHaveAttribute('alt', art.alt);
      await expect(image).toHaveAttribute('width', String(art.width));
      const variant = width === 390 ? art.variants[0] : art;
      await expect.poll(async () => image.evaluate(im => im.complete && im.naturalWidth > 0 ? new URL(im.currentSrc).pathname : null))
        .toBe('/' + variant.path);
      const response = await request.get('/' + variant.path);
      expect(response.ok()).toBe(true);
      expect(response.headers()['content-type']).toMatch(/^image\/webp\b/);
      const [bannerBox, actionBox] = await Promise.all([banner.boundingBox(), action.boundingBox()]);
      if (width === 390) expect(bannerBox.y).toBeGreaterThan(actionBox.y + actionBox.height);
      else expect(bannerBox.y + bannerBox.height).toBeLessThanOrEqual(actionBox.y);
    }
  });
}

const chapterOne = [
  'ho-khau-cua-nguoi-chua-sinh',
  'ga-cuoi-khong-co-trai-dat',
  'bao-tang-nhung-vat-chua-tung-co',
  'benh-an-cua-nhung-nguoi-khoe-manh',
  'buu-cuc-cua-ngay-mai-da-huy',
  'lang-khong-duoc-goi-ten-nguoi-chet',
  'mua-mua-duoc-dau-gia',
  'trieu-dinh-duoi-mai-cho',
];
const illustrated = [
  ...chapterOne.map(id => [id, 1]),
  ['ho-khau-cua-nguoi-chua-sinh', 2],
  ['ga-cuoi-khong-co-trai-dat', 2],
  ['bao-tang-nhung-vat-chua-tung-co', 2],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 2],
  ['buu-cuc-cua-ngay-mai-da-huy', 2],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 2],
  ['mua-mua-duoc-dau-gia', 2],
  ['trieu-dinh-duoi-mai-cho', 2],
  ['bao-tang-nhung-vat-chua-tung-co', 3],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 3],
  ['ho-khau-cua-nguoi-chua-sinh', 3],
  ['ga-cuoi-khong-co-trai-dat', 3],
  ['buu-cuc-cua-ngay-mai-da-huy', 3],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 3],
  ['mua-mua-duoc-dau-gia', 3],
  ['trieu-dinh-duoi-mai-cho', 3],
  ['bao-tang-nhung-vat-chua-tung-co', 4],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 4],
  ['ho-khau-cua-nguoi-chua-sinh', 4],
  ['ga-cuoi-khong-co-trai-dat', 4],
  ['buu-cuc-cua-ngay-mai-da-huy', 4],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 4],
  ['mua-mua-duoc-dau-gia', 4],
  ['trieu-dinh-duoi-mai-cho', 4],
  ['bao-tang-nhung-vat-chua-tung-co', 5],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 5],
  ['ho-khau-cua-nguoi-chua-sinh', 5],
  ['ga-cuoi-khong-co-trai-dat', 5],
  ['buu-cuc-cua-ngay-mai-da-huy', 5],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 5],
  ['mua-mua-duoc-dau-gia', 5],
  ['trieu-dinh-duoi-mai-cho', 5],
  ['bao-tang-nhung-vat-chua-tung-co', 6],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 6],
  ['ho-khau-cua-nguoi-chua-sinh', 6],
  ['ga-cuoi-khong-co-trai-dat', 6],
  ['buu-cuc-cua-ngay-mai-da-huy', 6],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 6],
  ['mua-mua-duoc-dau-gia', 6],
  ['trieu-dinh-duoi-mai-cho', 6],
  ['bao-tang-nhung-vat-chua-tung-co', 7],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 7],
  ['ho-khau-cua-nguoi-chua-sinh', 7],
  ['ga-cuoi-khong-co-trai-dat', 7],
  ['buu-cuc-cua-ngay-mai-da-huy', 7],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 7],
  ['mua-mua-duoc-dau-gia', 7],
  ['trieu-dinh-duoi-mai-cho', 7],
  ['bao-tang-nhung-vat-chua-tung-co', 8],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 8],
  ['ho-khau-cua-nguoi-chua-sinh', 8],
  ['ga-cuoi-khong-co-trai-dat', 8],
  ['buu-cuc-cua-ngay-mai-da-huy', 8],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 8],
  ['mua-mua-duoc-dau-gia', 8],
  ['trieu-dinh-duoi-mai-cho', 8],
  ['bao-tang-nhung-vat-chua-tung-co', 9],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 9],
  ['ho-khau-cua-nguoi-chua-sinh', 9],
  ['ga-cuoi-khong-co-trai-dat', 9],
  ['buu-cuc-cua-ngay-mai-da-huy', 9],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 9],
  ['mua-mua-duoc-dau-gia', 9],
  ['trieu-dinh-duoi-mai-cho', 9],
  ['bao-tang-nhung-vat-chua-tung-co', 10],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 10],
  ['ho-khau-cua-nguoi-chua-sinh', 10],
  ['ga-cuoi-khong-co-trai-dat', 10],
  ['buu-cuc-cua-ngay-mai-da-huy', 10],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 10],
  ['mua-mua-duoc-dau-gia', 10],
  ['trieu-dinh-duoi-mai-cho', 10],
  ['bao-tang-nhung-vat-chua-tung-co', 11],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 11],
  ['ho-khau-cua-nguoi-chua-sinh', 11],
  ['ga-cuoi-khong-co-trai-dat', 11],
  ['buu-cuc-cua-ngay-mai-da-huy', 11],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 11],
  ['mua-mua-duoc-dau-gia', 11],
  ['trieu-dinh-duoi-mai-cho', 11],
  ['bao-tang-nhung-vat-chua-tung-co', 12],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 12],
  ['ho-khau-cua-nguoi-chua-sinh', 12],
  ['ga-cuoi-khong-co-trai-dat', 12],
  ['buu-cuc-cua-ngay-mai-da-huy', 12],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 12],
  ['mua-mua-duoc-dau-gia', 12],
  ['trieu-dinh-duoi-mai-cho', 12],
  ['bao-tang-nhung-vat-chua-tung-co', 13],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 13],
  ['ho-khau-cua-nguoi-chua-sinh', 13],
  ['ga-cuoi-khong-co-trai-dat', 13],
  ['buu-cuc-cua-ngay-mai-da-huy', 13],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 13],
  ['mua-mua-duoc-dau-gia', 13],
  ['trieu-dinh-duoi-mai-cho', 13],
  ['bao-tang-nhung-vat-chua-tung-co', 14],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 14],
  ['ho-khau-cua-nguoi-chua-sinh', 14],
  ['ga-cuoi-khong-co-trai-dat', 14],
  ['buu-cuc-cua-ngay-mai-da-huy', 14],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 14],
  ['mua-mua-duoc-dau-gia', 14],
  ['trieu-dinh-duoi-mai-cho', 14],
  ['bao-tang-nhung-vat-chua-tung-co', 15],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 15],
  ['ho-khau-cua-nguoi-chua-sinh', 15],
  ['ga-cuoi-khong-co-trai-dat', 15],
  ['buu-cuc-cua-ngay-mai-da-huy', 15],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 15],
  ['mua-mua-duoc-dau-gia', 15],
  ['trieu-dinh-duoi-mai-cho', 15],
  ['bao-tang-nhung-vat-chua-tung-co', 16],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 16],
  ['ho-khau-cua-nguoi-chua-sinh', 16],
  ['ga-cuoi-khong-co-trai-dat', 16],
  ['buu-cuc-cua-ngay-mai-da-huy', 16],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 16],
  ['mua-mua-duoc-dau-gia', 16],
  ['trieu-dinh-duoi-mai-cho', 16],
  ['bao-tang-nhung-vat-chua-tung-co', 17],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 17],
  ['ho-khau-cua-nguoi-chua-sinh', 17],
  ['ga-cuoi-khong-co-trai-dat', 17],
  ['buu-cuc-cua-ngay-mai-da-huy', 17],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 17],
  ['mua-mua-duoc-dau-gia', 17],
  ['trieu-dinh-duoi-mai-cho', 17],
  ['bao-tang-nhung-vat-chua-tung-co', 18],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 18],
  ['ho-khau-cua-nguoi-chua-sinh', 18],
  ['ga-cuoi-khong-co-trai-dat', 18],
  ['buu-cuc-cua-ngay-mai-da-huy', 18],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 18],
  ['mua-mua-duoc-dau-gia', 18],
  ['trieu-dinh-duoi-mai-cho', 18],
  ['bao-tang-nhung-vat-chua-tung-co', 19],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 19],
  ['ho-khau-cua-nguoi-chua-sinh', 19],
  ['ga-cuoi-khong-co-trai-dat', 19],
  ['buu-cuc-cua-ngay-mai-da-huy', 19],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 19],
  ['mua-mua-duoc-dau-gia', 19],
  ['trieu-dinh-duoi-mai-cho', 19],
  ['bao-tang-nhung-vat-chua-tung-co', 20],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 20],
  ['ho-khau-cua-nguoi-chua-sinh', 20],
  ['ga-cuoi-khong-co-trai-dat', 20],
  ['buu-cuc-cua-ngay-mai-da-huy', 20],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 20],
  ['mua-mua-duoc-dau-gia', 20],
  ['trieu-dinh-duoi-mai-cho', 20],
  ['bao-tang-nhung-vat-chua-tung-co', 21],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 21],
  ['ho-khau-cua-nguoi-chua-sinh', 21],
  ['ga-cuoi-khong-co-trai-dat', 21],
  ['buu-cuc-cua-ngay-mai-da-huy', 21],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 21],
  ['mua-mua-duoc-dau-gia', 21],
  ['trieu-dinh-duoi-mai-cho', 21],
  ['bao-tang-nhung-vat-chua-tung-co', 22],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 22],
  ['ho-khau-cua-nguoi-chua-sinh', 22],
  ['ga-cuoi-khong-co-trai-dat', 22],
  ['buu-cuc-cua-ngay-mai-da-huy', 22],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 22],
  ['mua-mua-duoc-dau-gia', 22],
  ['trieu-dinh-duoi-mai-cho', 22],
  ['bao-tang-nhung-vat-chua-tung-co', 23],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 23],
  ['ho-khau-cua-nguoi-chua-sinh', 23],
  ['ga-cuoi-khong-co-trai-dat', 23],
  ['buu-cuc-cua-ngay-mai-da-huy', 23],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 23],
  ['mua-mua-duoc-dau-gia', 23],
  ['trieu-dinh-duoi-mai-cho', 23],
  ['bao-tang-nhung-vat-chua-tung-co', 24],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 24],
  ['ho-khau-cua-nguoi-chua-sinh', 24],
  ['ga-cuoi-khong-co-trai-dat', 24],
  ['buu-cuc-cua-ngay-mai-da-huy', 24],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 24],
  ['mua-mua-duoc-dau-gia', 24],
  ['trieu-dinh-duoi-mai-cho', 24],
  ['bao-tang-nhung-vat-chua-tung-co', 25],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 25],
  ['ho-khau-cua-nguoi-chua-sinh', 25],
  ['ga-cuoi-khong-co-trai-dat', 25],
  ['buu-cuc-cua-ngay-mai-da-huy', 25],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 25],
  ['mua-mua-duoc-dau-gia', 25],
  ['trieu-dinh-duoi-mai-cho', 25],
  ['bao-tang-nhung-vat-chua-tung-co', 26],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 26],
  ['ho-khau-cua-nguoi-chua-sinh', 26],
  ['ga-cuoi-khong-co-trai-dat', 26],
  ['buu-cuc-cua-ngay-mai-da-huy', 26],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 26],
  ['mua-mua-duoc-dau-gia', 26],
  ['trieu-dinh-duoi-mai-cho', 26],
  ['bao-tang-nhung-vat-chua-tung-co', 27],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 27],
  ['ho-khau-cua-nguoi-chua-sinh', 27],
  ['ga-cuoi-khong-co-trai-dat', 27],
  ['buu-cuc-cua-ngay-mai-da-huy', 27],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 27],
  ['mua-mua-duoc-dau-gia', 27],
  ['trieu-dinh-duoi-mai-cho', 27],
  ['bao-tang-nhung-vat-chua-tung-co', 28],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 28],
  ['ho-khau-cua-nguoi-chua-sinh', 28],
  ['ga-cuoi-khong-co-trai-dat', 28],
  ['buu-cuc-cua-ngay-mai-da-huy', 28],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 28],
  ['mua-mua-duoc-dau-gia', 28],
  ['trieu-dinh-duoi-mai-cho', 28],
  ['bao-tang-nhung-vat-chua-tung-co', 29],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 29],
  ['ho-khau-cua-nguoi-chua-sinh', 29],
  ['ga-cuoi-khong-co-trai-dat', 29],
  ['buu-cuc-cua-ngay-mai-da-huy', 29],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 29],
  ['mua-mua-duoc-dau-gia', 29],
  ['trieu-dinh-duoi-mai-cho', 29],
  ['bao-tang-nhung-vat-chua-tung-co', 30],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 30],
  ['ho-khau-cua-nguoi-chua-sinh', 30],
  ['ga-cuoi-khong-co-trai-dat', 30],
  ['buu-cuc-cua-ngay-mai-da-huy', 30],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 30],
  ['mua-mua-duoc-dau-gia', 30],
  ['trieu-dinh-duoi-mai-cho', 30],
  ['bao-tang-nhung-vat-chua-tung-co', 31, 'tap-2'],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 31, 'tap-2'],
  ['ho-khau-cua-nguoi-chua-sinh', 31, 'tap-2'],
  ['ga-cuoi-khong-co-trai-dat', 31, 'tap-2'],
  ['buu-cuc-cua-ngay-mai-da-huy', 31, 'tap-2'],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 31, 'tap-2'],
  ['mua-mua-duoc-dau-gia', 31, 'tap-2'],
  ['trieu-dinh-duoi-mai-cho', 31, 'tap-2'],
  ['bao-tang-nhung-vat-chua-tung-co', 32, 'tap-2'],
  ['benh-an-cua-nhung-nguoi-khoe-manh', 32, 'tap-2'],
  ['ho-khau-cua-nguoi-chua-sinh', 32, 'tap-2'],
  ['ga-cuoi-khong-co-trai-dat', 32, 'tap-2'],
  ['buu-cuc-cua-ngay-mai-da-huy', 32, 'tap-2'],
  ['lang-khong-duoc-goi-ten-nguoi-chet', 32, 'tap-2'],
  ['mua-mua-duoc-dau-gia', 32, 'tap-2'],
  ['trieu-dinh-duoi-mai-cho', 32, 'tap-2'],
];
for (const [id, chapter, tap = 'tap-1'] of illustrated) {
  test(`chapter ${chapter} art for ${id} follows the verified scene and loads the mobile image`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { CHUONG } = await importSource(`../data/${id}/${tap}/chuong-${chapter}.js`);
    const art = CHUONG.minhHoa;
    await page.goto(`/truyen/read.html?story=${id}&tap=${tap}&chuong=chuong-${chapter}`);
    const body = page.locator('#chapter-body');
    const image = body.locator('.novel-artwork img');
    await expect(image).toHaveAttribute('alt', art.alt);
    // Above-the-fold illustrations load eagerly; later scenes stay lazy.
    // Check the initial layout before scrolling to trigger a deferred image.
    const initiallyVisible = await image.evaluate(im =>
      im.parentElement.getBoundingClientRect().top < window.innerHeight
    );
    await expect(image).toHaveAttribute('loading', initiallyVisible ? 'eager' : 'lazy');
    expect(await image.evaluate(im => {
      let count = 0;
      for (let node = im.parentElement.previousElementSibling; node; node = node.previousElementSibling) {
        if (node.tagName === 'P') count++;
      }
      return count;
    })).toBe(art.sauDoan);
    await image.scrollIntoViewIfNeeded();
    await expect.poll(async () => image.evaluate(im => im.complete && im.naturalWidth > 0 ? new URL(im.currentSrc).pathname : null))
      .toBe('/' + art.variants[0].path);
  });
}
