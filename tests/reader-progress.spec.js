const { test, expect } = require('@playwright/test');

const storyProgress = 'tobirift:progress:doi-chong';
const chapterURL = chapter => `/truyen/read.html?story=doi-chong&tap=tap-1&chuong=chuong-${chapter}`;
const scrollY = page => page.evaluate(() => window.scrollY);
const savedProgress = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), storyProgress);
const clockStart = Date.parse('2026-01-01T00:00:00Z');

async function openReader(page, chapter) {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto(chapterURL(chapter));
  await expect(page.locator('#chapter-body > p').first()).toBeVisible();
}

async function openReaderWithPendingRestore(page) {
  await page.addInitScript(({ key, time }) => {
    if (location.pathname !== '/truyen/read.html') return;
    localStorage.setItem(key, JSON.stringify({
      tap: 'tap-1', chuong: 'chuong-1', scrollY: 330, updatedAt: new Date(time - 1).toISOString(),
    }));
    const ready = new Promise(resolve => { window.releaseReaderFonts = resolve; });
    Object.defineProperty(document.fonts, 'ready', { value: ready });
  }, { key: storyProgress, time: clockStart });
  await openReader(page, 1);
  expect(await scrollY(page)).toBe(0);
}

async function wheel(page, delta) {
  await page.bringToFront();
  await page.mouse.move(500, 350);
  await page.mouse.wheel(0, delta);
}

test('delayed position restore never overwrites a newer chapter read in another tab', async ({ page, context }) => {
  await page.clock.install({ time: clockStart });
  await openReaderWithPendingRestore(page);

  const laterTab = await context.newPage();
  await laterTab.clock.setFixedTime(clockStart + 1_000);
  await openReader(laterTab, 2);
  await wheel(laterTab, 450);
  await expect.poll(async () => (await savedProgress(laterTab)).chuong).toBe('chuong-2');
  const newer = await savedProgress(laterTab);
  expect(newer.scrollY).toBeGreaterThan(0);

  await page.bringToFront();
  // The restore occurs after the other tab became the most recent reader.
  await page.clock.setSystemTime(clockStart + 60_000);
  const restoredAt = await page.evaluate(() => new Promise(resolve => {
    addEventListener('scroll', () => resolve(window.scrollY), { once: true });
    window.releaseReaderFonts();
  }));
  expect(restoredAt).toBe(330);
  await page.clock.runFor(600);
  expect(await savedProgress(laterTab)).toEqual(newer);

  // Leaving the older tab cannot save its restored position as a fresh visit.
  await page.goto('/truyen/');
  expect(await savedProgress(laterTab)).toEqual(newer);
});

test('a delayed restore does not move a reader who has already scrolled', async ({ page }) => {
  await openReaderWithPendingRestore(page);
  await wheel(page, 180);
  await expect.poll(async () => (await savedProgress(page)).scrollY).not.toBe(330);
  const position = await scrollY(page);
  expect(position).toBeGreaterThan(0);
  expect(position).not.toBe(330);

  await page.evaluate(() => new Promise(resolve => {
    window.releaseReaderFonts();
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  expect(await scrollY(page)).toBe(position);
  await expect.poll(async () => (await savedProgress(page)).scrollY).toBe(position);
});
