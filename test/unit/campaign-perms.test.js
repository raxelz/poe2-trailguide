// The permanent buffs the route hands out (renderer/features/campaign/perms.js): which steps give one, and how they are added up.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'campaign', 'perms.js')).href);
const perm = (text, done) => ({ kind: 'perm', text, ...(done ? { done: true } : {}) });

test('isPower: a step that gives anything counts, one with no rewards does not', async () => {
  const p = await load();
  assert.equal(p.isPower({ rewards: [perm('x')] }), true);
  assert.equal(p.isPower({ rewards: [] }), false);
  assert.equal(p.isPower({}), false);
});

test('zonePower: "perm" when any step gives a permanent buff, "loot" for other rewards only, nothing otherwise', async () => {
  const p = await load();
  assert.equal(p.zonePower({ tasks: [{ rewards: [{ kind: 'item', text: 'a' }] }, { rewards: [perm('+1 Spirit')] }] }), 'perm');
  assert.equal(p.zonePower({ tasks: [{ rewards: [{ kind: 'gem', text: 'a' }] }] }), 'loot');
  assert.equal(p.zonePower({ tasks: [{}, { rewards: [] }] }), '');
  assert.equal(p.zonePower({ tasks: [] }), '');
});

test('mainPerms: the permanent rewards of a step, without the "(alt)" alternatives and the other kinds', async () => {
  const p = await load();
  const t = { rewards: [perm('+10% Cold Resistance'), perm('+10% Fire Resistance (alt)'), { kind: 'gem', text: 'Fireball' }] };
  assert.deepEqual(p.mainPerms(t).map((r) => r.text), ['+10% Cold Resistance']);
  assert.deepEqual(p.mainPerms({}), []);
});

test('a "link" reward marks the zone as one with a permanent buff, but is not counted as a buff itself', async () => {
  const p = await load();
  const t = { id: 'a', rewards: [{ kind: 'item', text: 'Shark Fin' }, { kind: 'perm', link: true, text: 'Hand it in elsewhere' }] };
  assert.equal(p.zonePower({ tasks: [t] }), 'perm');
  assert.deepEqual(p.mainPerms(t), []);
  assert.deepEqual(p.permList([{ tasks: [t] }]), []);
});

test('permChips adds "+N% Something" rewards together, and lists anything else as it is', async () => {
  const p = await load();
  const chips = p.permChips([perm('+10% Cold Resistance'), perm('+10% Cold Resistance'), perm('+30 Spirit'), perm('2 Passive Skill Points'), perm('A strange reward')]);
  assert.deepEqual(chips.map((c) => c.text), ['+30 Spirit', '+20% Cold Resistance', '2 Passive Skill Points', 'A strange reward']);
  assert.ok(chips.every((c) => c.state === ''));
});

test('permChips: "(alt)" style notes in brackets do not split a sum', async () => {
  const p = await load();
  assert.deepEqual(p.permChips([perm('+10% Cold Resistance'), perm('+10% Cold Resistance (Act 2)')]).map((c) => c.text), ['+20% Cold Resistance']);
});

test('permChips puts passive points first, then Spirit, then Life, then the rest of the sums', async () => {
  const p = await load();
  const text = p.permChips([perm('+5% Cold Resistance'), perm('+10 Life'), perm('+30 Spirit'), perm('+1 Skill Points')]).map((c) => c.text);
  assert.deepEqual(text, ['+1 Skill Points', '+30 Spirit', '+10 Life', '+5% Cold Resistance']);
});

test('permChips: the state is done when all of it is obtained, part when some is, and the text shows how much', async () => {
  const p = await load();
  assert.deepEqual(p.permChips([perm('+10% Cold Resistance', true), perm('+10% Cold Resistance', true)]), [{ text: '+20% Cold Resistance', state: 'done' }]);
  assert.deepEqual(p.permChips([perm('+10% Cold Resistance', true), perm('+10% Cold Resistance')]), [{ text: '+10/20% Cold Resistance', state: 'part' }]);
  assert.deepEqual(p.permChips([perm('+10% Cold Resistance')]), [{ text: '+10% Cold Resistance', state: '' }]);
  assert.deepEqual(p.permChips([perm('A', true), perm('A')]), [{ text: 'A', state: 'part' }]);
  assert.deepEqual(p.permChips([perm('A', true)]), [{ text: 'A', state: 'done' }]);
  assert.deepEqual(p.permChips([]), []);
});

test('sumPerms is the texts of the chips', async () => {
  const p = await load();
  assert.deepEqual(p.sumPerms([perm('+10% Cold Resistance'), perm('+10% Cold Resistance', true)]), ['+10/20% Cold Resistance']);
});

test('permList: every step that gives a permanent buff, in route order, with its zone, index and alternatives', async () => {
  const p = await load();
  const t1 = { id: 'a', rewards: [perm('+1 Spirit'), perm('+2 Spirit (alt)')] }, t2 = { id: 'b', rewards: [{ kind: 'gem', text: 'g' }] }, t3 = { id: 'c', rewards: [perm('+3 Life')] }, t4 = { id: 'd' };
  const flat = [{ name: 'Z1', tasks: [t1, t2] }, { name: 'Z2', tasks: [t4, t3] }];
  const list = p.permList(flat);
  assert.deepEqual(list.map((x) => [x.gi, x.z.name, x.t.id, x.main.length, x.alt.length]), [[0, 'Z1', 'a', 1, 1], [1, 'Z2', 'c', 1, 0]]);
  assert.deepEqual(p.permList([]), []);
});
