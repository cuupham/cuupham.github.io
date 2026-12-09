const { test, expect } = require('@playwright/test');

const chapter = '/truyen/read.html?story=trieu-dinh-duoi-mai-cho&tap=tap-1&chuong=chuong-1';
const guide = '/bai-viet/bai-viet.html?bai=theo-doi-truyen-dang-ra';

test('returning to light mode restores the saved reader paper after a font change in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(chapter);
  await expect(page.getByRole('heading', { name: /Chương 1: Cái sạp/ })).toBeVisible();
  const reader = page.locator('#reader');
  await page.getByRole('button', { name: 'Aa', exact: true }).click();
  await page.getByRole('button', { name: 'Trắng', exact: true }).click();
  await expect(reader).toHaveAttribute('data-reader-theme', 'trang');
  await page.getByRole('button', { name: 'Chuyển sang giao diện tối' }).click();
  await expect(reader).toHaveAttribute('data-reader-theme', 'den');
  await page.getByRole('button', { name: 'Aa', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Trắng', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Đen', exact: true }).click();
  await page.getByRole('button', { name: '22px', exact: true }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tobirift:settings'))))
    .toMatchObject({ theme: 'trang', fontSize: 22 });
  await page.reload();
  await expect(reader).toHaveAttribute('data-reader-theme', 'den');
  await page.getByRole('button', { name: 'Chuyển sang giao diện sáng' }).click();
  await expect(reader).toHaveAttribute('data-reader-theme', 'trang');
  await page.getByRole('button', { name: 'Aa', exact: true }).click();
  await expect(page.getByRole('button', { name: '22px', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Trắng', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

for (const [name, value] of [['Trắng', 'trang'], ['Sepia', 'sepia']]) {
  test(`selecting ${name} in dark mode switches to light and saves reader paper`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(chapter);
    const root = page.locator('html');
    const reader = page.locator('#reader');
    await expect(reader).toHaveAttribute('data-reader-theme', 'den');
    await page.getByRole('button', { name: 'Aa', exact: true }).click();
    await page.getByRole('button', { name: '22px', exact: true }).click();
    const option = page.getByRole('button', { name, exact: true });
    await expect(option).toBeEnabled();
    await option.press('Enter');
    await expect(option).toBeFocused();
    await expect(option).toHaveAttribute('aria-pressed', 'true');
    await expect(root).toHaveAttribute('data-theme', 'light');
    await expect(root).toHaveAttribute('data-reader-theme', value);
    await expect(reader).toHaveAttribute('data-reader-theme', value);
    const toggle = page.getByRole('button', { name: 'Chuyển sang giao diện tối' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(root).toHaveAttribute('data-theme', 'light');
    await expect(reader).toHaveAttribute('data-reader-theme', value);
    await page.getByRole('button', { name: 'Aa', exact: true }).click();
    await expect(page.getByRole('button', { name: '22px', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(option).toHaveAttribute('aria-pressed', 'true');
  });
}

test('selecting Đen switches the site to dark and keeps the previous light paper', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(chapter);
  const root = page.locator('html');
  const reader = page.locator('#reader');
  const aa = page.getByRole('button', { name: 'Aa', exact: true });
  await expect(reader).toHaveAttribute('data-reader-theme', 'sepia');
  await aa.click();
  await page.getByRole('button', { name: 'Trắng', exact: true }).click();
  const den = page.getByRole('button', { name: 'Đen', exact: true });
  await den.press('Enter');
  await expect(den).toBeFocused();
  await expect(den).toHaveAttribute('aria-pressed', 'true');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveAttribute('data-reader-theme', 'den');
  await expect(reader).toHaveAttribute('data-reader-theme', 'den');
  const light = page.getByRole('button', { name: 'Chuyển sang giao diện sáng' });
  await expect(light).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(reader).toHaveAttribute('data-reader-theme', 'den');
  await light.click();
  await expect(reader).toHaveAttribute('data-reader-theme', 'trang');
});

test('restored chapter refreshes reading preferences without saving or replacing the focused control', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(chapter);
  const reader = page.locator('#reader');
  const aa = page.getByRole('button', { name: 'Aa', exact: true });
  const paper = page.getByRole('button', { name: 'Sepia', exact: true });
  await aa.click();
  await page.getByRole('button', { name: 'Trắng', exact: true }).click();
  await paper.focus();
  const saved = await page.evaluate(() => {
    const raw = JSON.stringify({ theme: 'sepia', fontSize: 18, lineHeight: 1.9, fontFamily: 'sans' }, null, 2);
    localStorage.setItem('tobirift:settings', raw);
    // CI simulates a document retained by the browser's back/forward cache.
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    return raw;
  });
  await expect(paper).toBeFocused();
  await expect(paper).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '18px', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '1.9', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Sans', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(reader).toHaveAttribute('data-reader-theme', 'sepia');
  await expect(reader).toHaveAttribute('data-reader-font', 'sans');
  await expect.poll(() => reader.evaluate(el => el.style.getPropertyValue('--reader-font-size'))).toBe('18px');
  expect(await page.evaluate(() => localStorage.getItem('tobirift:settings'))).toBe(saved);
  await page.getByRole('button', { name: '22px', exact: true }).click();
  await page.reload();
  await expect(reader).toHaveAttribute('data-reader-theme', 'sepia');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tobirift:settings'))))
    .toEqual({ theme: 'sepia', fontSize: 22, lineHeight: 1.9, fontFamily: 'sans' });
});

test('a stale chapter editing only font size keeps the newer saved light paper', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(chapter);
  await page.getByRole('button', { name: 'Aa', exact: true }).click();
  await page.getByRole('button', { name: 'Trắng', exact: true }).click();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('tobirift:settings'));
    localStorage.setItem('tobirift:settings', JSON.stringify({ ...saved, theme: 'sepia' }));
  });
  await page.getByRole('button', { name: '22px', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sepia', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#reader')).toHaveAttribute('data-reader-theme', 'sepia');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tobirift:settings'))))
    .toMatchObject({ theme: 'sepia', fontSize: 22 });
});

test('light mode falls back to Sepia when legacy reader settings saved Đen', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('tobirift-theme', 'light');
    localStorage.setItem('tobirift:settings', JSON.stringify({ theme: 'den', fontSize: 22 }));
  });
  await page.goto(chapter);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-reader-theme', 'sepia');
  await expect(page.locator('#reader')).toHaveAttribute('data-reader-theme', 'sepia');
  await page.getByRole('button', { name: 'Aa', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sepia', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '22px', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('narrow reader honors explicitly saved 18px settings and retains defaults for a fresh reader', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(chapter);
  const reader = page.locator('#reader');
  await expect(reader).toHaveAttribute('data-reader-theme', 'sepia');
  await expect.poll(() => reader.evaluate(el => el.style.getPropertyValue('--reader-font-size'))).toBe('20px');
  await page.evaluate(() => localStorage.setItem('tobirift:settings', JSON.stringify({
    fontSize: 18, lineHeight: 1.7, fontFamily: 'sans', theme: 'trang',
  })));
  await page.reload();
  await expect(reader).toHaveAttribute('data-reader-theme', 'trang');
  await expect(reader).toHaveAttribute('data-reader-font', 'sans');
  await expect.poll(() => reader.evaluate(el => el.style.getPropertyValue('--reader-font-size'))).toBe('18px');
});

test('ongoing-story guide matches current catalog labels and retains original heading links', async ({ page }) => {
  await page.goto(guide);
  await expect(page.getByRole('heading', { name: 'Cách theo dõi truyện đang ra trên Tobirift' })).toBeVisible();
  await expect(page.locator('article')).toContainText('bấm tên truyện');
  await expect(page.locator('article')).not.toContainText('Cập nhật khung');
  await expect(page.locator('article')).not.toContainText('Làng Không Được Gọi Tên Người Chết');
  await expect(page.locator('#vi-sao-so-ngay-lan-chuong')).toContainText('Nhìn số chương');
  await expect(page.locator('#xem-ngay-va-so-chuong')).toContainText('Mở mục lục');
});

for (const viewport of [{ width: 1363, height: 936 }, { width: 390, height: 844 }]) {
  test(`chapter measure preserves font and full-width art at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => localStorage.setItem('tobirift:settings', JSON.stringify({
      fontSize: 22, lineHeight: 1.7, fontFamily: 'serif', theme: 'sepia',
    })));
    await page.goto('/truyen/read.html?story=doi-chong&tap=tap-1&chuong=chuong-1');
    const body = page.locator('#chapter-body');
    await expect(body.locator(':scope > p').first()).toBeVisible();
    await expect(body.locator(':scope > .novel-artwork')).toHaveCount(1);
    const geometry = await body.evaluate(element => {
      const p = element.querySelector(':scope > p');
      const art = element.querySelector(':scope > .novel-artwork');
      const bounds = element.getBoundingClientRect();
      const prose = p.getBoundingClientRect();
      const style = getComputedStyle(p);
      return {
        body: bounds.width, left: prose.left - bounds.left, right: bounds.right - prose.right,
        prose: prose.width, art: art.getBoundingClientRect().width,
        font: style.fontFamily, size: style.fontSize, leading: parseFloat(style.lineHeight),
        horizontal: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(geometry.font).toContain('Times New Roman');
    expect(geometry.size).toBe('22px');
    expect(geometry.leading).toBeCloseTo(37.4);
    expect(geometry.horizontal).toBe(0);
    expect(geometry.art).toBeCloseTo(geometry.body, 0);
    expect(geometry.left).toBeCloseTo(geometry.right, 0);
    if (viewport.width > 1000) {
      expect(geometry.prose).toBeGreaterThan(600);
      expect(geometry.prose).toBeLessThan(750);
      expect(geometry.body).toBeCloseTo(1100, 0);
    } else {
      expect(geometry.prose).toBeCloseTo(geometry.body, 0);
    }
  });
}

test('narrow Aa panel exposes each option under its named setting group', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/truyen/read.html?story=doi-chong&tap=tap-1');
  await page.getByRole('button', { name: 'Aa', exact: true }).click();
  const panel = page.locator('#reader-settings');
  await expect(panel.getByRole('group')).toHaveCount(4);
  for (const [label, option] of [
    ['Cỡ chữ', '20px'], ['Giãn dòng', '1.7'], ['Font chữ', 'Serif'], ['Nền đọc', 'Sepia'],
  ]) {
    const group = panel.getByRole('group', { name: label, exact: true });
    await expect(group.getByRole('button', { name: option, exact: true })).toBeVisible();
  }
});
