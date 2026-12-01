const { test, expect } = require('@playwright/test');

test('every relation member resolves to a character or an allowed plain label', async () => {
  const { STORIES } = await import('../data/stories.js');
  const { parseRelation } = await import('../src/features/novel/relations.js');
  for (const { id } of STORIES) {
    const { STORY_INFO } = await import(`../data/${id}/info.js`);
    for (const relation of STORY_INFO.quanHe ?? []) {
      const { members, label } = parseRelation(relation, STORY_INFO.nhanVat ?? [], id);
      const [names, ...labelParts] = relation.split(': ');
      expect(members.map(({ name }) => name), `${id}: ${relation}`).toEqual(names.split(' — '));
      expect(label).toBe(labelParts.join(': '));
      for (const { name, character, plainLabel } of members) {
        expect(Boolean(character) || plainLabel, `${id}: ${name}`).toBe(true);
      }
    }
  }
});
