import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { intake } from '../scripts/editorial-intake.mjs';

const asOf = '2026-12-18';
const candidate = overrides => ({
  eventKey: 'sample-20261216',
  publisher: 'mit',
  sourceEventId: 'sample-lab-result',
  sourceUrl: 'https://news.mit.edu/2026/sample-result',
  eventDate: '2026-12-16',
  publishedDate: '2026-12-17',
  headline: 'Kết quả thử nghiệm mẫu',
  lede: 'Đây là dữ liệu giả để kiểm tra quy trình duyệt.',
  evidence: [{
    claim: 'Một kết quả mẫu',
    scope: 'Chỉ bộ dữ liệu giả lập',
    certainty: 'Ví dụ',
    publisher: 'mit',
    url: 'https://news.mit.edu/2026/sample-result',
    sourceDate: '2026-12-17',
  }],
  ...overrides,
});
const report = records => intake({ candidates: records }, { asOf }).records;

test('valid candidate remains draft-only even if input claims its own approval', () => {
  const [result] = report([candidate({ approved: true, status: 'published', approvedBy: 'unverified input' })]);
  assert.equal(result.status, 'needs-editor-review');
  assert.deepEqual(result.draft, { headline: 'Kết quả thử nghiệm mẫu', lede: 'Đây là dữ liệu giả để kiểm tra quy trình duyệt.' });
  assert.equal(result.image, null);
  assert(!Object.hasOwn(result, 'approvedBy'));
});

test('tracking and fragment variants deduplicate but meaningful queries do not', () => {
  const [first, duplicate, other] = report([
    candidate({ sourceUrl: 'https://NEWS.MIT.EDU:443/2026/sample-result?v=2&UTM_source=rss#section' }),
    candidate({ eventKey: 'renamed', sourceEventId: 'different-slug', sourceUrl: 'https://news.mit.edu/2026/sample-result?v=2' }),
    candidate({ eventKey: 'different-event', sourceEventId: 'another-article', sourceUrl: 'https://news.mit.edu/2026/sample-result?v=3' }),
  ]);
  assert.equal(first.canonicalSource, 'https://news.mit.edu/2026/sample-result?v=2');
  assert.deepEqual(duplicate.reasons, ['duplicate']);
  assert.equal(other.status, 'needs-editor-review');
});

test('duplicate detection covers a known event across publishers and scoped source IDs', () => {
  const published = candidate({ sourceUrl: 'https://news.mit.edu/2026/older-slug' });
  const { records } = intake({
    seen: [published],
    candidates: [
      candidate({ publisher: 'google', sourceUrl: 'https://blog.google/technology/sample' }),
      candidate({ sourceUrl: 'https://news.mit.edu/2026/new-slug', eventKey: 'another-name' }),
      candidate({ publisher: 'google', sourceUrl: 'https://blog.google/technology/independent', eventKey: 'independent' }),
    ],
  }, { asOf });
  assert.deepEqual(records[0].matches, ['event:sample-20261216']);
  assert.deepEqual(records[1].matches, ['source:mit/sample-lab-result']);
  // Aliases from valid duplicates catch an attempted re-introduction later in the batch.
  assert.deepEqual(records[2].matches, ['source:google/sample-lab-result']);
});

test('updated and republished dates do not refresh a stale event', () => {
  const [stale, edge] = report([
    candidate({ eventDate: '2026-12-10', publishedDate: '2026-12-18', updatedDate: asOf }),
    candidate({ eventDate: '2026-12-11', updatedDate: asOf }),
  ]);
  assert.deepEqual(stale.reasons, ['stale-event']);
  assert.equal(edge.status, 'needs-editor-review');
});

test('reject impossible dates, inverted publication, and future updates', () => {
  const data = [
    candidate({ eventDate: '2026-02-30' }),
    candidate({ eventDate: '2026-12-18', publishedDate: '2026-12-17' }),
    candidate({ updatedDate: '2026-12-19' }),
    candidate({ updatedDate: null }),
  ];
  for (const item of report(data)) assert.deepEqual(item.reasons, ['invalid-date-sequence']);
});

