// The Regex tool's Waystones and Tablets pages: the patterns scripts/waystone-mods.js gives the mods (data/waystones.json), and the
// search features/regex/maps.js makes of the picks, tried on items the way the game copies them.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const { build, atLeast, shortest } = require('../../scripts/waystone-mods.js');
const data = require('../../data/waystones.json');

const load = (file) => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'regex', file)).href);

// the game's search: every quoted term has to match some line of the item, "!" turns a term round
function finds(search, item) {
  const lines = item.split('\n');
  return [...search.matchAll(/"([^"]*)"/g)].every(([, term]) => {
    const not = term.startsWith('!'), re = new RegExp(not ? term.slice(1) : term, 'i');
    return lines.some((l) => re.test(l)) !== not;
  });
}

const WAYSTONE = `Item Class: Waystones
Rarity: Rare
Desolate Route
Waystone (Tier 15)
--------
Waystone Tier: 15
Revives Available: 2 (augmented)
Item Rarity: +27% (augmented)
Pack Size: +18% (augmented)
Monster Rarity: +37% (augmented)
Monster Effectiveness: +26% (augmented)
Waystone Drop Chance: +115% (augmented)
--------
Item Level: 79
--------
Monsters deal 7% of Damage as Extra Fire
Players are periodically Cursed with Enfeeble
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.`;

const TABLET = `Item Class: Tablet
Rarity: Rare
Voidtouched Mandate
Abyss Tablet
--------
Item Level: 80
--------
Adds Abysses to a Map
10 uses remaining
--------
Map has 31% increased number of Rare Monsters
Abysses in Map have 18% increased chance to lead to an Abyssal Depths
--------
Can be used in a personal Map Device to add modifiers to a Map.`;

// the picks, by group and button name, as the selection the page keeps; a "!" in front rules the button out
function pick(page, ...names) {
  const sel = {};
  for (const name of names) {
    const [group, label] = name.replace(/^!/, '').split('|'), gi = data[page].groups.findIndex((g) => g.name === group);
    const oi = data[page].groups[gi]?.options.findIndex((o) => o.label === label);
    assert.ok(oi >= 0, name);
    sel[gi + ':' + oi] = name.startsWith('!') ? 'no' : true;
  }
  return sel;
}

