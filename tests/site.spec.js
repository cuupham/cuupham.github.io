const { readdirSync } = require('node:fs');
const { resolve } = require('node:path');
const { test: base, expect } = require('@playwright/test');

const root = resolve(__dirname, '..');
const pages = readdirSync(root, { withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name.endsWith('.html'))
  .map(entry => '/' + entry.name)
  .sort();
const articles = [
  '/bai-viet-tobirift-co-gi.html',
  '/bai-viet-huong-dan-doc-truyen.html',
  '/bai-viet-9-truyen-tren-tobirift.html',
  '/bai-viet-choi-game-tren-tobirift.html',
  '/bai-viet-tobirift-duoc-lam-nhu-the-nao.html',
  '/bai-viet-tan-chung-van-dao.html',
  '/bai-viet-kiep-nay-ta-dung-lai-binh-minh.html',
];
const navigationPages = ['/index.html', '/stories.html', '/games.html', '/bai-viet.html', ...articles];
const overflowTolerance = 1;
const productionOrigin = 'https://cuupham.github.io';
const assetSelector = [
  'img[src]',
  'meta[property="og:image"]',
  'script[src]',
  'link[rel~="stylesheet"][href]',
  'link[rel~="icon"][href]',
  'link[rel~="apple-touch-icon"][href]',
  'link[rel~="preload"][href]',
].join(', ');

const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL).origin;
    await page.route('**/*', async route => {
      const request = route.request();
      if (new URL(request.url()).origin === origin) {
        await route.continue();
      } else {
        await route.abort('blockedbyclient');
      }
    });
    await use(page);
  },
});

function toLocalURL(reference, documentURL, baseURL) {
  const url = new URL(reference, documentURL);
  const localURL = new URL(baseURL);
  if (url.origin !== localURL.origin && url.origin !== productionOrigin) return null;
  localURL.pathname = url.pathname;
  localURL.search = url.search;
  return localURL.href;
}

async function openPage(page, pathname) {
  const response = await page.goto(pathname, { waitUntil: 'load' });
  expect(response?.status(), `GET ${page.url()}`).toBe(200);

  // These pages render data after an asynchronous module import.
  if (pathname === '/stories.html') {
    await expect.soft(page.locator('#story-loading'), page.url()).toBeHidden();
  } else if (pathname.startsWith('/truyen-')) {
    await expect.soft(page.locator('#tap-list > li').first(), page.url()).toBeVisible();
  }
}

async function enterLibrary(page) {
  const gate = page.locator('#welcome');
  const enterButton = gate.locator('.welcome-action button[data-enter]');
  if (await gate.isVisible()) {
    await enterButton.click();
  }
  await expect(gate, page.url()).toBeHidden();
  await expect(page.locator('#library'), page.url()).toBeVisible();
}

test('the welcome gate remembers entry, supports replay, and honors the about link', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPage(page, '/index.html');
  const gate = page.locator('#welcome');
  const seenKey = 'tobirift:welcome-seen';
  const about = page.locator('#ve');
  await expect(gate).toBeVisible();
  await enterLibrary(page);
  expect(await page.evaluate(key => localStorage.getItem(key), seenKey)).toBe('true');

  await page.reload();
  await expect(gate).toBeHidden();
  await page.getByRole('button', { name: 'Xem lại lời chào' }).click();
  await expect(gate).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), seenKey)).toBeNull();

  await page.evaluate(() => { location.hash = '#ve'; });
  await expect(gate).toBeHidden();
  await expect(about).toBeInViewport();
  await page.goto('/bai-viet-tobirift-co-gi.html');
  await page.getByRole('link', { name: 'Mục Về', exact: true }).click();
  await expect(gate).toBeHidden();
  await expect(about).toBeInViewport();
});

async function expectLocalFiles(request, urls, source) {
  const failures = [];
  for (const url of new Set(urls)) {
    const response = await request.get(url, { maxRedirects: 0 });
    if (response.status() !== 200) {
      failures.push(`GET ${url} returned ${response.status()} ${response.statusText()}`);
    }
    await response.dispose();
  }
  expect(failures, `Local files referenced by ${source}`).toEqual([]);
}

