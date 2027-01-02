'use strict';
// Which waystone mods the community treats as bad, and which numbers as good, for the Regex tool's Waystones page (a dot on the button):
//   bad:  bad for nearly every build (red dot)          warn: bad only if it hits your weak spot (amber dot)
//   good: a number at the top of a waystone where more is better (green dot by the group's name)
// Everything else has no dot: it makes the map slower or harder, rarely deadly. Labels are the buttons' names in data/waystones.json.
const BAD = ['Extra chaos', 'Penetrate resistances', 'Player max resistances', 'Less recovery', 'Enfeeble curse', 'Temporal Chains curse', 'Elemental Weakness curse'];
const WARN = ['More damage', 'Extra fire', 'Extra cold', 'Extra lightning', 'Critical hits', 'Faster', 'Break armour', 'Bleeding', 'Poison', 'Stun buildup', 'Elemental ailments',
  'Fewer flask charges', 'Slower cooldowns', 'Burning ground', 'Chilled ground', 'Shocked ground'];

// sets `tone` on the waystone groups (a min group) and their options (a mod); returns the groups
function applyTones(groups) {
  for (const g of groups) {
    if (g.use === 'min') { g.tone = 'good'; continue; }
    if (g.use !== 'avoid') continue;
    for (const o of g.options) {
      const tone = BAD.includes(o.label) ? 'bad' : WARN.includes(o.label) ? 'warn' : '';
      if (tone) o.tone = tone; else delete o.tone;
    }
  }
  return groups;
}

module.exports = { applyTones, BAD, WARN };
