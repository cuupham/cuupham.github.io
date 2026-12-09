const importSource = require('./import-source.js');
const { readdirSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test: base, expect } = require('@playwright/test');
const originalArticles = require('./fixtures/articles-original.json');

const root = resolve(__dirname, '..');
const htmlPages = ['', 'truyen', 'bai-viet', 'games'].flatMap(folder =>
  readdirSync(resolve(root, folder), { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.html'))
    .filter(entry => !/<meta\b[^>]*http-equiv="refresh"/i.test(readFileSync(resolve(root, folder, entry.name), 'utf8')))
    .map(entry => {
      if (!folder) return '/' + entry.name;
      return `/${folder}/${entry.name === 'index.html' ? '' : entry.name}`;
    }),
).sort();
const articleTemplate = '/bai-viet/bai-viet.html';
const articleURL = id => `${articleTemplate}?bai=${id}`;
const storyOverviewId = '9-truyen-tren-tobirift';
const articles = originalArticles.map(({ id }) => articleURL(id));
const pages = htmlPages.flatMap(pathname => pathname === articleTemplate ? articles : pathname);
const navigationPages = ['/index.html', '/truyen/', '/games/', '/bai-viet/', ...articles];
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
  await waitForPageContent(page, pathname);
}

async function waitForPageContent(page, pathname) {
  // These pages render data after an asynchronous module import.
  if (pathname === '/truyen/') {
    await expect.soft(page.locator('#story-loading'), page.url()).toBeHidden();
  } else if (pathname.startsWith('/truyen/') && !['/truyen/', '/truyen/story.html', '/truyen/read.html', '/truyen/characters.html'].includes(pathname)) {
    await expect.soft(page.locator('#tap-list > li').first(), page.url()).toBeVisible();
  }
}

async function enterLibrary(page) {
  const gate = page.locator('#welcome');
  // home.js imports data/story-overview.js, whose module evaluation can
  // still be running after `load` fires: both #welcome and #library start
  // `hidden` in the static markup, so a click decided before hydration
  // either never happens or lands on a gate that only appears afterwards.
  // home.js unhides exactly one of the two sections at the end of its
  // evaluation, so wait for that decision.
  await page.waitForFunction(
    () => !document.querySelector('#welcome').hidden || !document.querySelector('#library').hidden,
    null,
    { timeout: 15000 },
  );
  const enterButton = gate.locator('.welcome-action button[data-enter]');
  if (await gate.isVisible()) {
    await enterButton.click();
  }
  await expect(gate, page.url()).toBeHidden();
  await expect(page.locator('#library'), page.url()).toBeVisible();
}

test('the home stat chips match the story, chapter, and article registries', async ({ page }) => {
  const { STORY_OVERVIEW } = await importSource('../data/story-overview.js');
  const { ARTICLES } = await importSource('../data/articles.js');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPage(page, '/index.html#ve');
  await expect(page.locator('.gateway-card[href="/truyen/"] .stat-chip'))
    .toHaveText(`${STORY_OVERVIEW.storyCount} truyện · ${STORY_OVERVIEW.chapterTotal} chương`);
  await expect(page.locator('.gateway-card[href="/bai-viet/"] .stat-chip')).toHaveText(`${ARTICLES.length} bài viết`);
});

test('the welcome gate greets every visit and honors the about link', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPage(page, '/index.html');
  const gate = page.locator('#welcome');
  const seenKey = 'tobirift:welcome-seen';
  const about = page.locator('#ve');
  await expect(gate).toBeVisible();
  await enterLibrary(page);
  expect(await page.evaluate(key => localStorage.getItem(key), seenKey)).toBeNull();

  await page.reload();
  await expect(gate).toBeVisible();
  await enterLibrary(page);
  await expect(page.getByRole('button', { name: 'Xem lại lời chào' })).toHaveCount(0);
  expect(await page.evaluate(key => localStorage.getItem(key), seenKey)).toBeNull();

  await page.evaluate(() => { location.hash = '#ve'; });
  await expect(gate).toBeHidden();
  await expect(about).toBeVisible();
  await expect(page.locator('.gateway-card[href="/truyen/"]')).toBeVisible();
  await expect(about).toBeInViewport();
  await page.goto(articleURL('tobirift-co-gi'));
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
  test(`${pathname} loads without errors or horizontal overflow`, async ({ page }) => {
    const isHomePage = pathname === '/index.html';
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

    const response = await page.goto(pathname, { waitUntil: 'load' });
    await test.step('returns HTTP 200', () => {
      expect.soft(response?.status(), `GET ${page.url()}`).toBe(200);
    });
    await waitForPageContent(page, pathname);

    async function checkWidth(viewport, state) {
      await test.step(`fits ${viewport} (${state})`, async () => {
        const { scrollWidth, innerWidth } = await page.evaluate(async () => {
          await document.fonts.ready;
          return { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth };
        });
        expect.soft(
          scrollWidth,
          `${page.url()} (${state}): scrollWidth=${scrollWidth}px, innerWidth=${innerWidth}px, tolerance=${overflowTolerance}px`,
        ).toBeLessThanOrEqual(innerWidth + overflowTolerance);
      });
    }

    if (isHomePage) {
      await checkWidth('desktop 1280x800', 'welcome gate');
      await enterLibrary(page);
    }
    await test.step('has no runtime errors or failed requests', async () => {
      await page.evaluate(async () => {
        // Exercise lazy images without scrolling; decode waits for image requests to finish.
        await Promise.all(Array.from(document.images, async image => {
          image.loading = 'eager';
          await image.decode().catch(() => {});
        }));
        await document.fonts.ready;
      });
      expect.soft(errors, `Browser errors at ${page.url()}`).toEqual([]);
    });

    await checkWidth('desktop 1280x800', 'page content');
    await page.setViewportSize({ width: 390, height: 844 });
    if (isHomePage) {
      await page.reload();
      await expect(page.locator('#welcome')).toBeVisible();
      await checkWidth('mobile 390x844', 'welcome gate');
      await enterLibrary(page);
    }
    await checkWidth('mobile 390x844', 'page content');
  });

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

test('/bai-viet/ paginated list links reach every original article', async ({ page, request, baseURL }) => {
  const { COLLECTIONS } = await importSource('../src/features/catalog/collections.js');
  const config = COLLECTIONS.articles;
  const urls = [];
  for (let number = 1; number <= Math.ceil(config.source.length / config.pageSize); number++) {
    await openPage(page, `/bai-viet/?page=${number}`);
    await expect(page.locator('.catalog-results')).toContainText(`${config.source.length} bài viết`);
    const hrefs = await page.locator('.article-list a[href]').evaluateAll(links => links.map(link => link.href));
    urls.push(...hrefs.map(href => toLocalURL(href, page.url(), baseURL)).filter(Boolean));
  }
  const expected = articles.map(pathname => new URL(pathname, baseURL).href);
  expect(urls).toEqual(expect.arrayContaining(expected));
  await expectLocalFiles(request, expected, page.url());
});

// Regression: a tall [data-reveal] main must reveal on load. With threshold
// 0.15 the /bai-viet/ main (~7900px, ~10% visible) never reached it and the
// whole page stayed at opacity 0.
test('/bai-viet/ main reveals on load despite its height', async ({ page }) => {
  await openPage(page, '/bai-viet/');
  await expect(page.locator('main[data-reveal]')).toHaveClass(/is-visible/);
  // The .reveal fade lasts .5s, so wait for the transition to settle
  // instead of reading opacity mid-fade (flaky under load).
  await expect.poll(async () => page.evaluate(() => getComputedStyle(document.querySelector('main')).opacity)).toBe('1');
});

test('story query URLs advertise the same canonical pages and covers as the registry', async ({ page }) => {
  const { STORIES } = await importSource('../data/stories.js');
  for (const story of STORIES) {
    await openPage(page, `/truyen/story.html?id=${story.id}`);
    await expect(page.locator('#story-title')).toHaveText(story.tieuDe);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${productionOrigin}/${story.trangChiTiet}`);
    if (story.bia) {
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${productionOrigin}/${story.bia}`);
      for (const dimension of ['width', 'height']) {
        if (story.biaMeta?.[dimension]) {
          await expect(page.locator(`meta[property="og:image:${dimension}"]`))
            .toHaveAttribute('content', String(story.biaMeta[dimension]));
        } else {
          await expect(page.locator(`meta[property="og:image:${dimension}"]`)).toHaveCount(0);
        }
      }
      const srcset = await page.locator('#story-hero .story-cover-img').getAttribute('srcset');
      if (story.biaMeta?.variants) {
        expect(srcset).toContain(`/assets/images/covers/${story.id}-512.webp 512w`);
      }
    } else {
      await expect(page.locator('meta[property^="og:image"]')).toHaveCount(0);
      await expect(page.locator('#story-hero .story-cover img')).toHaveCount(0);
      await expect(page.locator('#story-hero .story-cover > span')).toBeVisible();
    }
  }
});

