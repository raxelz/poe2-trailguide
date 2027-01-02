// The waystone check (its own hotkey): what the marks of the Regex tool's Waystones page say about one waystone, as the game copies it.
// Red: it has a mod marked −. Yellow: no such mod, but a number at its top is below a picked minimum. Green: neither.
// The result is plain words for the card by the mouse (renderer/waycheck.html).
import { OUT } from './picks.js';

const words = (text) => (text || '').split('|').map((s) => s.trim()).filter(Boolean);
const result = (light, title, more) => ({ light, title, name: '', bad: [], good: [], below: [], other: [], note: '', ...more });

// does the pattern match one of the lines, the way the game's search does (a pattern of the user's own that is not one matches nothing)
function has(lines, pattern) {
  try {
    const re = new RegExp(pattern, 'i');
    return lines.some((line) => re.test(line));
  } catch {
    return false;
  }
}

// the item's name (the lines of its first block) and everything else it says, without the advanced copy's "{ … }" headings
function read(text) {
  const all = String(text).replace(/\r/g, '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('{'));
  const end = all.findIndex((l) => /^-{4,}$/.test(l));
  const head = end < 0 ? all : all.slice(0, end);
  return {
    name: head.filter((l) => !/^(Item Class|Rarity):/.test(l)).join(' · '),
    all,
    body: (end < 0 ? [] : all.slice(end)).filter((l) => !/^-{4,}$/.test(l)),
  };
}

// every mod button against the item: marked − is bad, marked + is good, the rest is only there
function judgeMods(groups, sel, item, out) {
  groups.forEach((g, gi) => {
    if (g.use !== 'avoid') return;
    g.options.forEach((o, oi) => {
      if (!has(item.body, o.re)) return;
      const mark = sel[gi + ':' + oi];
      const list = mark === OUT ? out.bad : mark ? out.good : out.other;
      list.push(o.label);
    });
  });
  // the words of your own: the Exclude and Custom terms boxes
  out.bad.push(...words(sel.excl).filter((term) => has(item.all, term)));
  out.good.push(...words(sel.custom).filter((term) => has(item.all, term)));
}

// the picked minimums: met is good, not met is listed with what the waystone has
function judgeMinimums(groups, sel, item, out) {
  groups.forEach((g, gi) => {
    if (g.use !== 'min') return;
    const picked = g.options.find((_, oi) => sel[gi + ':' + oi]);
    if (!picked) return;
    const line = item.body.find((l) => l.toLowerCase().includes(g.line));
    const value = line ? line.slice(line.indexOf(':') + 1).replace('(augmented)', '').trim() : '';
    const what = value ? `${g.name} ${value}` : `No ${g.name.toLowerCase()}`;
    (has(item.body, picked.re) ? out.good : out.below).push(`${what} (you want ${picked.label})`);
  });
}

const anyMark = (sel) => Object.entries(sel).some(([key, value]) => (/^\d+:\d+$/.test(key) ? !!value : key !== '_join' && words(value).length));

// groups and sel: the Waystones page's buttons and what is picked on it. text: the copied item ('' when nothing was copied).
export function checkWaystone(text, groups, sel) {
  if (!text) return result('none', 'No item under the mouse', { note: 'Hover a waystone in the game, then press the key.' });
  if (!/^Item Class: Waystones?\s*$/m.test(text)) return result('none', 'That is not a waystone', { note: 'Hover a waystone in the game, then press the key.' });
  const item = read(text), out = result('none', '', { name: item.name });
  if (item.body.includes('Unidentified')) return { ...out, light: 'yellow', title: 'Can’t judge it yet', note: 'It isn’t identified, so its mods are hidden. Identify it, then check again.' };
  judgeMods(groups, sel, item, out);
  judgeMinimums(groups, sel, item, out);
  if (!anyMark(sel)) return { ...out, title: 'No rules set yet', setup: true, note: 'Click − on the mods you never want to run, then check again.' };
  if (out.bad.length) return { ...out, light: 'red', title: 'Skip it' };
  if (out.below.length) return { ...out, light: 'yellow', title: 'Below your minimum' };
  return { ...out, light: 'green', title: 'Good to run' };
}