for (const pathname of pages) {
  test(`${pathname} returns HTTP 200`, async ({ request, baseURL }) => {
    const url = new URL(pathname, baseURL).href;
    const response = await request.get(url, { maxRedirects: 0 });
    expect(response.status(), `GET ${url}`).toBe(200);
  });

  test(`${pathname} has no runtime errors or failed requests`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
    page.on('console', message => {
      if (message.type() === 'error') {
        errors.push(`console error at ${message.location().url || page.url()}: ${message.text()}`);
      }
    });
    page.on('requestfailed', request => {
      errors.push(`requestfailed: ${request.method()} ${request.url()}: ${request.failure().errorText}`);
    });
    page.on('response', response => {
      if (response.status() >= 400) {
        errors.push(`HTTP error: ${response.url()}: ${response.status()} ${response.statusText()}`);
      }
    });

    await openPage(page, pathname);
    if (pathname === '/index.html') await enterLibrary(page);
    await page.evaluate(async () => {
      // Exercise lazy images without scrolling; decode waits for image requests to finish.
      await Promise.all(Array.from(document.images, async image => {
        image.loading = 'eager';
        await image.decode().catch(() => {});
      }));
      await document.fonts.ready;
    });
    expect(errors, `Browser errors at ${page.url()}`).toEqual([]);
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    test(`${pathname} fits ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openPage(page, pathname);

      async function checkWidth(state) {
        const { scrollWidth, innerWidth } = await page.evaluate(async () => {
          await document.fonts.ready;
          return { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth };
        });
        expect.soft(
          scrollWidth,
          `${page.url()} (${state}): scrollWidth=${scrollWidth}px, innerWidth=${innerWidth}px, tolerance=${overflowTolerance}px`,
        ).toBeLessThanOrEqual(innerWidth + overflowTolerance);
      }

      if (pathname === '/index.html') {
        await checkWidth('welcome');
        await enterLibrary(page);
      }
      await checkWidth('page content');
    });
  }

  test(`${pathname} references existing local assets`, async ({ page, request, baseURL }) => {
    await openPage(page, pathname);
    if (pathname === '/index.html') await enterLibrary(page);
    const references = await page.evaluate(async selector => {
      const html = await (await fetch(location.href)).text();
      const source = new DOMParser().parseFromString(html, 'text/html');
      // The original markup retains references that onerror handlers may remove.
      return [source, document].flatMap(root => Array.from(root.querySelectorAll(selector), element =>
        element.getAttribute('src') ?? element.getAttribute('content') ?? element.getAttribute('href'),
      ));
    }, assetSelector);
    const documentURL = await page.evaluate(() => document.baseURI);
    const urls = references.map(reference => toLocalURL(reference, documentURL, baseURL)).filter(Boolean);
    expect(urls.length, `Local asset references on ${page.url()}`).toBeGreaterThan(0);
    await expectLocalFiles(request, urls, page.url());
  });
}

for (const pathname of navigationPages) {
  test(`${pathname} internal links resolve`, async ({ page, request, baseURL }) => {
    await openPage(page, pathname);
    if (pathname === '/index.html') await enterLibrary(page);
    const anchors = await page.locator('a[href]').evaluateAll(links => links.map(link => link.href));
    const urls = anchors.map(href => toLocalURL(href, page.url(), baseURL)).filter(Boolean);
    expect(urls.length, `Internal links on ${page.url()}`).toBeGreaterThan(0);
    await expectLocalFiles(request, urls, page.url());
  });
}

test('/index.html theme toggle switches both ways and persists', async ({ page }) => {
  await openPage(page, '/index.html');
  await enterLibrary(page);
  const toggle = page.locator('.theme-toggle');
  const rootElement = page.locator('html');
  const startingTheme = (await rootElement.getAttribute('data-theme')) || 'light';
  const nextTheme = startingTheme === 'dark' ? 'light' : 'dark';

  for (const theme of [nextTheme, startingTheme]) {
    await toggle.click();
    await expect(rootElement, page.url()).toHaveAttribute('data-theme', theme);
    expect(await page.evaluate(() => localStorage.getItem('tobirift-theme')), page.url()).toBe(theme);
  }
  await page.reload();
  await expect(rootElement, page.url()).toHaveAttribute('data-theme', startingTheme);
});

test('/bai-viet.html lists links to all seven articles', async ({ page, request, baseURL }) => {
  await openPage(page, '/bai-viet.html');
  const hrefs = await page.locator('.article-list a[href]').evaluateAll(links => links.map(link => link.href));
  const urls = hrefs.map(href => toLocalURL(href, page.url(), baseURL)).filter(Boolean);
  const expected = articles.map(pathname => new URL(pathname, baseURL).href);
  expect(urls, `Article list at ${page.url()}`).toEqual(expect.arrayContaining(expected));
  await expectLocalFiles(request, expected, page.url());
});

test('legacy story URLs advertise the same canonical pages and covers as the registry', async ({ page }) => {
  const { STORIES } = await import('../data/stories.js');
  for (const story of STORIES) {
    await openPage(page, `/story.html?id=${story.id}`);
    await expect(page.locator('#story-title')).toHaveText(story.tieuDe);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${productionOrigin}/${story.trangChiTiet}`);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${productionOrigin}/${story.bia}`);
    const srcset = await page.locator('#story-hero .story-cover-img').getAttribute('srcset');
    expect(srcset).toContain(`assets/images/covers/${story.id}-512.webp 512w`);
  }
});

test.describe('the static article list', () => {
  test.use({ javaScriptEnabled: false });

  test('matches the registry in display order without JavaScript', async ({ page }) => {
    const { ARTICLES } = await import('../data/articles.js');
    await openPage(page, '/bai-viet.html');
    const cards = await page.locator('.article-list .article-card').evaluateAll(links =>
      links.map(link => ({
        href: link.getAttribute('href'),
        title: link.querySelector('.article-card-title').textContent.trim(),
        date: link.querySelector('time').dateTime,
        category: link.querySelector('.article-card-meta').textContent.split(' · ')[1].trim(),
        excerpt: link.querySelector('.article-card-excerpt').textContent.trim(),
      })));
    expect(cards).toHaveLength(7);
    expect(cards).toEqual(ARTICLES.map(({ href, title, date, category, excerpt }) =>
      ({ href, title, date, category, excerpt })));
  });
});