test.describe('the static article list', () => {
  test.use({ javaScriptEnabled: false });

  test('matches the registry in display order without JavaScript', async ({ page }) => {
    const { ARTICLES } = await importSource('../data/articles.js');
    const { STORY_OVERVIEW } = await importSource('../data/story-overview.js');
    await openPage(page, '/bai-viet/');
    const cards = await page.locator('.article-list .article-card').evaluateAll(links =>
      links.map(link => ({
        href: link.getAttribute('href'),
        title: link.querySelector('.article-card-title').textContent.trim(),
        date: link.querySelector('time').dateTime,
        category: link.querySelector('.article-card-meta').textContent.split(' · ')[1].trim(),
        excerpt: link.querySelector('.article-card-excerpt').textContent.trim(),
      })));
    expect(cards).toHaveLength(ARTICLES.length);
    const { sortedItems } = await importSource('../src/features/catalog/engine.js');
    const { COLLECTIONS } = await importSource('../src/features/catalog/collections.js');
    expect(cards).toEqual(sortedItems(COLLECTIONS.articles).map(({ href, title, date, category, excerpt }) =>
      ({ href, title, date, category, excerpt })));
  });
});

const redirects = {
  '/stories.html': '/truyen/',
  '/story.html': '/truyen/story.html',
  '/read.html': '/truyen/read.html',
  '/characters.html': '/truyen/characters.html',
  '/bai-viet.html': '/bai-viet/',
  '/games.html': '/games/',
  ...Object.fromEntries(['snake', 'memory', '2048', 'tetris', 'do-min', 'flappy', 'ban-gach', 'sudoku', 'co-caro', 'dap-chuot', 'simon', 'xay-thap', 'me-cung', 'dua-xe', 'nhay-vuot', 'truot-so', 'nho-so', 'bat-bong', 'doan-chu', 'noi-ba', 'do-vui', 'tinh-nhanh', 'xep-mau', 'oan-tu-ti', 'nem-phi-tieu', 'doan-so', 'tim-chu', 'thap-ha-noi', 'cau-ca', 'o-an-quan', 'tim-diem-khac', 'chat-trai-cay', 'noi-chu', 'nhay-day', 'doan-hinh', 'xep-domino', 'dua-thuyen', 'nho-hinh', 'bat-buom', 'tim-kho-bau', 'ban-bong-bay', 'noi-ong', 'tim-bi-nang', 'phi-ngua', 'noi-sao', 'ban-cung', 'nhay-lo-co', 'dem-nhanh', 'xep-chu', 'hung-sao', 'tim-so-khac', 'nem-bong-ro', 'xep-bong', 'doan-mau', 'dap-bong-bong', 'go-trong', 'go-phim', 'dem-sao', 'xoay-hinh', 'lac-xi-ngau', 'doan-nghe', 'tron-tim', 'chup-anh', 'dao-vang', 'doan-con-vat', 'keo-co', 'hung-mua', 'doan-quoc-gia', 'doan-mon-an', 'dem-tien'].map(id =>
    [`/${id}.html`, `/games/${id}.html`],
  )),
  ...Object.fromEntries([
    'chuyen-sinh-di-gioi', 'do-thi-hien-dai', 'doi-chong', 'doi-tuan-hanh-so-khong',
    'hoc-vien-muoi-den', 'nguoi-vay-trong-luong', 'sieu-nang-hoc-duong',
    'tien-hiep-huyen-huyen', 'trinh-tham-bi-an',
  ].map(id => [`/truyen-${id}.html`, `/truyen/${id}.html`])),
  ...Object.fromEntries(originalArticles.map(({ id }) =>
    [`/bai-viet-${id}.html`, articleURL(id)],
  )),
};

