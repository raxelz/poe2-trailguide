// Builds data/waystones.json, the Regex tool's Waystones and Tablets pages, from the public community export of the game's data:
//   node scripts/waystone-mods.js <the export's data folder, with mods.json and base_items.json>
// Each mod gets the shortest piece of its own text that no other mod or line of the item has, so a search for it finds that mod only.
// A mod the export adds to waystones stops the script until it has a short name in WAYSTONE.
const fs = require('fs'), path = require('path');
const { applyTones } = require('./waystone-tones.js');

const clean = (s) => String(s).replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1');
const linesOf = (text) => clean(text).split('\n').map((l) => l.trim()).filter(Boolean);
const values = (s) => s.replace(/\(\d+-\d+\)|-?\(\d+-\d+\)|\d+/g, '#');

// what a waystone mod gives back for the trouble: the game sums these into the numbers at the top of the waystone
const REWARD = [/% more Waystones found in Area$/, /% more Pack size$/, /% more Rarity of Items found in this Area$/,
  /% more Magic and Rare Monsters$/, /^Rare Monsters have .*% more chance of Monster Modifiers$/, /^Monsters have .*% more Effectiveness$/];

// the other lines of a copied item: no pattern may match one of these
const COMMON = ['Rarity: Normal', 'Rarity: Magic', 'Rarity: Rare', 'Rarity: Unique', 'Item Level: 80', 'Corrupted', 'Unidentified'];
const WAYSTONE_LINES = [...COMMON, 'Item Class: Waystones', 'Waystone (Tier 15)', 'Waystone Tier: 15', 'Revives Available: 0', 'Item Rarity: +20%',
  'Pack Size: +20%', 'Monster Pack Size: +20%', 'Magic Monsters: +20%', 'Rare Monsters: +20%', 'Monster Rarity: +20%', 'Monster Effectiveness: +20%',
  'Waystone Drop Chance: +90%', 'Area Level: 80', 'Players in area are 20% delirious', 'Modifiers may be added by Tablets placed in a Map Device',
  'Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.'];
const TABLET_LINES = [...COMMON, 'Item Class: Tablet', '10 uses remaining', '1 use remaining', 'Can be used in a personal Map Device to add modifiers to a Map.'];

// waystone mods by the export's type: which group they are in, and the name on the button
const WAYSTONE = {
  'Monsters hit harder': { MapMonsterDamageIncrease: 'More damage', MapMonsterDamageAsFire: 'Extra fire', MapMonsterDamageAsCold: 'Extra cold',
    MapMonsterDamageAsLightning: 'Extra lightning', MapMonsterDamageAsChaos: 'Extra chaos', MapMonsterCritIncrease: 'Critical hits',
    MapMonsterSpeedIncrease: 'Faster', MapMonstersElementalPenetration: 'Penetrate resistances', MapMonsterAccuracy: 'More accuracy',
    MapMonsterArmourBreak: 'Break armour', MapMonsterBleeding: 'Bleeding', MapMonsterPoisoning: 'Poison',
    MapMonsterStunBuildup: 'Stun buildup', MapMonsterElementAilmentChance: 'Elemental ailments' },
  'Monsters are tougher': { MapMonsterLifeIncrease: 'More life', MapMonsterEnergyShield: 'Energy shield', MapMonsterArmoured: 'Armoured',
    MapMonsterEvasive: 'Evasive', MapMonsterElementalResistances: 'Elemental resistances', MapMonsterStunAilmentThreshold: 'Hard to stun',
    MapMonstersBaseSelfCriticalMultiplier: 'Less critical damage taken', MapMonstersCurseEffectOnSelf: 'Less curse effect' },
  'On you': { MapPlayerMaximumResists: 'Player max resistances', MapPlayerRecoveryRate: 'Less recovery', MapPlayerFlaskChargeGain: 'Fewer flask charges',
    MapPlayerCooldownRecovery: 'Slower cooldowns', MapPlayerEnfeeble: 'Enfeeble curse', MapPlayerTemporalChains: 'Temporal Chains curse',
    MapPlayerElementalWeakness: 'Elemental Weakness curse', MapSpreadBurningGround: 'Burning ground', MapSpreadChilledGround: 'Chilled ground',
    MapSpreadShockedGround: 'Shocked ground' },
};