test('each mod’s pattern finds that mod and no other on the same kind of item', () => {
  for (const page of ['waystone', 'tablet']) {
    const mods = data[page].groups.flatMap((g) => g.options).filter((o) => o.text);
    assert.ok(mods.length >= 30, page);
    const has = (o, re) => o.text.replace(/#/g, '15').split('\n').some((l) => re.test(l));
    for (const o of mods) {
      assert.deepEqual(mods.filter((m) => has(m, new RegExp(o.re, 'i'))).map((m) => m.label), [o.label], `${page}: ${o.re}`);
    }
  }
});

test('no pattern catches the other lines of an item: the numbers at the top, the name of the base, the help text', () => {
  const plain = (item) => item.split('\n').filter((l) => !/^(Monsters deal|Players are|Map has|Abysses in Map)/.test(l));
  for (const [page, item] of [['waystone', WAYSTONE], ['tablet', TABLET]]) {
    for (const o of data[page].groups.flatMap((g) => g.options).filter((x) => x.text)) {
      assert.deepEqual(plain(item).filter((l) => new RegExp(o.re, 'i').test(l)), [], `${page}: ${o.label} [${o.re}]`);
    }
  }
});

test('“at least n” matches n and up, never below', () => {
  for (const n of [15, 20, 30, 40, 50, 60, 75, 80, 100, 150, 200]) {
    const re = new RegExp(`\\+${atLeast(n)}%`);
    for (let v = 0; v <= 450; v++) assert.equal(re.test(`+${v}%`), v >= n, `${n}: ${v}`);
  }
});

test('each minimum reads its own number of the waystone', () => {
  const line = { 'Waystone drop chance': 'Waystone Drop Chance: +N% (augmented)', 'Item rarity': 'Item Rarity: +N% (augmented)', 'Pack size': 'Pack Size: +N% (augmented)',
    'Monster rarity': 'Monster Rarity: +N% (augmented)', 'Monster effectiveness': 'Monster Effectiveness: +N% (augmented)', 'Revives left': 'Revives Available: N (augmented)' };
  for (const g of data.waystone.groups.filter((x) => x.use === 'min')) {
    for (const o of g.options) {
      const n = parseInt(o.label, 10), re = new RegExp(o.re, 'i');
      assert.ok(re.test(line[g.name].replace('N', n)), `${g.name} ${o.label}`);
      assert.ok(!re.test(line[g.name].replace('N', n - 1)), `${g.name} ${o.label}: ${n - 1}`);
      for (const [other, text] of Object.entries(line)) if (other !== g.name) assert.ok(!re.test(text.replace('N', 400)), `${g.name} reads ${other}`);
    }
  }
});

test('waystones: rule out mods, keep the rewarding ones', async () => {
  const { search } = await load('maps.js');
  const of = (...names) => search(data.waystone.groups, pick('waystone', ...names));
  assert.equal(of(), '');
  assert.equal(of('!Monsters hit harder|Extra fire', 'Pack size|20%+'), '"!extra fire" "ck size: \\+([2-9]\\d|\\d\\d\\d)%"');
  assert.equal(finds(of('!Monsters hit harder|Extra cold'), WAYSTONE), true);
  assert.equal(finds(of('!Monsters hit harder|Extra cold', '!On you|Enfeeble curse'), WAYSTONE), false);
  assert.equal(finds(of('Waystone drop chance|100%+', 'Monster rarity|30%+'), WAYSTONE), true);
  assert.equal(finds(of('Pack size|20%+'), WAYSTONE), false);
  assert.equal(finds(search(data.waystone.groups, { excl: 'desolate | nothing' }), WAYSTONE), false);
});

test('waystones: a mod can be required instead, alone or next to ruled out ones', async () => {
  const { search } = await load('maps.js');
  const groups = data.waystone.groups, both = pick('waystone', 'Monsters hit harder|Extra fire', 'Monsters hit harder|Extra cold', '!On you|Temporal Chains curse');
  assert.equal(search(groups, both), '"!chains" "extra fire|extra cold"');
  assert.equal(finds(search(groups, both), WAYSTONE), true);
  assert.equal(finds(search(groups, { ...both, _join: 'all' }), WAYSTONE), false);
});

test('tablets: a ruled out mod hides the tablet that has it', async () => {
  const { search } = await load('maps.js');
  const sel = pick('tablet', 'Tablet|Abyss', '!Any tablet|#% increased number of Rare Monsters');
  assert.equal(search(data.tablet.groups, sel), '"!number of rare" "abyss tab"');
  assert.equal(finds(search(data.tablet.groups, sel), TABLET), false);
});

test('a click goes through the page’s use, the other one, then nothing; a right click goes straight to the other one', async () => {
  const { wireChip, chipClass } = await load('picks.js');
  const sel = {}, chip = {}, right = () => chip.oncontextmenu({ preventDefault() {} });
  const wire = (more) => wireChip(chip, { sel, key: '0:0', done() {}, ...more });
  const round = () => [0, 1, 2].map(() => { chip.onclick(); return chipClass(sel['0:0']); });
  wire();
  assert.deepEqual(round(), ['on', 'not', '']);
  right(); assert.equal(sel['0:0'], 'no');
  right(); assert.deepEqual(sel, {});
  wire({ first: 'no' });
  assert.deepEqual(round(), ['not', 'on', '']);
  right(); assert.equal(sel['0:0'], true);
  delete sel['0:0'];
  wire({ only: true });
  assert.deepEqual(round(), ['on', '', 'on']);
  right(); assert.equal(sel['0:0'], true);
});

test('the + and − on a button set or clear their own state, whatever the page starts with', async () => {
  const { wireChip, signs } = await load('picks.js');
  const sel = {}, chip = {}, on = (to) => ({ target: { dataset: { to } }, preventDefault() {} });
  wireChip(chip, { sel, key: '0:0', first: 'no', done() {} });
  const after = (to) => { chip.onclick(on(to)); return sel['0:0']; };
  assert.deepEqual(['in', 'in', 'out', 'in', 'out', 'out'].map(after), [true, undefined, 'no', true, 'no', undefined]);
  chip.oncontextmenu(on('out'));
  assert.deepEqual(sel, {}, 'a right click on a sign does nothing');
  assert.match(signs('no'), /data-to="in" aria-pressed="false".*data-to="out" aria-pressed="true"/);
});

test('where only one can be asked for, asking for another replaces it and leaves the ruled out ones', async () => {
  const { wireChip } = await load('picks.js');
  const sel = { '2:0': true, '2:1': 'no', '3:0': true }, chip = {};
  wireChip(chip, { sel, key: '2:2', single: '2', done() {} });
  chip.onclick();
  assert.deepEqual(sel, { '2:1': 'no', '2:2': true, '3:0': true });
});

test('vendor and relic searches leave out what is ruled out', async () => {
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  const { createRegex } = await load('regex.js');
  const R = createRegex({ api: {}, peers: {} });
  R.vendor = { groups: [{ name: 'Mods', options: [{ label: 'Life', re: 'um life' }, { label: 'Mana', re: 'um mana' }] }], presets: { Act: ['Mods|Mana'] } };
  R.sel = { vendor: { '0:0': true, '0:1': 'no', excl: 'quiver' }, relic: { 0: 'no', 1: true, 2: true } };
  assert.equal(R.build(), '"!quiver|um mana" "um life"');
  assert.equal(R.activePreset(), null, 'a ruled out button is not a picked one');
  R.mode = 'relic';
  R.relics = [{ re: 'aaa' }, { re: 'bbb' }, { re: 'ccc' }];
  assert.equal(R.build(), '"!aaa" "bbb|ccc"');
  R.sel.relic._join = 'all';
  assert.equal(R.build(), '"!aaa" "bbb" "ccc"');
});

test('a preset keeps what is ruled out', async () => {
  const { buttons, take, put, holds } = await load('presets.js');
  const table = buttons('waystone', data.waystone), sel = pick('waystone', '!Monsters hit harder|Extra fire', 'Pack size|20%+');
  const preset = take('waystone', table, sel);
  assert.deepEqual(preset.out, ['Monsters hit harder|Extra fire']);
  assert.deepEqual(preset.picks, ['Pack size|20%+']);
  const again = {};
  put('waystone', table, again, preset);
  assert.deepEqual(again, { ...sel, _join: 'any', custom: '', excl: '' });
  assert.equal(holds('waystone', table, sel, preset), true);
  assert.equal(holds('waystone', table, pick('waystone', 'Monsters hit harder|Extra fire', 'Pack size|20%+'), preset), false);
});

test('tablets: kinds are “either”, mods are any of or all of', async () => {
  const { search } = await load('maps.js');
  const sel = pick('tablet', 'Tablet|Abyss', 'Tablet|Ritual', 'Uses left|10', 'Any tablet|#% increased number of Rare Monsters', 'Any tablet|#% increased Pack Size');
  const groups = data.tablet.groups;
  assert.equal(finds(search(groups, sel), TABLET), true);
  assert.equal(finds(search(groups, { ...sel, _join: 'all' }), TABLET), false);
  assert.equal(finds(search(groups, pick('tablet', 'Tablet|Ritual')), TABLET), false);
  assert.ok(search(groups, sel).startsWith('"ritual tab|abyss tab" "^10 uses" "'));
});

test('a tablet kind’s mods are shown while it is picked, while nothing is, or while one of its mods still is', async () => {
  const { shown } = await load('maps.js');
  const names = (sel) => shown(data.tablet.groups, sel).filter(([g]) => g.for).map(([g]) => g.for);
  assert.deepEqual(names({}), ['Breach', 'Expedition', 'Delirium', 'Ritual', 'Overseer', 'Abyss', 'Temple']);
  assert.deepEqual(names(pick('tablet', 'Tablet|Abyss')), ['Abyss']);
  const held = pick('tablet', 'Tablet|Abyss', 'Ritual tablets|Ritual Favours in Map have #% increased chance to be Omens');
  assert.deepEqual(names(held), ['Ritual', 'Abyss']);
});

test('a preset of the tablet page keeps “All of”', async () => {
  const { buttons, take, put } = await load('presets.js');
  const table = buttons('tablet', data.tablet), preset = take('tablet', table, { ...pick('tablet', 'Tablet|Abyss'), _join: 'all' });
  assert.deepEqual(preset, { picks: ['Tablet|Abyss'], custom: '', excl: '', join: 'all' });
  const sel = {};
  put('tablet', table, sel, preset);
  assert.equal(sel._join, 'all');
});

test('a pattern takes whole words where it can, and is tied to an end of the line where nothing else tells them apart', () => {
  assert.equal(shortest(['Map contains # additional Azmeri Spirit'], ['Map contains # additional Azmeri Spirits', 'Map has #% increased chance to contain Azmeri Spirits']), 'spirit$');
  assert.equal(shortest(['Breaches in Map have more'], ['Unstable Breaches in Map have more', 'Delirium in Map have']), '^breaches');
  assert.equal(shortest(['Area has patches of Chilled Ground'], ['Area has patches of Shocked Ground']), 'chilled');
  assert.throws(() => shortest(['Same line'], ['Same line']), /no pattern of its own/);
});

test('a new waystone mod in the game stops the script until it has a name', () => {
  const base = { domain: 'area', name: 'Waystone (Tier 1)', release_state: 'released', tags: ['map'] };
  const mod = { domain: 'area', generation_type: 'prefix', type: 'MapSomethingNew', name: 'Odd', text: 'Monsters are odd', spawn_weights: [{ tag: 'map', weight: 1 }] };
  assert.throws(() => build({ a: mod }, { b: base }), /name these in WAYSTONE: MapSomethingNew/);
});

test('the dots: red and amber on mods, green on the numbers, and "− the red ones" rules out the red and takes them back', async () => {
  const { ruleOutBad, pageHtml } = await load('maps.js');
  const groups = data.waystone.groups;
  const tones = (use) => groups.filter((g) => g.use === use).flatMap((g) => g.options.map((o) => o.tone || ''));
  assert.ok(tones('avoid').includes('bad') && tones('avoid').includes('warn'));
  assert.ok(groups.filter((g) => g.use === 'min').every((g) => g.tone === 'good'), 'every number at the top of a waystone is one where more is better');
  const html = pageHtml('waystone', groups, {});
  assert.ok(html.includes('data-tone="bad"') && html.includes('class="rxbad"'));
  assert.ok(!pageHtml('tablet', data.tablet.groups, {}).includes('rxbad'), 'only the Waystones page has them');
  const dashed = pageHtml('waystone', groups, { '0:0': 'no' }, new Set(['0:0']));
  assert.ok(dashed.includes('chip not unsent') || /class="chip [^"]*unsent/.test(dashed), 'a mark the trade search left out is drawn dashed');
  const sel = {};
  ruleOutBad(groups, sel);
  const red = groups.flatMap((g, gi) => (g.use === 'avoid' ? g.options.flatMap((o, oi) => (o.tone === 'bad' ? [o.label] : [])) : []));
  assert.equal(Object.keys(sel).length, red.length);
  assert.ok(Object.values(sel).every((v) => v === 'no'));
  ruleOutBad(groups, sel);
  assert.deepEqual(sel, {}, 'pressed again they are cleared');
});
