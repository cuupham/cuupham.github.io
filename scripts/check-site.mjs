import './check-an-kiem.mjs';
import { attributes, decodeEntities, findTag, htmlTag, stripNonContent } from './site-html.mjs';
import { checkSiteTheme, readThemePaper } from './site-theme.mjs';
import { syncGameCategoryPages } from './build-game-category-pages.mjs';
import { toArticleListing } from '../data/article-listing.js';
import { syncGameSharedStyles } from './build-game-shared-styles.mjs';
import { validateStoryTechniques } from '../tools/proper-names/validate-techniques.mjs';
import '../tools/proper-names/techniques-regression.mjs';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');

async function check(name, run) {
  try {
    return await run();
  } catch (error) {
    throw new Error(`${name}: ${error.message}`);
  }
}

async function checkRegistry() {
  const { STORIES } = await import('../data/stories.js');
  const chapterStories = readdirSync(join(root, 'data'), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && readdirSync(join(root, 'data', entry.name))
      .some(name => /^tap-\d+$/.test(name))).map(entry => entry.name).sort();
  const ids = STORIES.map(story => story.id);
  assert.deepEqual(ids.toSorted(), chapterStories, 'Registry and chapter directory IDs differ');
  assert.equal(new Set(ids).size, STORIES.length, 'Duplicate story IDs in the registry');

  const infos = new Map();
  const { STORY_CHAPTERS } = await import('../data/story-meta.js');
  const { layCacTap } = await import('../src/features/novel/story-data.js');
  for (const story of STORIES) {
    const { STORY_INFO } = await import(`../data/${story.id}/info.js`);
    const taps = Object.keys(STORY_INFO).filter(key => key.startsWith('tap'))
      .map(key => key.replace(/^tap/, 'tap-'));
    assert.deepEqual(taps.sort(), [...story.cacTap].sort(), `${story.id}: volume IDs differ`);
    await validateStoryTechniques(root, story.id, STORY_INFO);
    infos.set(story.id, STORY_INFO);
    // L1-P1-4: the generated story meta must match the live chapter lists,
    // so the homepage/library counts read from it cannot drift from info.js.
    const liveCount = layCacTap(STORY_INFO)
      .reduce((total, tap) => total + tap.cacChuong.length, 0);
    assert.equal(STORY_CHAPTERS[story.id], liveCount,
      `${story.id}: STORY_CHAPTERS ${STORY_CHAPTERS[story.id]} != info.js ${liveCount} (npm run build:catalog)`);
  }
  assert.deepEqual(Object.keys(STORY_CHAPTERS).sort(), ids.toSorted(),
    'STORY_CHAPTERS IDs must match the stories registry');
  return { infos };
}

function htmlText(html) {
  // Preserve the whitespace between text nodes when removing inline markup.
  return decodeEntities(stripNonContent(html).replace(htmlTag, ''));
}

function hasClass(attrs, name) {
  return attrs.get('class')?.split(/\s+/).includes(name);
}