test('reject lookalikes, misattributions, credentials, HTTP, and generic homepage', () => {
  for (const sourceUrl of [
    'https://news.mit.edu.success.example/test', 'https://news.mit.edu@success.example/test',
    'https://blog.google/primary', 'https://user@news.mit.edu/primary',
    'http://news.mit.edu/primary', 'https://news.mit.edu:8080/primary', 'https://news.mit.edu/',
  ]) assert.deepEqual(report([candidate({ sourceUrl })])[0].reasons, ['invalid-source-identity']);
});

test('missing evidence or an unauthenticated source in an evidence record blocks review', () => {
  assert.deepEqual(report([candidate({ evidence: [] })])[0].reasons, ['invalid-evidence']);
  const evidence = [{ ...candidate().evidence[0], url: 'https://notmit.example/report' }];
  assert.deepEqual(report([candidate({ evidence })])[0].reasons, ['invalid-evidence']);
});

test('an image needs documented rights for the intended use, not just a public URL or credit', () => {
  const image = {
    sourcePage: 'https://news.mit.edu/2026/sample-result',
    rightsUrl: 'https://creativecommons.org/licenses/by/4.0/',
    rightsStatus: 'documented',
    credit: 'Example author', license: 'CC BY 4.0',
    allowedUse: 'Reproduction with credit in this sample article', alt: 'Example image',
    checkedDate: asOf,
  };
  for (const overrides of [{ rightsStatus: 'unknown' }, { allowedUse: '' }, { rightsUrl: 'https://unknown.example/license' }]) {
    assert.deepEqual(report([candidate({ image: { ...image, ...overrides } })])[0].reasons, ['undocumented-image-rights']);
  }
  const [result] = report([candidate({ image })]);
  assert.equal(result.status, 'needs-editor-review');
  assert.deepEqual(result.image, image);
});

test('invalid input and corrupt prior ledger fail, rather than discarding known identities', () => {
  assert.throws(() => intake({ candidates: [], seen: [{ eventKey: 'incomplete' }] }, { asOf }), /Invalid seen record/);
  assert.throws(() => intake({ candidates: [] }, { asOf: '2026-02-30' }), /--as-of/);
});

test('CLI uses local JSON and prints review report; input is not rewritten', () => {
  const dir = mkdtempSync(join(tmpdir(), 'editorial-intake-'));
  try {
    const filename = join(dir, 'drafts.json');
    const original = JSON.stringify({ candidates: [candidate()] });
    writeFileSync(filename, original);
    const script = fileURLToPath(new URL('../scripts/editorial-intake.mjs', import.meta.url));
    const res = spawnSync(process.execPath, [script, filename, '--as-of', asOf], { encoding: 'utf8' });
    assert.equal(res.status, 0, res.stderr);
    const result = JSON.parse(res.stdout);
    assert.equal(result.policy, 'draft-only');
    assert.equal(result.records[0].status, 'needs-editor-review');
    assert.equal(readFileSync(filename, 'utf8'), original);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a later record linking back to a seen event also blocks an earlier alias', () => {
  const seen = [candidate()];
  const candidates = [
    candidate({ eventKey: 'apparent-new-event', publisher: 'google', sourceEventId: 'source-original', sourceUrl: 'https://blog.google/technology/source' }),
    candidate({ eventKey: 'apparent-new-event' }),
  ];
  const [earlier, linkingRecord] = intake({ candidates, seen }, { asOf }).records;
  assert.equal(earlier.viaLinkedAlias, true);
  assert.deepEqual(earlier.reasons, ['duplicate']);
  assert.equal(linkingRecord.viaLinkedAlias, false);
  assert.deepEqual(linkingRecord.reasons, ['duplicate']);
});