for (const [oldPath, target] of Object.entries(redirects)) {
  test(`${oldPath} redirects to ${target}`, async ({ page, request }) => {
    const response = await request.get(oldPath, { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    const stub = await page.evaluate(source => {
      const html = new DOMParser().parseFromString(source, 'text/html');
      return {
        refresh: html.querySelector('meta[http-equiv="refresh"]')?.content,
        canonical: html.querySelector('link[rel="canonical"]')?.getAttribute('href'),
        manualLink: html.querySelector('body a')?.getAttribute('href'),
        message: html.body.textContent.trim(),
      };
    }, await response.text());
    expect(stub).toEqual({
      refresh: `0; url=${target}`,
      canonical: new URL(target, productionOrigin).href,
      manualLink: target,
      message: 'Trang đã chuyển. Đến trang mới.',
    });
    expect((await request.get(target, { maxRedirects: 0 })).status()).toBe(200);
  });
}

for (const article of originalArticles) {
  test(`the article template preserves ${article.id}`, async ({ page }) => {
    const pathname = articleURL(article.id);
    const isStoryOverview = article.id === storyOverviewId;
    const { STORY_OVERVIEW } = isStoryOverview
      ? await importSource('../data/story-overview.js')
      : {};
    let { title: articleTitle, excerpt, firstParagraph } = article;
    if (isStoryOverview) {
      articleTitle = STORY_OVERVIEW.title;
      excerpt = STORY_OVERVIEW.excerpt;
      firstParagraph = (await STORY_OVERVIEW.loadLede()).replace(/<[^>]*>/g, '').trim();
    }

    await openPage(page, pathname);
    const title = `${articleTitle} — Tobirift`;
    const canonical = new URL(pathname, productionOrigin).href;

    if (article.id === 'tobirift-co-gi' || isStoryOverview) {
      await expect(page.locator('main')).toBeVisible();
    }
    await expect(page.locator('#article-title')).toHaveText(articleTitle);
    await expect(page.locator('#article-date')).toHaveAttribute('datetime', article.date);
    await expect(page.locator('#article-date')).toHaveText(article.date.split('-').reverse().join('/'));
    const { normalizeArticleCategory } = await importSource('../src/features/catalog/article-category.js');
    await expect(page.locator('#article-category')).toHaveText(normalizeArticleCategory(article.category));
    await expect(page.locator('main').getByText(excerpt, { exact: true })).toBeVisible();
    await expect(page.locator('.article-body > p')).toHaveCount(article.paragraphCount);
    await expect(page.locator('.article-body > p').first()).toHaveText(firstParagraph);

    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', excerpt);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', excerpt);
    await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute('content', article.date);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);

    if (isStoryOverview) {
      const overviewCallout = STORY_OVERVIEW.body[1].replace(/<[^>]*>/g, '').trim();
      const genreParagraph = STORY_OVERVIEW.body[3].replace(/<[^>]*>/g, '').trim();
      await expect(page.locator('.article-body > aside.callout')).toHaveText(overviewCallout);
      await expect(page.locator('.article-body').getByText(genreParagraph, { exact: true })).toBeVisible();
      await expect(page.locator('.article-body > ul > li')).toHaveCount(STORY_OVERVIEW.storyCount);
      await expect(page.locator('.article-body > ul > li > strong > a'))
        .toHaveText(STORY_OVERVIEW.storyList.map(story => story.title));
      const { COLLECTIONS } = await importSource('../src/features/catalog/collections.js');
      const { sortedItems } = await importSource('../src/features/catalog/engine.js');
      const config = COLLECTIONS.articles;
      const number = Math.floor(sortedItems(config).findIndex(item => item.id === storyOverviewId) / config.pageSize) + 1;
      await openPage(page, `/bai-viet/?page=${number}`);
      const card = page.locator(`.article-card[href="${pathname}"]`);
      await expect(card.locator('.article-card-title')).toHaveText(STORY_OVERVIEW.title);
      await expect(card.locator('.article-card-excerpt')).toHaveText(STORY_OVERVIEW.excerpt);
    }
  });
}