async function checkTotals() {
  const { ARTICLES, loadArticleBody } = await import('../data/articles.js');
  const { ARTICLE_META } = await import('../data/article-meta.js');
  const { LISTED_GAMES } = await import('../data/games.js');
  const { STORIES } = await import('../data/stories.js');
  const { STORY_OVERVIEW } = await import('../data/story-overview.js');
  assert.deepEqual(ARTICLE_META, ARTICLES.map(toArticleListing), 'Article index metadata must match ARTICLES in registry order');
  const { storyCount, chapterTotal, chaptersByStory, gameCount } = STORY_OVERVIEW;
  assert.equal(storyCount, STORIES.length, 'Overview story count must match the stories registry');
  assert.equal(chapterTotal, Object.values(chaptersByStory).reduce((total, count) => total + count, 0),
    'Overview chapter total must match the sum of chapter counts by story');
  for (const { id } of STORIES) {
    assert.ok(Object.hasOwn(chaptersByStory, id), `Overview chapter count is missing for ${id}`);
  }
  assert.equal(gameCount, LISTED_GAMES.length, 'Overview game count must match the public library');
  const home = stripNonContent(readFileSync(join(root, 'index.html'), 'utf8'));
  const storyGateway = 'index.html: story gateway';
  const about = 'index.html: #ve';
  const gateway = (href, label) => findTag(home, attrs =>
    attrs.get('href') === href && hasClass(attrs, 'gateway-card'), label).body;

  const contents = [
    [storyGateway, htmlText(gateway('/truyen/', storyGateway))],
    [about, htmlText(findTag(home, attrs => attrs.get('id') === 've', about).body)],
  ];
  for (const id of ['tobirift-co-gi', STORY_OVERVIEW.id]) {
    const label = `data/articles.js: ${id}`;
    const article = ARTICLES.find(article => article.id === id);
    // Counts remain required on the home page; check these informational articles
    // only while they are listed in the canonical article registry.
    if (!article) continue;
    // The article template inserts these fields into main and renders body as HTML.
    const body = await loadArticleBody(article);
    if (id === STORY_OVERVIEW.id) {
      const calloutLabel = `${label}: callout`;
      const callout = findTag(body.join('\n'), (attrs, name) =>
        name === 'aside' && hasClass(attrs, 'callout'), calloutLabel);

      assert.equal(article.title, STORY_OVERVIEW.title, `${label}: title must match the registry`);
      assert.equal(article.excerpt, STORY_OVERVIEW.excerpt,
        `${label}: excerpt must match the genres in the registry`);
      assert.equal(htmlText(body[0]).trim(), htmlText(await STORY_OVERVIEW.loadLede()).trim(),
        `${label}: lede must match the story and chapter totals`);
      assert.equal(htmlText(callout.body).trim(), htmlText(STORY_OVERVIEW.body[1]).trim(),
        `${calloutLabel} must match the registry status and volume counts`);
      const genreParagraph = htmlText(STORY_OVERVIEW.body[3]).trim();
      assert.ok(body.some(section => htmlText(section).trim() === genreParagraph),
        `${label}: genre paragraph must match the story and genre counts`);
    }
    const text = [article.title, article.date, article.category, article.excerpt, htmlText(body.join('\n'))];
    contents.push([label, text.join('\n')]);
  }
  for (const [label, text] of contents) {
    assert.match(text, new RegExp(`\\b${storyCount} truyện\\b`), `${label}: expected ${storyCount} truyện`);
    assert.match(text, new RegExp(`\\b${chapterTotal} chương\\b`), `${label}: expected ${chapterTotal} chương`);
    // A volume breakdown may correctly mention 6 stories.
    assert.doesNotMatch(text, /(?:hiện có|tổng cộng)\s+(?:6 truyện|30 chương)\b/i, `${label}: stale overall total`);
  }

  for (const [href, expected] of [
    ['/truyen/', `${storyCount} truyện · ${chapterTotal} chương`],
    ['/games/', `${gameCount} trò chơi`],
    ['/bai-viet/', `${ARTICLES.length} bài viết`],
  ]) {
    const label = `index.html: ${href} gateway .stat-chip`;
    const chip = findTag(gateway(href, label), attrs => hasClass(attrs, 'stat-chip'), label);
    assert.equal(htmlText(chip.body).replace(/\s+/g, ' ').trim(), expected, label);
  }

  const storyIndex = stripNonContent(readFileSync(join(root, 'truyen/index.html'), 'utf8'));
  const descriptionLabel = 'truyen/index.html: meta description';
  const { attrs } = findTag(storyIndex, (attrs, name) => name === 'meta' && attrs.get('name') === 'description', descriptionLabel);
  assert.match(attrs.get('content') ?? '', new RegExp(`${storyCount} truyện.*${chapterTotal} chương`),
    `${descriptionLabel}: expected ${storyCount} truyện followed by ${chapterTotal} chương`);

  const ogDescription = 'og:description';
  const ogDescriptionLabel = `truyen/index.html: ${ogDescription}`;
  const { attrs: ogAttrs } = findTag(storyIndex, (attrs, name) => name === 'meta' && attrs.get('property') === ogDescription, ogDescriptionLabel);
  assert.match(ogAttrs.get('content') ?? '', new RegExp(`${storyCount} truyện.*${chapterTotal} chương`),
    `${ogDescriptionLabel}: expected ${storyCount} truyện followed by ${chapterTotal} chương`);
}

