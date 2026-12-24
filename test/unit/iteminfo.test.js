const test = require('node:test');
const assert = require('node:assert/strict');
const { compact, clean } = require('../../iteminfo.js');
const golden = require('./golden.js');

test('clean removes the markup of the game text', () => {
  assert.equal(clean('Gives [ItemRarity|Rare] items\n a [Mirrored] boost'), 'Gives Rare items a Mirrored boost');
  assert.equal(clean(null), '');
});

test('compact keeps what an item does, by lowercase name', () => {
  const bases = {
    a: { name: 'Orb of Testing', drop_level: 12, properties: { description: 'Makes a [Mirrored] thing', directions: 'Use it', stack_size: 20 } },
    b: { name: 'Hidden', release_state: 'unreleased', properties: { description: 'x' } },
    c: { name: 'Nothing', properties: {} },
    d: { name: 'Orb of Testing', properties: { description: 'Second one with the same name' } },
    e: { name: 'Rune', properties: { description: '' } },
  };
  const augments = { e: { categories: { Weapon: { stat_text: ['+10 [Damage]'] }, Wand: { stat_text: ['+10 [Damage]'] } } } };
  golden('iteminfo-compact', compact(bases, augments));
});
