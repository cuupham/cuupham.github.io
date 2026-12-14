import assert from 'node:assert/strict';

const namedEntities = new Map(Object.entries({
  amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: '\u00a0',
  ensp: '\u2002', emsp: '\u2003', thinsp: '\u2009', Tab: '\t', NewLine: '\n',
}));

export function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z][\da-z]*);/gi, (entity, value) => {
    if (!value.startsWith('#')) return namedEntities.get(value) ?? entity;
    const codePoint = Number(value[1].toLowerCase() === 'x'
      ? `0x${value.slice(2)}` : value.slice(1));
    return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : '\ufffd';
  });
}

export function stripNonContent(html) {
  return html.replace(/<!--[\s\S]*?-->|<(script|style|noscript|template)(?=[\s>])[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
}

export const htmlTag = /<(\/?)([a-z][\w:-]*)(?=[\s/>])((?:[^'"<>]|"[^"]*"|'[^']*')*)>/gi;

export function attributes(source) {
  return new Map([...source.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)]
    .map(([, name, doubleQuoted, singleQuoted, unquoted]) =>
      [name.toLowerCase(), decodeEntities(doubleQuoted ?? singleQuoted ?? unquoted ?? '')]));
}

export function findTag(html, matches, label) {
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