const skippedDirectories = ['node_modules', '.git', 'tests'];

function* siteFiles(dir, extensions, skipped = skippedDirectories) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (skipped.includes(entry.name)) continue;
      yield* siteFiles(join(dir, entry.name), extensions, skipped);
    } else if (entry.isFile() && extensions.some(extension => entry.name.endsWith(extension))) {
      yield join(dir, entry.name);
    }
  }
}

async function checkRelations(infos) {
  const { parseRelation } = await import('../src/features/novel/relations.js');
  for (const [id, info] of infos) {
    for (const relation of info.quanHe ?? []) {
      const { members, label } = parseRelation(relation, info.nhanVat ?? [], id);
      const [names, ...labelParts] = relation.split(': ');
      assert.deepEqual(members.map(({ name }) => name), names.split(' — '), `${id}: ${relation}: member names differ`);
      assert.equal(label, labelParts.join(': '), `${id}: ${relation}: label differs`);
      for (const { name, character, plainLabel } of members) {
        assert.equal(Boolean(character) || plainLabel, true, `${id}: unresolved relation member ${name}`);
      }
    }
  }
}

const properNames = '../src/features/novel/proper-names.js';

async function marked(paragraphs, names = []) {
  const { createNameHighlighter } = await import(properNames);
  const highlight = createNameHighlighter(paragraphs, names);
  return paragraphs.map(p => highlight(p).map(s => p.slice(s.start, s.end)));
}

async function checkSitemap() {
  const { STORIES } = await import('../data/stories.js');
  const { GAMES, LISTED_GAMES } = await import('../data/games.js');
  const { ARTICLES } = await import('../data/articles.js');
  const origin = 'https://cuupham.github.io';
  const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
  const urls = Array.from(sitemap.matchAll(/<loc>([^<]*)<\/loc>/g),
    ([, url]) => decodeEntities(url.trim()));
  const indexed = new Set(urls);
  assert.equal(indexed.size, urls.length, 'Duplicate sitemap URLs');

  const routes = [
    ...STORIES.map(story => `/${story.trangChiTiet}`),
    ...LISTED_GAMES.map(game => game.href),
    ...ARTICLES.map(article => article.href),
  ];
  const missing = routes.filter(route => !indexed.has(`${origin}${route}`));
  assert.deepEqual(missing, [], `Missing public URLs: ${missing.join(', ')}`);
  for (const { href, listed } of GAMES) {
    if (listed === false) assert.ok(!indexed.has(`${origin}${href}`), `Unlisted game: ${href}`);
  }

  const publicArticles = new Set(ARTICLES.map(({ href }) => href));
  for (const url of urls) {
    const { pathname, search } = new URL(url);
    const file = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
    assert.ok(statSync(join(root, decodeURIComponent(file)), { throwIfNoEntry: false })?.isFile(),
      `Missing sitemap target: ${url}`);
    if (pathname === '/bai-viet/bai-viet.html') {
      assert.ok(publicArticles.has(pathname + search), `Unregistered article: ${url}`);
    }
  }
  return routes.length;
}

async function checkArticleLinks() {
  const { ARTICLES, loadArticleBody } = await import('../data/articles.js');
  const origin = 'https://cuupham.github.io';
  const { KARAOKE_GUIDE } = await import('../data/articles/archive-karaoke.js');
  assert.ok(!ARTICLES.some(({ id }) => id === KARAOKE_GUIDE.id), 'Archived article must stay out of the public feed');
  const readable = [...ARTICLES, KARAOKE_GUIDE];
  const articleIds = new Set(readable.map(({ id }) => id));
  let checked = 0;
  for (const article of readable) {
    const blocks = await loadArticleBody(article);
    for (const [, closing, tag, source] of stripNonContent(blocks.join('\n')).matchAll(htmlTag)) {
      if (closing || tag.toLowerCase() !== 'a') continue;
      const href = attributes(source).get('href');
      if (!href) continue;
      const url = new URL(href, origin + article.href);
      if (url.origin !== origin) continue;
      const { pathname, searchParams } = url;
      const file = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
      assert.ok(statSync(join(root, decodeURIComponent(file)), { throwIfNoEntry: false })?.isFile(),
        `${article.id}: missing page ${href}`);
      if (pathname === '/bai-viet/bai-viet.html') {
        assert.ok(articleIds.has(searchParams.get('bai')), `${article.id}: missing article ${href}`);
      }
      checked++;
    }
  }
  return checked;
}