test('an unknown article id shows the Vietnamese not-found state', async ({ page }) => {
  await openPage(page, articleURL('khong-ton-tai'));
  await expect(page.getByRole('heading', { name: 'Không tìm thấy bài viết' })).toBeVisible();
  await expect(page.locator('main a')).toHaveAttribute('href', '/bai-viet/');
  await expect(page).toHaveTitle('Không tìm thấy bài viết — Tobirift');
});

test('legacy story, character, and chapter bookmarks retain their query parameters', async ({ page, baseURL }) => {
  for (const [path, selector, title] of [
    ['/story.html?id=doi-chong', '#story-title', /đổi chồng/i],
    ['/characters.html?story=doi-chong', '#characters-story-title', /đổi chồng/i],
    ['/read.html?story=doi-chong&tap=tap-1&chuong=chuong-2', '#chapter-title', /^Chương 2:/],
  ]) {
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page).toHaveURL(new URL('/truyen' + path, baseURL).href);
    await expect(page.locator(selector)).toHaveText(title);
  }
});

const readerChapter = chapter => `/truyen/read.html?story=doi-chong&tap=tap-1&chuong=chuong-${chapter}`;
const readerProgressKey = 'tobirift:progress:doi-chong';

test('a legacy chapter bookmark works with referrers disabled', async ({ page, baseURL }) => {
  await page.route('**/read.html?*', async route => {
    if (new URL(route.request().url()).pathname !== '/read.html') return route.fallback();
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'referrer-policy': 'no-referrer' } });
  });
  await page.goto(readerChapter(2).replace('/truyen', ''), { waitUntil: 'commit' });
  await expect(page).toHaveURL(new URL(readerChapter(2), baseURL).href);
  await expect(page.locator('#chapter-title')).toHaveText(/^Chương 2:/);
  expect(await page.evaluate(() => document.referrer)).toBe('');
});

