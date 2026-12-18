import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DAY = 86_400_000;
const MAX_AGE_DAYS = 7;
const PRIMARY_SOURCES = Object.freeze({
  openai: ['openai.com', 'www.openai.com', 'help.openai.com', 'developers.openai.com'],
  google: ['blog.google', 'developers.google.com', 'research.google', 'deepmind.google', 'support.google.com'],
  microsoft: ['blogs.microsoft.com', 'news.microsoft.com', 'www.microsoft.com', 'learn.microsoft.com'],
  aws: ['aws.amazon.com', 'www.aboutamazon.com'],
  anthropic: ['anthropic.com', 'www.anthropic.com', 'docs.anthropic.com'],
  nvidia: ['nvidia.com', 'www.nvidia.com', 'blogs.nvidia.com', 'nvidianews.nvidia.com', 'developer.nvidia.com'],
  amd: ['amd.com', 'www.amd.com', 'ir.amd.com'],
  mistral: ['mistral.ai', 'www.mistral.ai', 'docs.mistral.ai'],
  mit: ['news.mit.edu', 'www.csail.mit.edu'],
});
const PUBLIC_LICENSE_HOSTS = new Set(['creativecommons.org', 'www.apache.org', 'opensource.org']);
const TRACKING = /^(utm_[a-z0-9_]+|fbclid|gclid|msclkid)$/i;
const FIELD = /^[a-z0-9][a-z0-9._:-]{0,127}$/;
const hasText = value => typeof value === 'string' && !!value.trim() && value.length <= 2000;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function calendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : null;
}