async function checkStoryShareImages() {
  const { STORIES } = await import('../data/stories.js');
  for (const { trangChiTiet, bia, biaMeta } of STORIES) {
    if (!bia) continue;
    assert.ok(Number.isInteger(biaMeta?.width) && biaMeta.width > 0 &&
      Number.isInteger(biaMeta?.height) && biaMeta.height > 0,
    `${trangChiTiet}: story cover dimensions must be positive integers`);
    const image = statSync(join(root, bia), { throwIfNoEntry: false });
    assert.ok(image?.isFile() && image.size > 0, `${trangChiTiet}: cover file missing or empty: ${bia}`);
    const html = stripNonContent(readFileSync(join(root, trangChiTiet), 'utf8'));
    const { body: head } = findTag(html, (_, tag) => tag === 'head', `${trangChiTiet}: <head>`);
    for (const [property, expected] of [
      ['og:image', `https://cuupham.github.io/${bia}`],
      ['og:image:width', String(biaMeta.width)],
      ['og:image:height', String(biaMeta.height)],
    ]) {
      const label = `${trangChiTiet}: ${property} (node tools/illustrations/render-story-pages.mjs)`;
      const { attrs } = findTag(head, (attrs, tag) => tag === 'meta' &&
        attrs.get('property') === property, label);
      assert.equal(attrs.get('content'), expected, `${label}: content must match the story registry`);
    }
  }
}

function checkErrorPageIndexing() {
  const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
  const sitemapPaths = Array.from(sitemap.matchAll(/<loc>([^<]*)<\/loc>/g),
    ([, url]) => new URL(decodeEntities(url.trim())).pathname);
  assert(!sitemapPaths.includes('/404.html'), '404.html must not be listed in the sitemap');

  const errorPage = readFileSync(join(root, '404.html'), 'utf8');
  const { attrs } = findTag(errorPage,
    (attrs, name) => name === 'meta' && attrs.get('name') === 'robots', '404 robots meta');
  assert(attrs.get('content')?.split(/[,\s]+/).includes('noindex'), '404.html must be noindex');
}