test('story resume validates the saved chapter and can restart from chapter one', async ({ page, baseURL }) => {
  await page.goto('/truyen/doi-chong.html');
  await page.evaluate(key => {
    localStorage.setItem(key, JSON.stringify({ tap: 'tap-1', chuong: 'chuong-999' }));
  }, readerProgressKey);
  await page.reload();
  await expect(page.locator('#link-doc-dau')).toBeVisible();
  await expect(page.locator('#resume-banner')).toBeHidden();

  await page.evaluate(key => {
    localStorage.setItem(key, JSON.stringify({ tap: 'tap-1', chuong: 'chuong-2', scrollY: 200 }));
  }, readerProgressKey);
  await page.reload();
  await expect(page.locator('#resume-tiep')).toHaveAttribute('href', readerChapter(2));
  await page.locator('#resume-dau').click();
  await expect(page).toHaveURL(new URL(readerChapter(1), baseURL).href);
  await expect(page.locator('#chapter-title')).toHaveText(/^Chương 1:/);
  expect(await page.evaluate(key => localStorage.getItem(key), readerProgressKey)).toBeNull();
});

test('an idle reader tab cannot overwrite progress from a later chapter on pagehide', async ({ page, context }) => {
  await page.goto(readerChapter(1));
  await expect(page.locator('#chapter-title')).toHaveText(/^Chương 1:/);
  const laterTab = await context.newPage();
  await laterTab.goto(readerChapter(2));
  await expect(laterTab.locator('#chapter-title')).toHaveText(/^Chương 2:/);
  await laterTab.goto('/truyen/');
  const saved = await laterTab.evaluate(key => localStorage.getItem(key), readerProgressKey);
  expect(JSON.parse(saved).chuong).toBe('chuong-2');

  await page.goto('/truyen/');
  expect(await page.evaluate(key => localStorage.getItem(key), readerProgressKey)).toBe(saved);
});