// "at least n": a pattern for the numbers from n up (n of two digits, or the start of a hundred)
function atLeast(n) {
  if (n >= 100) {
    const h = Math.floor(n / 100), t = Math.floor(n / 10) % 10;
    return t ? `(${h}[${t}-9]\\d|[${h + 1}-9]\\d\\d)` : h === 1 ? '\\d\\d\\d' : `[${h}-9]\\d\\d`;
  }
  const t = Math.floor(n / 10), u = n % 10, tens = u ? `${t}[${u}-9]` + (t < 9 ? `|[${t + 1}-9]\\d` : '') : `[${t}-9]\\d`;
  return `(${tens}|\\d\\d\\d)`;
}

// the numbers at the top of a waystone: [the name on the page, the end of the line's label, the choices]
const MINIMUMS = [
  ['Waystone drop chance', 'p chance', [60, 80, 100, 150, 200]], ['Item rarity', 'm rarity', [20, 30, 40, 50]], ['Pack size', 'ck size', [15, 20, 30, 40]],
  ['Monster rarity', 'r rarity', [20, 30, 40]], ['Monster effectiveness', 'ctiveness', [20, 30, 40]],
];
const minimums = () => [
  ...MINIMUMS.map(([name, label, steps]) => ({ name, use: 'min', line: label + ':', options: steps.map((n) => ({ label: n + '%+', re: `${label}: \\+${atLeast(n)}%` })) })),
  { name: 'Revives left', use: 'min', line: 'ves available:', options: [1, 2, 3, 4].map((n) => ({ label: n + '+', re: `ves available: [${n}-9]` })) },
];

// The shortest run of whole words (5 letters or more) in one of the mod's lines that none of the other texts has, and failing that of
// any letters. A run that only sets the line apart where it ends or starts ("azmeri spirit", next to "azmeri spirits") is tied there
// with "$" or "^".
const PLACES = [
  { fits: () => true, has: (line, s) => line.includes(s), write: (s) => s },
  { fits: (i, len, line) => i + len === line.length, has: (line, s) => line.endsWith(s), write: (s) => s + '$' },
  { fits: (i) => i === 0, has: (line, s) => line.startsWith(s), write: (s) => '^' + s },
];
const LONGEST_WORDS = 24;
const edge = (c) => c === undefined || !/[a-z]/.test(c);

// the first run of that length that stands at that place in one of the lines and in none of the others
function ofLength(len, place, words, lines, not) {
  for (const line of lines) {
    for (let i = 0; i + len <= line.length; i++) {
      const s = line.slice(i, i + len);
      if (words && !(edge(line[i - 1]) && edge(line[i + len]))) continue;
      if (place.fits(i, len, line) && /^[a-z][a-z ]*[a-z]$/.test(s) && !not.some((o) => place.has(o, s))) return place.write(s);
    }
  }
  return null;
}

function shortest(own, others) {
  const lines = own.map((l) => values(l).toLowerCase()), not = others.map((l) => values(l).toLowerCase());
  const longest = Math.max(...lines.map((l) => l.length));
  for (const words of [true, false]) {
    for (const place of PLACES) {
      for (let len = 5; len <= (words ? LONGEST_WORDS : longest); len++) {
        const s = ofLength(len, place, words, lines, not);
        if (s) return s;
      }
    }
  }
  throw new Error('no pattern of its own for: ' + own.join(' / '));
}

// the prefixes and suffixes that can roll on these bases, one per type: [{ type, lines, bases }]
function rolled(mods, bases, domain) {
  const weight = (mod, tags) => mod.spawn_weights.find((w) => tags.includes(w.tag))?.weight || 0;
  const byType = new Map();
  for (const mod of Object.values(mods)) {
    if (mod.domain !== domain || !['prefix', 'suffix'].includes(mod.generation_type)) continue;
    const on = bases.filter((b) => weight(mod, b.tags) > 0).map((b) => b.name);
    if (!on.length) continue;
    const e = byType.get(mod.type) || { type: mod.type, lines: new Set(), bases: new Set(), affixes: new Set() };
    if (mod.name) e.affixes.add(mod.name); // the word a magic item takes into its name ("... of Enfeebling")
    linesOf(mod.text).forEach((l) => e.lines.add(values(l)));
    on.forEach((b) => e.bases.add(b));
    byType.set(mod.type, e);
  }
  return [...byType.values()].map((e) => ({ type: e.type, lines: [...e.lines], bases: [...e.bases], affixes: [...e.affixes] })).sort((a, b) => a.type.localeCompare(b.type));
}

