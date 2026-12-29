// The Regex tool's "% increased damage" options find the lines items really carry, and not the flat "Adds …" ones.
const test = require('node:test');
const assert = require('node:assert/strict');
const vendor = require('../../data/vendor.json');

const group = vendor.groups.find((g) => g.name === '% increased damage');
const found = (label, line) => new RegExp(group.options.find((o) => o.label === label).re, 'i').test(line);

test('each damage type finds its own line', () => {
  for (const type of ['Elemental', 'Fire', 'Cold', 'Lightning', 'Chaos', 'Attack', 'Melee', 'Projectile']) {
    assert.ok(found(type, `25% increased ${type} Damage`), type);
    assert.ok(found('Any', `25% increased ${type} Damage`), type);
    assert.ok(!found(type, `Adds 3 to 7 ${type} Damage`), type);
  }
  assert.ok(found('Minion', 'Minions deal 30% increased Damage'));
  assert.ok(found('Any', '30% increased Damage'));
  assert.ok(!found('Fire', '25% increased Cold Damage'));
});