function publicHttps(value) {
  if (!hasText(value) || value !== value.trim() || !/^https:\/\//i.test(value)
      || /[\u0000-\u0020\u007f\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

function normalizeSource(publisher, value) {
  const url = publicHttps(value);
  if (!url || url.pathname === '/' || !Object.hasOwn(PRIMARY_SOURCES, publisher) || !PRIMARY_SOURCES[publisher].includes(url.hostname)) return null;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING.test(key)) url.searchParams.delete(key);
  }
  // Do not reorder repeated values; meaningful query params and paths survive.
  url.searchParams.sort();
  return url.href;
}

function rightsLink(publisher, value) {
  const url = publicHttps(value);
  if (!url || url.pathname === '/') return null;
  return normalizeSource(publisher, value) || (PUBLIC_LICENSE_HOSTS.has(url.hostname) ? url.href : null);
}

function identity(record) {
  if (!isRecord(record)) return null;
  const { eventKey, publisher, sourceEventId, sourceUrl } = record;
  if (typeof publisher !== 'string' || typeof eventKey !== 'string' || !FIELD.test(eventKey)
      || typeof sourceEventId !== 'string' || !FIELD.test(sourceEventId)) return null;
  const canonicalSource = normalizeSource(publisher, sourceUrl);
  if (!canonicalSource) return null;
  return { eventKey, publisher, sourceEventId, canonicalSource };
}

function validate(record, asOf) {
  const issues = [];
  const id = identity(record);
  if (!isRecord(record)) return { issues: ['invalid-record'] };
  if (!id) issues.push('invalid-source-identity');
  const event = calendarDate(record.eventDate);
  const published = calendarDate(record.publishedDate);
  const updated = Object.hasOwn(record, 'updatedDate') ? calendarDate(record.updatedDate) : published;
  if ([event, published, updated].some(value => value === null)
      || event > published || published > updated || updated > asOf) issues.push('invalid-date-sequence');
  else if ((asOf - event) / DAY > MAX_AGE_DAYS) issues.push('stale-event');

  if (!hasText(record.headline) || !hasText(record.lede)
      || record.headline.trim() === record.lede.trim()) issues.push('invalid-draft-text');
  if (!Array.isArray(record.evidence) || !record.evidence.length || record.evidence.length > 20
      || record.evidence.some(item => !isRecord(item) || !hasText(item.claim)
        || !hasText(item.scope) || !hasText(item.certainty)
        || typeof item.publisher !== 'string' || !normalizeSource(item.publisher, item.url)
        || calendarDate(item.sourceDate) === null || calendarDate(item.sourceDate) > asOf)) issues.push('invalid-evidence');

  let image = null;
  if (record.image !== undefined && record.image !== null) {
    const value = record.image;
    // Explicit provenance is necessary but not sufficient: the report still
    // requires an editor to inspect the precise grant and image.
    if (!isRecord(value) || value.rightsStatus !== 'documented'
        || !normalizeSource(record.publisher, value.sourcePage)
        || !rightsLink(record.publisher, value.rightsUrl)
        || !hasText(value.credit) || !hasText(value.license)
        || !hasText(value.allowedUse) || !hasText(value.alt)
        || calendarDate(value.checkedDate) === null || calendarDate(value.checkedDate) > asOf) {
      issues.push('undocumented-image-rights');
    } else {
      image = {
        sourcePage: normalizeSource(record.publisher, value.sourcePage),
        rightsUrl: rightsLink(record.publisher, value.rightsUrl),
        credit: value.credit, license: value.license, allowedUse: value.allowedUse, rightsStatus: 'documented',
        alt: value.alt, checkedDate: value.checkedDate,
      };
    }
  }
  return { issues, id, image };
}

function keys({ eventKey, publisher, sourceEventId, canonicalSource }) {
  return [`event:${eventKey}`, `source:${publisher}/${sourceEventId}`, `url:${canonicalSource}`];
}

export function intake(input, { asOf } = {}) {
  const cutoff = calendarDate(asOf);
  if (cutoff === null) throw new TypeError('Use --as-of YYYY-MM-DD.');
  if (!isRecord(input) || !Array.isArray(input.candidates)
      || (Object.hasOwn(input, 'seen') && !Array.isArray(input.seen))) {
    throw new TypeError('Expected { candidates: [], seen?: [] }.');
  }
  const parent = new Map();
  const find = key => {
    if (!parent.has(key)) parent.set(key, key);
    let root = key;
    while (parent.get(root) !== root) root = parent.get(root);
    while (key !== root) {
      const next = parent.get(key);
      parent.set(key, root);
      key = next;
    }
    return root;
  };
  const join = aliases => {
    const root = find(aliases[0]);
    aliases.slice(1).forEach(alias => parent.set(find(alias), root));
  };
  const priorKeys = new Set();
  (input.seen ?? []).forEach((record, index) => {
    const id = identity(record);
    if (!id) throw new TypeError(`Invalid seen record at index ${index}.`);
    const aliases = keys(id);
    join(aliases);
    aliases.forEach(key => priorKeys.add(key));
  });
  // Group before deciding. A later valid record may connect an apparently new
  // alias with a known event through a different source or normalized URL.
  const validated = input.candidates.map(record => validate(record, cutoff));
  for (const { issues, id } of validated) {
    if (!issues.length) join(keys(id));
  }
  const seenGroups = new Set([...priorKeys].map(find));
  const used = new Set(priorKeys);

  const records = input.candidates.map((record, index) => {
    const { issues, id, image } = validated[index];
    if (issues.length) return { index, eventKey: id?.eventKey ?? null, status: 'blocked', reasons: issues };
    const aliases = keys(id);
    const group = find(aliases[0]);
    const matches = aliases.filter(key => used.has(key));
    aliases.forEach(key => used.add(key));
    if (seenGroups.has(group)) {
      return {
        index, eventKey: id.eventKey, status: 'blocked',
        reasons: ['duplicate'], matches, viaLinkedAlias: !matches.length,
      };
    }
    seenGroups.add(group);

    return {
      index, ...id, status: 'needs-editor-review',
      eventDate: record.eventDate, publishedDate: record.publishedDate,
      updatedDate: record.updatedDate ?? null,
      draft: { headline: record.headline.trim(), lede: record.lede.trim() },
      evidence: record.evidence.map(item => ({
        claim: item.claim, scope: item.scope, certainty: item.certainty, sourceDate: item.sourceDate,
        publisher: item.publisher, url: normalizeSource(item.publisher, item.url),
      })),
      image,
    };
  });
  return { asOf, maxEventAgeDays: MAX_AGE_DAYS, policy: 'draft-only', records };
}

function main(args) {
  if (args.length !== 3 || args[1] !== '--as-of') throw new TypeError(
    'Usage: node scripts/editorial-intake.mjs <local-input.json> --as-of YYYY-MM-DD',
  );
  const input = JSON.parse(readFileSync(args[0], 'utf8'));
  console.log(JSON.stringify(intake(input, { asOf: args[2] }), null, 2));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
