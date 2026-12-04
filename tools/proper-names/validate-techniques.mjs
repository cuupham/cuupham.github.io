import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { createLabelMatcher } from '../../src/features/novel/proper-names.js';

const positive = n => Number.isSafeInteger(n) && n > 0;
const labelPattern = /^[\p{L}\p{M}\p{N}]+(?:[-’'][\p{L}\p{M}\p{N}]+)*(?: [\p{L}\p{M}\p{N}]+(?:[-’'][\p{L}\p{M}\p{N}]+)*)+$/u;

// Pure contract, also used by bootstrap and fixture tests. Missing legacy metadata
// is grandfathered; declared metadata fails closed. Plans hold ids, never cards.
export function validateTechniques(info, chapters, { bootstrap = false, bible = '', plan = {} } = {}) {
  const declared = Object.hasOwn(info, 'kyThuat') || Object.hasOwn(info, 'highlightTechniques');
  if (!declared && !bootstrap) return;
  assert(Array.isArray(info.kyThuat), 'kyThuat must be an explicit array (empty valid)');
  const policy = info.highlightTechniques;
  assert(policy && positive(policy.fromChapter) && policy.mode === 'first-per-chapter', 'invalid highlightTechniques gate/mode');
  if (bootstrap) assert.equal(policy.fromChapter, 1, 'new bootstrap gate must be chapter 1');
  const frontier = Math.max(0, ...chapters.map(c => c.soChuong));
  // A rollout may skip an already authored/in-flight batch. Never cap the gate
  // to frontier+1: unpublished old-brief chapters can already exist privately.
  const ids = new Set();
  const labels = new Set();
  for (const t of info.kyThuat) {
    assert(t && typeof t.id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t.id) && !ids.has(t.id), 'invalid/duplicate technique id');
    ids.add(t.id);
    assert(Array.isArray(t.aliases), `${t.id}: aliases must be array`);
    assert(positive(t.firstNamedChapter) && t.firstNamedChapter <= frontier, `${t.id}: invalid/unpublished debut`);
    for (const text of [t.ten, ...t.aliases]) {
      assert(typeof text === 'string' && text === text.normalize('NFC') && labelPattern.test(text), `${t.id}: invalid/ambiguous full label`);
      assert(!labels.has(text), `${t.id}: duplicate label/alias`);
      labels.add(text);
    }
    if (Object.hasOwn(t, 'canonicalFromChapter')) {
      assert(positive(t.canonicalFromChapter) && t.canonicalFromChapter > t.firstNamedChapter && t.aliases.length > 0, `${t.id}: invalid temporal rename`);
      const canonical = createLabelMatcher([{ text: t.ten }]);
      const historical = createLabelMatcher(t.aliases.map(text => ({ text })));
      const debut = matcher => Math.min(...chapters.filter(c => c.noiDung.some(p => matcher(p).length)).map(c => c.soChuong));
      assert.equal(debut(historical), t.firstNamedChapter, `${t.id}: historical alias debut mismatch`);
      const named = debut(canonical);
      assert(named >= t.canonicalFromChapter, `${t.id}: premature canonical label`);
      if (frontier >= t.canonicalFromChapter) assert(Number.isFinite(named), `${t.id}: canonical debut required at reached rename frontier`);
    }
    const match = createLabelMatcher([t.ten, ...t.aliases].map(text => ({ text })));
    const appearances = chapters.filter(c => c.noiDung.some(p => match(p).length));
    assert.equal(Math.min(...appearances.map(c => c.soChuong)), t.firstNamedChapter, `${t.id}: debut mismatch/premature label`);
    assert(bible.includes(`technique:${t.id}`), `${t.id}: missing keyed BIBLE mechanics`);
  }
  function refs(node) {
    if (!node || typeof node !== 'object') return;
    if (Object.hasOwn(node, 'kyThuat')) assert.fail('plan must reference technique ids, not duplicate kyThuat cards');
    if (Object.hasOwn(node, 'techniqueRefs')) {
      assert(Array.isArray(node.techniqueRefs), 'techniqueRefs must be array');
      for (const id of node.techniqueRefs) assert(ids.has(id), `unresolved technique ref: ${id}`);
    }
    for (const value of Object.values(node)) if (value && typeof value === 'object') refs(value);
  }
  refs(plan);
  for (const c of chapters.filter(c => c.soChuong >= policy.fromChapter)) {
    for (const p of c.noiDung) assert(!/\*\*|<\/?strong\b/iu.test(p), `chapter ${c.soChuong}: authored bold markup forbidden`);
  }
}

export async function validateStoryTechniques(root, id, info, options = {}) {
  if (!Object.hasOwn(info, 'kyThuat') && !Object.hasOwn(info, 'highlightTechniques') && !options.bootstrap) return;
  const chapters = [];
  for (const tap of Object.values(info).filter(v => Array.isArray(v?.cacChuong))) {
    for (const c of tap.cacChuong) {
      const { CHUONG } = await import(pathToFileURL(join(root, 'data', id, tap.id, `chuong-${c.soChuong}.js`)));
      assert.equal(CHUONG.soChuong, c.soChuong, 'chapter metadata number mismatch');
      assert(Array.isArray(CHUONG.noiDung) && CHUONG.noiDung.every(p => typeof p === 'string'), 'invalid chapter paragraphs');
      chapters.push(CHUONG);
    }
  }
  const bible = readFileSync(join(root, 'data', id, 'BIBLE.md'), 'utf8');
  const plan = JSON.parse(readFileSync(join(root, 'data', id, 'series.json'), 'utf8'));
  validateTechniques(info, chapters, { ...options, bible, plan });
}