test('reading to the end repairs a non-array chapter history', async ({ page }) => {
  const key = 'tobirift:read:doi-chong';
  await page.addInitScript(key => localStorage.setItem(key, '{}'), key);
  await page.goto(readerChapter(1));
  await expect(page.locator('#chapter-title')).toHaveText(/^Chương 1:/);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key))
    .toEqual(['tap-1/chuong-1']);
});

test('reader contents keeps Tab focus inside and Escape restores focus', async ({ page }) => {
  await page.goto(readerChapter(2));
  await expect(page.locator('#chapter-title')).toHaveText(/^Chương 2:/);
  const open = page.locator('#toc-open');
  const close = page.locator('#toc-close');
  const sheet = page.getByRole('dialog', { name: 'Mục lục truyện' });
  await open.click();
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(sheet.getByRole('link').last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(sheet.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(open).toBeFocused();
});

test('reader shows loading and retries a failed chapter download', async ({ page }) => {
  const module = '**/data/doi-chong/tap-1/chuong-2.js';
  let failDownload;
  const pending = new Promise(resolve => { failDownload = resolve; });
  await page.route(module, async route => {
    await pending;
    await route.abort();
  }, { times: 1 });

  await page.goto(readerChapter(2), { waitUntil: 'domcontentloaded' });
  try {
    await expect(page.getByText('Đang tải chương…')).toBeVisible();
    await expect(page.locator('.reader-content')).toHaveAttribute('aria-busy', 'true');
  } finally {
    failDownload();
  }
  await expect(page.getByText('Không tải được chương. Vui lòng thử lại.')).toBeVisible();
  await expect(page.getByText('Đang tải chương…')).toBeHidden();
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.locator('#chapter-title')).toHaveText(/^Chương 2:/);
  await expect(page.locator('#chapter-body > p').first()).toBeVisible();
});

test('reader with a populated volume and no chapter guides readers to an existing chapter', async ({ page }) => {
  await page.goto('/truyen/read.html?story=doi-chong&tap=tap-1');
  await expect(page.locator('#chapter-body')).toContainText('Chưa chọn chương. Mở mục lục để chọn chương.');
  await expect(page.locator('#chapter-sub')).toBeEmpty();
  await expect(page.getByText('Tập này chưa có chương nào.')).toHaveCount(0);
  await page.locator('#toc-open').click();
  const toc = page.getByRole('dialog', { name: 'Mục lục truyện' });
  await toc.getByRole('link', { name: /^Chương 1:/ }).click();
  await expect(page.locator('#chapter-body > p').first()).toBeVisible();
  await expect(page.locator('#chapter-title')).toHaveText(/^Chương 1:/);
});

test('reader with an empty volume describes that volume, not an unwritten chapter', async ({ page }) => {
  await page.route('**/data/doi-chong/info.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: "export const STORY_INFO = { tap1: { id: 'tap-1', tenTap: 'Tập 1', cacChuong: [] } };",
  }));
  await page.goto('/truyen/read.html?story=doi-chong&tap=tap-1');
  await expect(page.locator('#chapter-body')).toContainText('Tập này chưa có chương nào.');
  await expect(page.getByText('Chương chưa có nội dung thật — chờ chủ site điền.')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Về mục lục truyện' }).first()).toHaveAttribute('href', '/truyen/doi-chong.html');
});

test('reader distinguishes an unwritten chapter from an unknown chapter slug', async ({ page }) => {
  await page.route('**/data/doi-chong/tap-1/chuong-2.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: 'export const CHUONG = { noiDung: [] };',
  }));
  await page.goto(readerChapter(2));
  await expect(page.getByText('Chương chưa có nội dung thật — chờ chủ site điền.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0);

  await page.goto(readerChapter(999));
  await expect(page.getByRole('heading', { name: 'Không tìm thấy chương.' })).toBeVisible();
  await expect(page.locator('#chapter-body')).toContainText('Chương được yêu cầu không có trong mục lục truyện.');
  await expect(page.getByText('Tập này chưa có chương nào.')).toHaveCount(0);
});