async function checkLegacyRedirects() {
  const { GAMES } = await import('../data/games.js');
  const { STORIES } = await import('../data/stories.js');
  const { ARTICLES } = await import('../data/articles.js');
  const origin = 'https://cuupham.github.io';
  const expected = new Map([
    ...GAMES.map(({ href }) => [href.slice('/games/'.length), href]),
    ...STORIES.map(({ trangChiTiet }) => [trangChiTiet.replace('/', '-'), `/${trangChiTiet}`]),
    ['games.html', '/games/'],
    ['stories.html', '/truyen/'],
    ['bai-viet.html', '/bai-viet/'],
    ['story.html', '/truyen/story.html'],
    ['read.html', '/truyen/read.html'],
    ['characters.html', '/truyen/characters.html'],
  ]);
  const rootPages = readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.html'))
    .map(entry => entry.name);
  const articleIds = new Set(ARTICLES.map(({ id }) => id));
  const stubPaths = new Set();
  for (const file of new Set([...expected.keys(), ...rootPages])) {
    if (file === 'index.html' || file === '404.html') continue;
    assert.ok(statSync(join(root, file), { throwIfNoEntry: false })?.isFile(),
      `${file}: missing expected redirect stub`);
    const html = readFileSync(join(root, file), 'utf8')
      .replace(/<!--[\s\S]*?-->|<(script|style)(?=[\s>])[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
    const tags = [...html.matchAll(htmlTag)].filter(([, closing]) => !closing)
      .map(([, , name, source]) => [name.toLowerCase(), attributes(source)]);
    const refresh = tags.filter(([name, attrs]) =>
      name === 'meta' && attrs.get('http-equiv')?.toLowerCase() === 'refresh');
    // Article stubs cover existing legacy URLs only. ARTICLES can grow independently.
    const isArticle = /^bai-viet-.*\.html$/.test(file);
    if (!expected.has(file) && !isArticle && refresh.length === 0) continue;
    assert.equal(refresh.length, 1, `${file}: expected one meta refresh`);
    const target = /^0;\s*url=(\/[^\s]+)$/i.exec(refresh[0][1].get('content') ?? '')?.[1];
    assert.ok(target && !target.startsWith('//'), `${file}: invalid meta refresh target`);
    if (expected.has(file)) {
      assert.equal(target, expected.get(file), `${file}: wrong meta refresh target`);
    }
    if (isArticle) {
      const id = /^\/bai-viet\/bai-viet\.html\?bai=([^&#?]+)$/.exec(target)?.[1];
      assert.ok(articleIds.has(id), `${file}: invalid article redirect target ${target}`);
    }
    const canonicals = tags.filter(([name, attrs]) =>
      name === 'link' && attrs.get('rel')?.toLowerCase().split(/\s+/).includes('canonical'));
    assert.deepEqual(canonicals.map(([, attrs]) => attrs.get('href')), [`${origin}${target}`],
      `${file}: canonical URL must match the refresh target`);
    const fallbacks = tags.filter(([name, attrs]) => name === 'a' && attrs.has('href'));
    assert.deepEqual(fallbacks.map(([, attrs]) => attrs.get('href')), [target],
      `${file}: fallback link must match the refresh target`);
    const targetPath = target.split('?')[0];
    const targetFile = targetPath.endsWith('/') ? `${targetPath}index.html` : targetPath;
    assert.ok(statSync(join(root, targetFile), { throwIfNoEntry: false })?.isFile(),
      `${file}: redirect target file ${targetFile} is missing`);
    stubPaths.add(`/${file}`);
  }

  function checkUrl(value, file) {
    const url = URL.parse(value, `${origin}/${file}`);
    assert.ok(url?.hostname !== 'cuupham.github.io' || !stubPaths.has(url.pathname),
      `${file}: references legacy URL ${value}`);
  }

  const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
  for (const [, url] of sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)) {
    checkUrl(decodeEntities(url.trim()), 'sitemap.xml');
  }
  for (const path of siteFiles(root, ['.html', '.js'], [...skippedDirectories, 'test-results'])) {
    const file = relative(root, path).split(sep).join('/');
    const source = readFileSync(path, 'utf8');
    for (const [, closing, , rawAttrs] of source.replace(/<!--[\s\S]*?-->/g, '').matchAll(htmlTag)) {
      if (closing) continue;
      const attrs = attributes(rawAttrs);
      for (const name of ['href', 'src']) {
        if (attrs.has(name)) checkUrl(attrs.get(name), file);
      }
    }
    if (file.endsWith('.js')) {
      for (const [, , url] of source.matchAll(/\b(?:href|src)\b["']?\s*[:=]\s*(["'`])([^"'`\r\n]*)\1/g)) {
        checkUrl(url, file);
      }
    }
  }
  return stubPaths;
}

async function main() {
  const { infos } = await check('Story registry and volumes', checkRegistry);
  await check('Home, story index, and overview totals', checkTotals);
  await check('Sitemap covers public content', async () => {
    const checked = await checkSitemap();
    console.log(`Sitemap: ${checked} public story, game, and article URLs present`);
  });
  await check('Article body links', async () => {
    const checked = await checkArticleLinks();
    console.log(`Article bodies: ${checked} internal links checked`);
  });
  await check('Story share images match the registry', checkStoryShareImages);
  await check('404 is not indexable', checkErrorPageIndexing);
  const stubs = await check('Legacy redirect stubs', checkLegacyRedirects);
  console.log(`Legacy redirects: ${stubs.size} stubs checked and no legacy URLs referenced`);
  await check('Site theme', () => {
    const paper = readThemePaper(readFileSync(join(root, 'assets/styles/base.css'), 'utf8'));
    const pages = Array.from(siteFiles(root, ['.html']), path =>
      [`/${relative(root, path).split(sep).join('/')}`, readFileSync(path, 'utf8')]);
    const { inline, pages: count, custom } = checkSiteTheme(pages, stubs, paper);
    console.log(`Critical <style> block: ${inline} copies match shared theme defaults; ${custom} custom bootstrap checked`);
    console.log(`Theme-color metas: ${count} pages carry the light/dark pair`);
  });
  await check('Relation members and labels', () => checkRelations(infos));

  await check('Proper names: screenshot paragraph excludes ordinary sentence and dialogue starts', async () => {
    const { PROPER_NAME_SEEDS } = await import('../src/features/novel/proper-name-seeds.js');
    const paragraphs = [
      'Tạ Lưu đang ở Bến Vạc.',
      'Đoạn đệm.',
      'Vũ Nghiêm trở về.',
      'Chiều xuống, Lưu mang cháo. Nghiêm đang tháo nẹp. “Mai con sang.” Lưu nhận lời. Lưu dừng tay.',
    ];
    const result = await marked(paragraphs, PROPER_NAME_SEEDS['muoi-nam-giu-kiem-ben-song']);
    assert.deepEqual(result.at(-1), ['Lưu', 'Nghiêm', 'Lưu', 'Lưu']);
    assert.ok(result[0].includes('Tạ Lưu'), 'First paragraph is missing Tạ Lưu');
    assert.ok(result[0].includes('Bến Vạc'), 'First paragraph is missing Bến Vạc');
    assert.ok(result[2].includes('Vũ Nghiêm'), 'Third paragraph is missing Vũ Nghiêm');
  });

  await check('Proper names: known names and given-name suffixes at sentence and quotation starts', async () => {
    const { namesFromInfo } = await import(properNames);
    const names = namesFromInfo({ nhanVat: [{ ten: 'Vũ Nghiêm' }, { ten: 'Từ Cát' }, { ten: 'Người kể' }] });
    assert.deepEqual(await marked(['“Nghiêm!” Vũ Nghiêm đáp. Từ Cát đến. Từ bờ bên kia. Người kể.'], names),
      [['Nghiêm', 'Vũ Nghiêm', 'Từ Cát']]);
  });

  await check('Proper names: mid-sentence evidence, dialogue starts, and ellipses', async () => {
    assert.deepEqual(await marked(['Chiều xuống. “Mai con sang.” — Không đi! Chỉ hỏi… Cậu về. Đến bờ. Từ xa. Dưới đèn.']), [[]]);
    assert.deepEqual(await marked(['Vẹn đứng đó. “Vẹn?” Tôi gọi Vẹn.', '“Lạ tên.” Quỳnh ra cửa.']),
      [['Vẹn', 'Vẹn', 'Vẹn'], []]);
    assert.deepEqual(await marked(['Trần Vỹ đứng đó. Người gọi Trần Vỹ.']), [['Trần Vỹ', 'Trần Vỹ']]);
    assert.deepEqual(await marked(['“Quỳnh ra cửa.”', 'NASA xuất hiện.']), [[], []]);
    assert.deepEqual(await marked(['Bến mở cửa. Tôi tới Bến Vạc.']), [['Bến Vạc']]);
  });

  await check('Proper names: punctuation, repeated names, acronyms, digits, and multiword boundaries', async () => {
    assert.deepEqual(await marked(['Tôi gặp (Tạ Lưu), Tạ Lưu… rồi Tạ Lưu! Ở Thanh Huyền Tông, ông mở WHO lúc 12:30, mã 10A3.', 'WHO gọi.'], ['Tạ Lưu']),
      [['Tạ Lưu', 'Tạ Lưu', 'Tạ Lưu', 'Thanh Huyền Tông', 'WHO'], ['WHO']]);
    assert.deepEqual(await marked(['Tôi gặp Jean-Luc ở Hà Nội. Jean-Luc về.'], ['Hà Nội']),
      [['Jean-Luc', 'Hà Nội', 'Jean-Luc']]);
    const text = 'Tôi gặp Ta\u0323 Lu\u031bu. Ta\u0323 Lu\u031bu về.';
    assert.equal((await marked([text], ['Tạ Lưu']))[0].length, 2);
  });

  await check('Game category labels, links and cache pins', () => syncGameCategoryPages(root, { check: true }));
  await check('Game shared stylesheet revisions', () => syncGameSharedStyles(root, { check: true }));
  console.log('Site checks passed.');
}

try {
  await main();
} catch (error) {
  console.error(`Site check failed: ${error.message}`);
  process.exitCode = 1;
}