function waystoneGroups(list) {
  const effects = list.map((m) => ({ ...m, own: m.lines.filter((l) => !REWARD.some((r) => r.test(l))) }));
  const rewards = list.flatMap((m) => m.lines.filter((l) => REWARD.some((r) => r.test(l))));
  const names = Object.assign({}, ...Object.values(WAYSTONE));
  const unnamed = effects.filter((m) => !names[m.type]);
  if (unnamed.length) throw new Error('name these in WAYSTONE: ' + unnamed.map((m) => `${m.type} (${m.own.join(' / ')})`).join(', '));
  const others = (m) => effects.filter((o) => o !== m).flatMap((o) => [...o.own, ...o.affixes]);
  const option = (m, label) => ({ label, re: shortest(m.own, [...others(m), ...rewards, ...WAYSTONE_LINES]), text: m.own.join('\n') });
  const avoid = Object.entries(WAYSTONE).map(([name, types]) => ({
    name, use: 'avoid', options: Object.entries(types).flatMap(([type, label]) => effects.filter((m) => m.type === type).map((m) => option(m, label))),
  }));
  const state = { name: 'State', use: 'avoid', options: [{ label: 'Corrupted', re: 'corrupted' }, { label: 'Delirious', re: 'delirious' }] };
  return applyTones([...avoid, state, ...minimums()]); // the dots: bad, depends on the build, more is better (scripts/waystone-tones.js)
}

function tabletGroups(list, bases, mods) {
  const kind = (base) => base.replace(/ Tablet$/, ''), kinds = bases.map((b) => kind(b.name));
  const implicits = bases.flatMap((b) => (b.implicits || []).flatMap((id) => linesOf(mods[id]?.text || '')));
  const label = (line) => line.replace(/^Map (has |contains |is inhabited by )?/, '').replace(/ in Map(?=$|,)/, '');
  const others = (m) => [...list.filter((o) => o !== m).flatMap((o) => [...o.lines, ...o.affixes]), ...implicits, ...TABLET_LINES, ...kinds.map((k) => k + ' Tablet')];
  const option = (m) => ({ label: label(m.lines[0]), re: shortest(m.lines, others(m)), text: m.lines.join('\n') });
  // a mod on every tablet is general; one that only rolls on one kind belongs to that kind
  const of = (m) => (m.bases.length === 1 ? kind(m.bases[0]) : '');
  const want = ['', ...kinds].map((k) => ({ name: k ? k + ' tablets' : 'Any tablet', use: 'want', ...(k ? { for: k } : {}), options: list.filter((m) => of(m) === k).map(option) })).filter((g) => g.options.length);
  return [
    { name: 'Tablet', use: 'type', options: kinds.map((k) => ({ label: k, re: k.toLowerCase() + ' tab' })) },
    { name: 'Uses left', use: 'min', options: [{ label: '5+', re: '^([5-9]|10) uses' }, { label: '10', re: '^10 uses' }] },
    ...want,
  ];
}

function build(mods, items) {
  const released = (domain) => Object.values(items).filter((b) => b.domain === domain && b.release_state === 'released');
  const waystones = released('area').filter((b) => b.name.startsWith('Waystone (')), tablets = released('tablet').filter((b) => b.name.endsWith(' Tablet'));
  return {
    _note: 'The Regex tool’s Waystones and Tablets pages. Built by scripts/waystone-mods.js from the game’s data: run it again rather than editing by hand.',
    waystone: { groups: waystoneGroups(rolled(mods, waystones, 'area')) },
    tablet: { groups: tabletGroups(rolled(mods, tablets, 'tablet'), tablets, mods) },
  };
}

// one option per line, so a change of the game shows up as a readable difference
const format = (data) => JSON.stringify(data, null, 1).replace(/\{\s+("label"[^{}]*?)\s+\}/g, (_, body) => `{ ${body.replace(/\n\s+/g, ' ')} }`) + '\n';

module.exports = { build, format, atLeast, shortest };

if (require.main === module) {
  const dir = process.argv[2];
  if (!dir) { console.error('Usage: node scripts/waystone-mods.js <export data folder>'); process.exit(1); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  const out = format(build(read('mods.json'), read('base_items.json')));
  for (const to of ['data', path.join('test', 'fixtures', 'data')]) fs.writeFileSync(path.join(__dirname, '..', to, 'waystones.json'), out);
  console.log('data/waystones.json written');
}
