import assert from 'node:assert/strict';
import { attributes, findTag, htmlTag, stripNonContent } from './site-html.mjs';

// The compiled inline fallback and the browser chrome use the same --paper
// values as base.css. The automatic-dark rule must agree with explicit dark.
export function readThemePaper(css) {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const paper = selector => {
    const blocks = [...rules.matchAll(selector)];
    assert.equal(blocks.length, 1, `base.css: expected one ${selector.source} rule`);
    const values = [...blocks[0][1].matchAll(/(?:^|(?<=;))\s*--paper\s*:\s*(#[\da-f]{6})\s*;/gi)];
    assert.equal(values.length, 1, 'base.css: expected one six-digit --paper declaration');
    return values[0][1].toLowerCase();
  };
  const light = paper(/^\s*:root\s*\{([^{}]*)\}/gm);
  const dark = paper(/^\s*\[data-theme="dark"\]\s*\{([^{}]*)\}/gm);
  const auto = paper(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^{}]*)\}/g);
  assert.equal(auto, dark, 'base.css: automatic and explicit dark --paper must match');
  return { light, dark };
}

export function criticalStyle({ light, dark }) {
  return `
    html { background: ${light}; color-scheme: light; }
    html[data-theme="dark"] { background: ${dark}; color-scheme: dark; }
    @media (prefers-color-scheme: dark) {
      html:not([data-theme="light"]) { background: ${dark}; }
    }
  `;
}

export function checkSiteTheme(pages, verifiedRedirects, paper) {
  const style = criticalStyle(paper);
  const counts = { pages: 0, inline: 0, custom: 0 };
  for (const [path, source] of pages) {
    // Never let the HTML being tested opt itself out. Only the independently
    // validated legacy redirects, from checkLegacyRedirects, are excluded.
    if (verifiedRedirects.has(path)) continue;
    const { body: head } = findTag(source.replace(/<!--[\s\S]*?-->|<(template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ''),
      (_, tag) => tag === 'head', `${path}: <head>`);
    const isLinkGame = path === '/games/noi-linh-thu.html';
    if (isLinkGame) {
      // Nối Linh Thú intentionally boots with its own dark game theme.
      // Check that contract explicitly; don't skip the real page.
      const scripts = [...head.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)];
      assert.equal(scripts.filter(([, code]) =>
        /var\s+tobiriftTheme\s*=\s*['"]dark['"]/.test(code) &&
        /document\.documentElement\.dataset\.theme\s*=\s*tobiriftTheme\b/.test(code)).length, 1,
      `${path}: expected the custom dark theme bootstrap`);
      counts.custom++;
    } else {
      const markup = head.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
      const matches = [...markup.matchAll(/<style\s*>([\s\S]*?)<\/style\s*>/gi)]
        .filter(([, block]) => block === style);
      assert.equal(matches.length, 1, `${path}: expected one canonical critical <style> block, found ${matches.length}`);
      counts.inline++;
    }
    const metas = [...stripNonContent(head).matchAll(htmlTag)]
      .filter(([, close, tag]) => !close && tag.toLowerCase() === 'meta')
      .map(([, , , raw]) => attributes(raw))
      .filter(meta => meta.get('name')?.toLowerCase() === 'theme-color');
    for (const mode of ['light', 'dark']) {
      const media = `(prefers-color-scheme: ${mode})`;
      const pair = metas.filter(meta => meta.get('media') === media);
      assert.equal(pair.length, 1, `${path}: expected one theme-color for ${media}, found ${pair.length}`);
      const expected = isLinkGame && mode === 'dark' ? '#15191d' : paper[mode];
      assert.equal(pair[0].get('content'), expected, `${path}: theme-color for ${media} must be ${expected}`);
    }
    assert.equal(metas.length, 2, `${path}: expected only the light/dark theme-color pair`);
    counts.pages++;
  }
  assert.ok(counts.pages > 0, 'No real HTML pages were checked');
  return counts;
}
