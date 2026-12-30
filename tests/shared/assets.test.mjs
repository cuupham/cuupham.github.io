import assert from 'node:assert/strict';
import test from 'node:test';
import { ASSET_ORIGIN as SITE_ASSET_ORIGIN } from '../../scripts/site-config.mjs';
import { ASSET_ORIGIN, assetUrl } from '../../src/features/shared/assets.js';

test('ASSET_ORIGIN stays in sync with scripts/site-config.mjs', () => {
  assert.equal(ASSET_ORIGIN, SITE_ASSET_ORIGIN);
});

test('assetUrl strips leading slashes and joins against ASSET_ORIGIN', () => {
  assert.equal(assetUrl('assets/images/cover.webp'), `${ASSET_ORIGIN}/assets/images/cover.webp`);
  assert.equal(assetUrl('/assets/images/cover.webp'), `${ASSET_ORIGIN}/assets/images/cover.webp`);
  assert.equal(assetUrl('///assets/images/cover.webp'), `${ASSET_ORIGIN}/assets/images/cover.webp`);
});
