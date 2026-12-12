import './check-an-kiem.mjs';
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

const namedEntities = new Map(Object.entries({
  amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: '\u00a0',
  ensp: '\u2002', emsp: '\u2003', thinsp: '\u2009', Tab: '\t', NewLine: '\n',
}));

function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z][\da-z]*);/gi, (entity, value) => {
    if (!value.startsWith('#')) return namedEntities.get(value) ?? entity;
    const codePoint = Number(value[1].toLowerCase() === 'x'
      ? `0x${value.slice(2)}` : value.slice(1));
    return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : '\ufffd';
  });
}

function stripNonContent(html) {
  return html.replace(/<!--[\s\S]*?-->|<(script|style|noscript|template)(?=[\s>])[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
}

const htmlTag = /<(\/?)([a-z][\w:-]*)(?=[\s/>])((?:[^'"<>]|"[^"]*"|'[^']*')*)>/gi;

function htmlText(html) {
  // Preserve the whitespace between text nodes when removing inline markup.
  return decodeEntities(stripNonContent(html).replace(htmlTag, ''));
}

function attributes(source) {
  return new Map([...source.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)]
    .map(([, name, doubleQuoted, singleQuoted, unquoted]) =>
      [name.toLowerCase(), decodeEntities(doubleQuoted ?? singleQuoted ?? unquoted ?? '')]));
}

// Only the tags used by the totals selectors need to be located in the source.
function findTag(html, matches, label) {
  const tags = [...html.matchAll(htmlTag)];
  const openings = tags.filter(([, closing, name, source]) =>
    !closing && matches(attributes(source), name.toLowerCase()));
  assert.equal(openings.length, 1, `${label}: expected one matching element, found ${openings.length}`);
  const opening = openings[0];
  const name = opening[2].toLowerCase();
  if (name === 'meta') return { attrs: attributes(opening[3]) };

  let depth = 1;
  for (const tag of tags.slice(tags.indexOf(opening) + 1)) {
    if (tag[2].toLowerCase() !== name) continue;
    depth += tag[1] ? -1 : 1;
    if (depth === 0) return { body: html.slice(opening.index + opening[0].length, tag.index) };
  }
  assert.fail(`${label}: missing closing ${name} tag`);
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

// L3-P2-08: the 6-line critical inline <style> block (theme flash guard) is
// duplicated verbatim across the HTML files. It stays duplicated by design,
// but every copy must match this one canonical copy byte-for-byte, so a
// background/theme change in one place cannot silently drift from the rest.
const CRITICAL_STYLE = `
    html { background: #f4f3ef; color-scheme: light; }
    html[data-theme="dark"] { background: #141414; color-scheme: dark; }
    @media (prefers-color-scheme: dark) {
      html:not([data-theme="light"]) { background: #141414; }
    }
  `;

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

async function checkCriticalStyle() {
  let checked = 0;
  for (const path of siteFiles(root, ['.html'])) {
    const html = readFileSync(path, 'utf8');
    for (const [, block] of html.matchAll(/<style>([\s\S]*?)<\/style>/g)) {
      if (!block.includes('html { background: #f4f3ef')) continue;
      checked += 1;
      assert.equal(block, CRITICAL_STYLE,
        `${path}: critical <style> block differs from the canonical copy`);
    }
  }
  assert.ok(checked > 0, 'Critical <style> block not found in any HTML file');
  return checked;
}

// L3-P2-22: the theme-color metas are duplicated across the HTML files
// alongside the critical <style> block, but only the style block was
// guarded — a token change that updates base.css + the style block but
// misses a meta would leave a stale browser-chrome colour with no check
// failing. Every page carrying the critical style block must carry both
// metas with the Graphite-gold paper values.
async function checkThemeColor() {
  let checked = 0;
  for (const path of siteFiles(root, ['.html'])) {
    const html = readFileSync(path, 'utf8');
    if (!html.includes('html { background: #f4f3ef')) continue;
    checked += 1;
    for (const [media, expected] of [
      ['(prefers-color-scheme: light)', '#f4f3ef'],
      ['(prefers-color-scheme: dark)', '#141414'],
    ]) {
      assert.ok(html.includes(`<meta name="theme-color" media="${media}" content="${expected}">`),
        `${path}: theme-color meta for ${media} must be ${expected}`);
    }
  }
  assert.ok(checked > 0, 'Theme-color metas not found in any HTML file');
  return checked;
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

// L2-P2-19: every canonical story page must be listed in the sitemap, so a
// new story can never again be silently omitted from it.
async function checkSitemap() {
  const { STORIES } = await import('../data/stories.js');
  const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
  const missing = STORIES
    .map(story => `https://cuupham.github.io/${story.trangChiTiet}`)
    .filter(url => !sitemap.includes(`<loc>${url}</loc>`));
  assert.deepEqual(missing, [], `Sitemap is missing story URLs: ${missing.join(', ')}`);
  return STORIES.length;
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
  return stubPaths.size;
}

async function main() {
  const { infos } = await check('Story registry and volumes', checkRegistry);
  await check('Home, story index, and overview totals', checkTotals);
  await check('Sitemap covers all stories', async () => {
    const checked = await checkSitemap();
    console.log(`Sitemap: ${checked} story URLs present`);
  });
  await check('Story share images match the registry', checkStoryShareImages);
  await check('404 is not indexable', checkErrorPageIndexing);
  await check('Legacy redirect stubs', async () => {
    const checked = await checkLegacyRedirects();
    console.log(`Legacy redirects: ${checked} stubs checked and no legacy URLs referenced`);
  });
  await check('Critical inline style block', async () => {
    const checked = await checkCriticalStyle();
    console.log(`Critical <style> block: ${checked} copies match the canonical copy`);
  });
  await check('Theme-color metas', async () => {
    const checked = await checkThemeColor();
    console.log(`Theme-color metas: ${checked} pages carry the light/dark pair`);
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
