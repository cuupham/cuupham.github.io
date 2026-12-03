const nameKey = (name) => name.trim().normalize('NFC').toLowerCase();

const aliases = {
  'doi-tuan-hanh-so-khong': new Map([['bãi', 'đội trưởng bãi']]),
  'nguoi-vay-trong-luong': new Map([['sen', 'bác sen']]),
};

const plainLabels = {
  'chuyen-sinh-di-gioi': new Set(['người làng', 'trạm', 'lò gốm', 'cộng đồng', 'gia đình']),
  'doi-tuan-hanh-so-khong': new Set(['đội số không']),
  'sieu-nang-hoc-duong': new Set(['anh trai', 'em gái']),
  'muoi-nam-giu-kiem-ben-song': new Set(['nhà thu thủy']),
};

function findCharacter(name, characters, storyId) {
  const key = aliases[storyId]?.get(name) ?? name;
  return characters.find((character) => nameKey(character.ten) === key)
    ?? characters.find((character) => nameKey(character.ten).endsWith(' ' + key));
}

export function parseRelation(relation, characters, storyId) {
  const labelIndex = relation.indexOf(': ');
  const names = labelIndex === -1 ? relation : relation.slice(0, labelIndex);
  const label = labelIndex === -1 ? '' : relation.slice(labelIndex + 2);
  const members = names.split(' — ').map((name) => {
    const key = nameKey(name);
    return {
      name,
      character: findCharacter(key, characters, storyId),
      plainLabel: plainLabels[storyId]?.has(key) ?? false,
    };
  });
  return { members, label };
}
