import { validateStoryTechniques } from './validate-techniques.mjs';
import { resolve } from 'node:path';
import { assertReleaseDate } from '../../src/features/catalog/dates.js';
// Bootstrap gate: node tools/proper-names/verify-bootstrap.mjs <serial>
import assert from 'node:assert/strict';
import { STORIES } from '../../data/stories.js';
import { PROPER_NAME_SEEDS } from '../../src/features/novel/proper-name-seeds.js';
import { namesFromInfo } from '../../src/features/novel/proper-names.js';
const id = process.argv[2];
const story = STORIES.find(story => story.id === id);
assert(story, `Unknown serial: ${id}`);
assertReleaseDate(story.releasedAt, id);
assert.equal(story.highlightProperNames, true, `${id}: bootstrap requires highlightProperNames=true`);
const { STORY_INFO } = await import(`../../data/${id}/info.js`);
await validateStoryTechniques(resolve(import.meta.dirname, '../..'), id, STORY_INFO, { bootstrap: true });
const seeds = PROPER_NAME_SEEDS[id];
assert(seeds?.length > 0, `${id}: regenerate proper-name seeds`);
for (const name of namesFromInfo(STORY_INFO)) {
  assert(seeds.includes(name), `${id}: missing canon seed ${name}`);
}
console.log(JSON.stringify({ serial: id, seeds: seeds.length, verified: true }));
