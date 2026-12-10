// Generate assets/styles/covers.css from the per-game stylesheets (L3-P1-05).
//
// Cover art used to be defined twice, verbatim: once in each game's own
// stylesheet (assets/styles/<id>.css, loaded by the game page) and again in
// covers.css (loaded by the game library). The per-game file is the source
// of truth. This script regenerates covers.css as:
//
//   preserved rules (cover rules that exist only in covers.css, in file
//   order) + one section per game in registry order, with that game's
//   -cover rules copied verbatim from its own stylesheet.
//
// A covers.css rule is "preserved" when it lives inside the delimited
// preserved section (/* Preserved rules: begin */ … /* Preserved rules:
// end */) and no per-game rule has the same normalised selector set and
// body; preserved rules keep applying exactly as before (they are emitted
// first, so a per-game rule still wins any future same-property conflict).
// Per-game sections are generated exclusively from their source files, so
// editing a per-game rule can no longer leave the old rule behind as a
// "preserved" rule (L2-P2-18). Rules inside @-rules are not supported:
// if a -cover selector ever appears inside one, this script fails loudly
// instead of silently dropping or misplacing it.
//
// Run `npm run build:covers` to regenerate, `npm run check:covers`
// (--check) to fail when the committed file is stale.

import { readFileSync, writeFileSync } from 'node:fs';
import { GAMES } from '../data/games.js';
import { planGameSharedStyles } from './build-game-shared-styles.mjs';

const coversPath = new URL('../assets/styles/covers.css', import.meta.url);
const stylesDir = new URL('../assets/styles/', import.meta.url);

function splitSelectors(selector) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const char of selector) {
    if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseRules(text, source) {
  // Returns top-level rules as { raw, selectors, body }. Comments between
  // rules are dropped: the generated file carries its own section headers,
  // and keeping source comments in `raw` would duplicate those headers on
  // every regeneration (breaking --check idempotence).
  const rules = [];
  let i = 0;
  const skipTrivia = () => {
    while (i < text.length) {
      if (text.startsWith('/*', i)) {
        const end = text.indexOf('*/', i + 2);
        i = end === -1 ? text.length : end + 2;
      } else if (/\s/.test(text[i])) {
        i += 1;
      } else {
        break;
      }
    }
  };
  while (true) {
    skipTrivia();
    if (i >= text.length) break;
    const brace = text.indexOf('{', i);
    if (brace === -1) break;
    const selector = text.slice(i, brace).trim();
    let depth = 0;
    let j = brace;
    while (j < text.length) {
      if (text[j] === '{') depth += 1;
      else if (text[j] === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
      j += 1;
    }
    const body = text.slice(brace + 1, j);
    const raw = text.slice(i, j + 1).replace(/\s+$/, '');
    if (selector.startsWith('@')) {
      // A -cover rule nested inside an @-rule (e.g. @media) cannot be
      // lifted out verbatim without changing when it applies, so refuse
      // loudly instead of silently dropping or misplacing it. Only the
      // nested selectors count here: a --cover-* variable in a declaration
      // (e.g. var(--cover-letter-color)) is not a cover rule.
      const nested = parseRules(body, source);
      if (nested.some(rule => rule.selectors.some(part => part.includes('-cover')))) {
        throw new Error(`${source}: -cover rule inside ${selector.split(' ')[0]} is not supported`);
      }
    } else if (selector) {
      rules.push({ raw, selectors: splitSelectors(selector), body });
    }
    i = j + 1;
  }
  return rules;
}

const normalise = value => value.replace(/\s+/g, ' ').trim();
const ruleKey = rule => [
  rule.selectors.map(normalise).sort().join(','),
  normalise(rule.body),
].join('\n');

function coverRules(path, source) {
  return parseRules(readFileSync(path, 'utf8'), source)
    .filter(rule => rule.selectors.some(part => part.includes('-cover')));
}

function cssFileFor(gameId) {
  for (const name of [`${gameId}.css`, `game-${gameId}.css`]) {
    try {
      readFileSync(new URL(name, stylesDir));
      return name;
    } catch {
      // Try the next candidate.
    }
  }
  throw new Error(`No stylesheet for game "${gameId}" (looked for ${gameId}.css, game-${gameId}.css)`);
}

const extracted = [];
const extractedKeys = new Set();
for (const game of GAMES) {
  const name = cssFileFor(game.id);
  const rules = coverRules(new URL(name, stylesDir), name);
  for (const rule of rules) extractedKeys.add(ruleKey(rule));
  if (rules.length) extracted.push({ game: game.id, rules });
}

const currentText = readFileSync(coversPath, 'utf8');
const current = parseRules(currentText.replace(/^@import [^;]+;\n/gm, ''), 'covers.css');
// L2-P2-18: preserved rules are read ONLY from the delimited preserved
// section. On the first run (no markers yet) the whole file is the
// migration source: every currently-preserved rule moves inside the
// markers once, and later runs never resurrect a stale generated rule.
const preservedBegin = '/* Preserved rules: begin */';
const preservedEnd = '/* Preserved rules: end */';
const beginAt = currentText.indexOf(preservedBegin);
const endAt = currentText.indexOf(preservedEnd);
const preservedSource = beginAt !== -1 && endAt > beginAt
  ? parseRules(currentText.slice(beginAt + preservedBegin.length, endAt), 'covers.css (preserved section)')
  : current;
const preserved = preservedSource.filter(rule =>
  rule.selectors.some(part => part.includes('-cover')) && !extractedKeys.has(ruleKey(rule)));

const clean = text => text.split('\n').map(line => line.replace(/\s+$/, '')).join('\n');
const sections = [];
for (const { game, rules } of extracted) {
  sections.push(`/* ${game} */\n${rules.map(rule => clean(rule.raw)).join('\n')}`);
}
const preservedText = preserved.map(rule => clean(rule.raw)).join('\n');
const illustrated = readFileSync(new URL('illustrated-covers.css', stylesDir), 'utf8');
const generated = `/* Hình bìa CSS cho các thẻ trong thư viện game. */
/* GENERATED — do not edit by hand. Regenerate with: npm run build:covers */
/* Sources: the per-game stylesheets under assets/styles/ (one section per
   game, in registry order), plus the preserved rules below, which exist
   only in this file. To change cover art, edit the game's own stylesheet. */

/* Preserved rules: cover rules with no per-game source. Do not edit here —
   move the rule into the game's own stylesheet instead. */
/* Preserved rules: begin */
${preservedText}
/* Preserved rules: end */

${sections.join('\n\n')}

${illustrated.trimEnd()}
`;

// Every cover class the registry markup uses must be styled by the
// generated sheet or by the shared games.css (loaded alongside it).
const shared = readFileSync(new URL('games.css', stylesDir), 'utf8');
const coverClasses = new Set();
for (const game of GAMES) {
  for (const match of (game.cover ?? '').matchAll(/class="([^"]+)"/g)) {
    for (const name of match[1].split(/\s+/)) if (name) coverClasses.add(name);
  }
}
for (const name of [...coverClasses].sort()) {
  const pattern = new RegExp(`\\.${name}(?![\\w-])`);
  if (!pattern.test(generated) && !pattern.test(shared)) {
    throw new Error(`Cover class .${name} has no rule in covers.css or games.css`);
  }
}

if (process.argv.includes('--check')) {
  const existing = readFileSync(coversPath, 'utf8');
  if (generated !== existing) {
    throw new Error('Stale covers.css: npm run build:covers');
  }
} else {
  const sharedLinks = planGameSharedStyles(new URL('..', import.meta.url), { coversCss: generated });
  writeFileSync(coversPath, generated);
  sharedLinks.write();
}
console.log(`Covers: ${extracted.reduce((sum, section) => sum + section.rules.length, 0)} rules from ${extracted.length} games, ${preserved.length} preserved`);
